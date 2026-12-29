using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ExpenseSplitter.Api.IntegrationTests;

public class RequestPipelineTests(IntegrationTestWebAppFactory appFactory) : BaseIntegrationTest(appFactory)
{
    [Fact]
    public async Task Request_ShouldTagTraceWithUserId_WhenUserIsAuthenticated()
    {
        using var listener = new ActivityListener();
        var userIds = new ConcurrentBag<string?>();
        listener.ShouldListenTo = source => source.Name == "Microsoft.AspNetCore";
        listener.Sample = (ref ActivityCreationOptions<ActivityContext> _) => ActivitySamplingResult.AllData;
        listener.ActivityStopped = activity => userIds.Add(activity.GetTagItem("UserId") as string);
        ActivitySource.AddActivityListener(listener);

        using var client = await AppFactory.CreateClientForNewUserAsync();
        var user = await client.GetFromJsonAsync<JsonElement>("api/v1/users/me");

        var isTagged = SpinWait.SpinUntil(
            () => userIds.Contains(user.GetProperty("id").GetString()),
            TimeSpan.FromSeconds(5)
        );

        isTagged.Should().BeTrue();
    }

    [Fact]
    public async Task Request_ShouldReturnUnauthorized_WhenUserIsNotAuthenticated()
    {
        using var client = AppFactory.CreateClient();

        using var response = await client.GetAsync("api/v1/users/me");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}
