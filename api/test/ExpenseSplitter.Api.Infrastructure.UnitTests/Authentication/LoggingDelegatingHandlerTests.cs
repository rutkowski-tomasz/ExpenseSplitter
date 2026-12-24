using System.Net;
using ExpenseSplitter.Api.Infrastructure.Authentication;
using Microsoft.Extensions.Logging;
using NSubstitute;

namespace ExpenseSplitter.Api.Infrastructure.UnitTests.Authentication;

public class LoggingDelegatingHandlerTests
{
    private const string RequestUri = "http://idp/realms/test/token";

    private readonly ILogger<LoggingDelegatingHandler> logger = Substitute.For<ILogger<LoggingDelegatingHandler>>();

    public LoggingDelegatingHandlerTests()
    {
        logger.IsEnabled(Arg.Any<LogLevel>()).Returns(true);
    }

    [Fact]
    public async Task SendAsync_ShouldNotLogRequestAndResponseBodies()
    {
        await SendRequest();

        logger.GetLoggedMessages().Should().NotContain(message =>
            message.Contains("user-password") || message.Contains("issued-token")
        );
    }

    [Fact]
    public async Task SendAsync_ShouldLogMethodUriAndStatusCode()
    {
        await SendRequest();

        logger.GetLoggedMessages().Should().Contain(message => message.Contains($"POST {RequestUri}"));
        logger.GetLoggedMessages().Should().Contain(message => message.Contains(nameof(HttpStatusCode.OK)));
    }

    private async Task SendRequest()
    {
        using var innerHandler = new StubHttpMessageHandler(() => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent("issued-token")
        });
        using var handler = new LoggingDelegatingHandler(logger) { InnerHandler = innerHandler };
        using var client = new HttpClient(handler);
        using var content = new StringContent("password=user-password");

        using var response = await client.PostAsync(new Uri(RequestUri), content);
    }
}
