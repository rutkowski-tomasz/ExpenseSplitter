using System.Net;

namespace ExpenseSplitter.Api.IntegrationTests;

public class RequestPipelineTests(IntegrationTestWebAppFactory appFactory) : BaseIntegrationTest(appFactory)
{
    [Fact]
    public async Task Request_ShouldReturnUnauthorized_WhenUserIsNotAuthenticated()
    {
        using var client = AppFactory.CreateClient();

        using var response = await client.GetAsync("api/v1/users/me");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}
