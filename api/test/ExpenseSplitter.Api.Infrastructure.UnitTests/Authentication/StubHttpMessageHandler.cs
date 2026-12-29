namespace ExpenseSplitter.Api.Infrastructure.UnitTests.Authentication;

internal sealed class StubHttpMessageHandler(Func<HttpResponseMessage> respond) : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        return Task.FromResult(respond());
    }
}
