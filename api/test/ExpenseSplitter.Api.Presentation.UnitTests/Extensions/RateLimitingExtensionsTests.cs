using System.Net;
using System.Security.Claims;
using ExpenseSplitter.Api.Presentation.Extensions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.DependencyInjection;

namespace ExpenseSplitter.Api.Presentation.UnitTests.Extensions;

public sealed class RateLimitingExtensionsTests : IDisposable
{
    private const int UserPermitLimit = 30;

    private readonly ServiceProvider serviceProvider;
    private readonly RequestDelegate pipeline;

    public RateLimitingExtensionsTests()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddRateLimiting();
        serviceProvider = services.BuildServiceProvider();

        var app = new ApplicationBuilder(serviceProvider);
        app.UseRateLimiter();
        app.Run(_ => Task.CompletedTask);
        pipeline = app.Build();
    }

    [Fact]
    public async Task UserRateLimiting_ShouldCountRequestsPerUser()
    {
        await ExhaustLimit(userId: "user1", ipAddress: "10.0.0.1");

        var exhaustedUser = await SendRequest(userId: "user1", ipAddress: "10.0.0.1");
        var otherUser = await SendRequest(userId: "user2", ipAddress: "10.0.0.1");

        exhaustedUser.Response.StatusCode.Should().Be(StatusCodes.Status429TooManyRequests);
        otherUser.Response.StatusCode.Should().Be(StatusCodes.Status200OK);
    }

    [Fact]
    public async Task UserRateLimiting_ShouldCountRequestsPerIpAddress_WhenUserIsAnonymous()
    {
        await ExhaustLimit(userId: null, ipAddress: "10.0.0.1");

        var exhaustedIpAddress = await SendRequest(userId: null, ipAddress: "10.0.0.1");
        var otherIpAddress = await SendRequest(userId: null, ipAddress: "10.0.0.2");

        exhaustedIpAddress.Response.StatusCode.Should().Be(StatusCodes.Status429TooManyRequests);
        otherIpAddress.Response.StatusCode.Should().Be(StatusCodes.Status200OK);
    }

    [Fact]
    public async Task OnRejected_ShouldFinishWritingResponseBeforeCompleting()
    {
        await ExhaustLimit(userId: "user1", ipAddress: "10.0.0.1");
        await using var responseBody = new SlowStream();

        await SendRequest(userId: "user1", ipAddress: "10.0.0.1", responseBody);

        responseBody.Length.Should().BePositive();
    }

    private async Task ExhaustLimit(string? userId, string ipAddress)
    {
        for (var i = 0; i < UserPermitLimit; i += 1)
        {
            var httpContext = await SendRequest(userId, ipAddress);
            httpContext.Response.StatusCode.Should().Be(StatusCodes.Status200OK);
        }
    }

    private async Task<HttpContext> SendRequest(string? userId, string ipAddress, Stream? responseBody = null)
    {
        var httpContext = new DefaultHttpContext { RequestServices = serviceProvider };
        httpContext.Connection.RemoteIpAddress = IPAddress.Parse(ipAddress);
        httpContext.Response.Body = responseBody ?? Stream.Null;
        httpContext.SetEndpoint(new Endpoint(
            requestDelegate: null,
            new EndpointMetadataCollection(new EnableRateLimitingAttribute(RateLimitingExtensions.UserRateLimiting)),
            displayName: null
        ));

        if (userId is not null)
        {
            httpContext.User = new ClaimsPrincipal(new ClaimsIdentity([new(ClaimTypes.NameIdentifier, userId)], "Test"));
        }

        await pipeline(httpContext);

        return httpContext;
    }

    public void Dispose()
    {
        serviceProvider.Dispose();
    }

    private sealed class SlowStream : MemoryStream
    {
        public override async ValueTask WriteAsync(
            ReadOnlyMemory<byte> buffer,
            CancellationToken cancellationToken = default
        )
        {
            await Task.Delay(50, cancellationToken);
            await base.WriteAsync(buffer, cancellationToken);
        }
    }
}
