using System.Net;
using ExpenseSplitter.Api.Domain.Abstractions;
using ExpenseSplitter.Api.Infrastructure.Authentication;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using NSubstitute;

namespace ExpenseSplitter.Api.Infrastructure.UnitTests.Authentication;

public class AuthenticationServiceTests
{
    private readonly ILogger logger = Substitute.For<ILogger>();
    private readonly ILoggerFactory loggerFactory = Substitute.For<ILoggerFactory>();

    public AuthenticationServiceTests()
    {
        loggerFactory.CreateLogger(Arg.Any<string>()).Returns(logger);
    }

    [Fact]
    public async Task RegisterAsync_ShouldLogOnlyStatusCode_WhenIdentityProviderRejectsUser()
    {
        var result = await Register(() => new HttpResponseMessage(HttpStatusCode.BadRequest)
        {
            Content = new StringContent("user@test.com is invalid")
        });

        result.AppError.Type.Should().Be(ErrorType.BadRequest);
        logger.GetLoggedMessages().Should().ContainSingle(message => message.Contains(nameof(HttpStatusCode.BadRequest)));
        logger.GetLoggedMessages().Should().NotContain(message => message.Contains("user@test.com"));
    }

    [Fact]
    public async Task RegisterAsync_ShouldReturnBadGateway_WhenIdentityProviderIsUnavailable()
    {
        var result = await Register(() => throw new HttpRequestException("Connection refused"));

        result.AppError.Type.Should().Be(ErrorType.BadGateway);
    }

    private async Task<Result<string>> Register(Func<HttpResponseMessage> respond)
    {
        using var handler = new StubHttpMessageHandler(respond);
        using var client = new HttpClient(handler) { BaseAddress = new Uri("http://idp") };
        var service = new AuthenticationService(
            client,
            new Logger<AuthenticationService>(loggerFactory),
            Options.Create(new KeycloakOptions { AdminUsersPath = "users" })
        );

        return await service.RegisterAsync("user@test.com", "password", CancellationToken.None);
    }
}
