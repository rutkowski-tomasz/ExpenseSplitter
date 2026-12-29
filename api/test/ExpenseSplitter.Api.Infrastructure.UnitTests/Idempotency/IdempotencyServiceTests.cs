using System.Security.Claims;
using ExpenseSplitter.Api.Application.Abstractions.Caching;
using ExpenseSplitter.Api.Infrastructure.Idempotency;
using Microsoft.AspNetCore.Http;
using NSubstitute;

namespace ExpenseSplitter.Api.Infrastructure.UnitTests.Idempotency;

public class IdempotencyServiceTests
{
    private readonly IHttpContextAccessor contextAccessor = Substitute.For<IHttpContextAccessor>();
    private readonly ICacheService cacheService = Substitute.For<ICacheService>();
    private readonly IdempotencyService idempotencyService;
    private readonly object request = new { Title = "Dinner" };

    public IdempotencyServiceTests()
    {
        idempotencyService = new IdempotencyService(
            cacheService,
            contextAccessor
        );
    }

    [Theory]
    [InlineData("4b091b09-7e1e-4e3f-b1da-907a908ca98f", true)]
    [InlineData(null, false)]
    [InlineData("", false)]
    [InlineData("a", false)]
    public void IsIdempotencyKeyInHeaders_ShouldCheckIdempotencyKeyFromHeaders(string? key, bool expectedValue)
    {
        SetupIdempotencyKey(key);

        var isInHeaders = idempotencyService.GetIdempotencyKeyFromHeaders();

        isInHeaders.IsSuccess.Should().Be(expectedValue);
    }

    [Fact]
    public void GetIdempotencyKeyFromHeaders_ShouldReturnFailure_WhenThereIsNoRequest()
    {
        contextAccessor.HttpContext = null;

        var result = idempotencyService.GetIdempotencyKeyFromHeaders();

        result.IsFailure.Should().BeTrue();
    }

    [Theory]
    [InlineData("user1", "POST", "/expenses", true)]
    [InlineData("user2", "POST", "/expenses", false)]
    [InlineData("user1", "PUT", "/expenses", false)]
    [InlineData("user1", "POST", "/settlements", false)]
    public async Task GetProcessedRequest_ShouldReturnOnlyResponseOfTheSameUserAndOperation(
        string userId,
        string method,
        string path,
        bool expectedValue
    )
    {
        var key = Guid.CreateVersion7();
        UseInMemoryCache();
        SetupRequest("user1", "POST", "/expenses");
        await idempotencyService.SaveIdempotentRequest(key, request, "response", CancellationToken.None);

        SetupRequest(userId, method, path);
        var (isProcessed, _) = await idempotencyService.GetProcessedRequest<string>(key, request, CancellationToken.None);

        isProcessed.Should().Be(expectedValue);
    }

    [Theory]
    [InlineData("First", true)]
    [InlineData("Second", false)]
    public async Task GetProcessedRequest_ShouldReturnOnlyResponseOfTheSameRequest(string name, bool expectedValue)
    {
        var key = Guid.CreateVersion7();
        UseInMemoryCache();
        SetupRequest("user1", "PUT", "/settlements/1");
        await idempotencyService.SaveIdempotentRequest(key, new { Name = "First" }, "response", CancellationToken.None);

        var (isProcessed, _) = await idempotencyService.GetProcessedRequest<string>(
            key,
            new { Name = name },
            CancellationToken.None
        );

        isProcessed.Should().Be(expectedValue);
    }

    [Fact]
    public async Task GetProcessedRequest_ShouldNotReturnResponseOfAnotherType()
    {
        var key = Guid.CreateVersion7();
        UseInMemoryCache();
        SetupRequest("user1", "POST", "/expenses");
        await idempotencyService.SaveIdempotentRequest(key, request, "response", CancellationToken.None);

        var (isProcessed, _) = await idempotencyService.GetProcessedRequest<Uri>(key, request, CancellationToken.None);

        isProcessed.Should().BeFalse();
    }

    [Fact]
    public async Task SaveIdempotentRequest_ShouldNotCacheResponse_WhenUserIsAnonymous()
    {
        SetupRequest(null, "POST", "/users/login");

        await idempotencyService.SaveIdempotentRequest(Guid.CreateVersion7(), request, "token", CancellationToken.None);
        var (isProcessed, _) = await idempotencyService.GetProcessedRequest<string>(
            Guid.CreateVersion7(),
            request,
            CancellationToken.None
        );

        isProcessed.Should().BeFalse();
        cacheService.ReceivedCalls().Should().BeEmpty();
    }

    private void UseInMemoryCache()
    {
        var cache = new Dictionary<string, object?>();

        cacheService
            .Set(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<TimeSpan?>(), Arg.Any<CancellationToken>())
            .Returns(call =>
            {
                cache[call.ArgAt<string>(0)] = call.ArgAt<string>(1);
                return Task.CompletedTask;
            });

        cacheService
            .TryGet<string>(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(call => (cache.ContainsKey(call.Arg<string>()), null));

        cacheService
            .TryGet<Uri>(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(call => (cache.ContainsKey(call.Arg<string>()), null));
    }

    private void SetupRequest(string? userId, string method, string path)
    {
        var httpContext = new DefaultHttpContext();
        httpContext.Request.Method = method;
        httpContext.Request.Path = path;

        if (userId is not null)
        {
            httpContext.User = new ClaimsPrincipal(new ClaimsIdentity([new(ClaimTypes.NameIdentifier, userId)]));
        }

        contextAccessor.HttpContext = httpContext;
    }

    private void SetupIdempotencyKey(string? key)
    {
        contextAccessor.HttpContext = new DefaultHttpContext();
        contextAccessor.HttpContext.Request.Headers.Append("X-Idempotency-Key", key!);
    }
}
