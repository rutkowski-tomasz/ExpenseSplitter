using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ExpenseSplitter.Api.IntegrationTests;

public class RequestPipelineTests(IntegrationTestWebAppFactory appFactory) : BaseIntegrationTest(appFactory)
{
    private static readonly string[] ParticipantNames = ["Alice"];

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

    [Fact]
    public async Task Request_ShouldReturnBadRequest_WhenValidationFails()
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();

        using var response = await client.PostAsJsonAsync(
            "api/v1/settlements",
            new { name = "", participantNames = ParticipantNames }
        );

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);

        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("type").GetString().Should().Be("ValidationFailure");
        problem.GetProperty("errors").GetArrayLength().Should().Be(1);
    }

    [Theory]
    [InlineData("page=0&pageSize=10")]
    [InlineData("page=-1&pageSize=10")]
    [InlineData("page=1&pageSize=-1")]
    [InlineData("page=2147483647&pageSize=10")]
    public async Task GetAllSettlements_ShouldReturnBadRequest_WhenPagingIsInvalid(string query)
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();

        using var response = await client.GetAsync($"api/v1/settlements?{query}");

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(101)]
    public async Task GetAllSettlementsWithCursor_ShouldReturnBadRequest_WhenLimitIsInvalid(int limit)
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();

        using var response = await client.GetAsync($"api/v1/settlements/cursor?limit={limit}");

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ClaimParticipant_ShouldReturnConflict_WhenSettlementIsUpdatedAtTheSameTime()
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();
        using var createResponse = await client.PostAsJsonAsync(
            "api/v1/settlements",
            new { name = "Trip", participantNames = ParticipantNames }
        );
        var settlementId = await createResponse.Content.ReadFromJsonAsync<Guid>();
        var settlement = await client.GetFromJsonAsync<JsonElement>($"api/v1/settlements/{settlementId}");
        var participantId = settlement.GetProperty("participants")[0].GetProperty("id").GetGuid();

        var statusCodes = await Task.WhenAll(Enumerable.Range(0, 20).Select(async _ =>
        {
            using var response = await client.PatchAsync(
                new Uri($"api/v1/settlements/{settlementId}/participants/{participantId}/claim", UriKind.Relative),
                null
            );

            return response.StatusCode;
        }));

        statusCodes.Should().Contain(HttpStatusCode.OK);
        statusCodes.Should().OnlyContain(x => x == HttpStatusCode.OK || x == HttpStatusCode.Conflict);
    }
}
