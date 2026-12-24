using Microsoft.AspNetCore.Http;

namespace ExpenseSplitter.Api.IntegrationTests;

internal sealed class TestHttpContextAccessor(HttpContext contextOutsideOfRequest) : IHttpContextAccessor
{
    private readonly HttpContextAccessor accessor = new();

    public HttpContext? HttpContext
    {
        get => accessor.HttpContext ?? contextOutsideOfRequest;
        set => accessor.HttpContext = value;
    }
}
