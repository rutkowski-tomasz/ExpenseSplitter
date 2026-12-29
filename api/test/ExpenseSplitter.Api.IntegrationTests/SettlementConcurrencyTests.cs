using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ExpenseSplitter.Api.IntegrationTests;

public class SettlementConcurrencyTests(IntegrationTestWebAppFactory appFactory) : BaseIntegrationTest(appFactory)
{
    private static readonly string[] ParticipantNames = ["Alice"];

    [Fact]
    public async Task UpdateSettlement_ShouldKeepFirstChange_WhenBothUsersEditedTheSameVersion()
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();
        var path = await CreateSettlement(client);
        var (settlement, etag) = await GetSettlement(client, path);

        var firstStatusCode = await UpdateSettlement(client, path, settlement, "First", etag);
        var secondStatusCode = await UpdateSettlement(client, path, settlement, "Second", etag);

        firstStatusCode.Should().Be(HttpStatusCode.OK);
        secondStatusCode.Should().Be(HttpStatusCode.PreconditionFailed);

        var (updatedSettlement, _) = await GetSettlement(client, path);
        updatedSettlement.GetProperty("name").GetString().Should().Be("First");
    }

    [Fact]
    public async Task UpdateSettlement_ShouldSucceed_WhenLatestVersionIsReadAgain()
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();
        var path = await CreateSettlement(client);

        foreach (var name in new[] { "First", "Second" })
        {
            var (settlement, etag) = await GetSettlement(client, path);
            var statusCode = await UpdateSettlement(client, path, settlement, name, etag);

            statusCode.Should().Be(HttpStatusCode.OK);
        }
    }

    [Fact]
    public async Task UpdateSettlement_ShouldSucceedOnce_WhenRequestsAreSentAtTheSameTime()
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();
        var path = await CreateSettlement(client);
        var (settlement, etag) = await GetSettlement(client, path);

        var statusCodes = await Task.WhenAll(Enumerable.Range(0, 10).Select(i =>
            UpdateSettlement(client, path, settlement, $"Name {i}", etag)
        ));

        statusCodes.Should().ContainSingle(x => x == HttpStatusCode.OK);
        statusCodes.Should().OnlyContain(x =>
            x == HttpStatusCode.OK || x == HttpStatusCode.Conflict || x == HttpStatusCode.PreconditionFailed
        );
    }

    [Fact]
    public async Task GetSettlement_ShouldExposeEtagToWebApp()
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();
        var path = await CreateSettlement(client);
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        request.Headers.Add("Origin", "http://localhost:8080");

        using var response = await client.SendAsync(request);

        response.Headers.GetValues("Access-Control-Expose-Headers").Should().Contain("ETag");
    }

    private static async Task<string> CreateSettlement(HttpClient client)
    {
        using var response = await client.PostAsJsonAsync(
            "api/v1/settlements",
            new { name = "Trip", participantNames = ParticipantNames }
        );

        return $"api/v1/settlements/{await response.Content.ReadFromJsonAsync<Guid>()}";
    }

    private static async Task<(JsonElement Settlement, string Etag)> GetSettlement(HttpClient client, string path)
    {
        using var response = await client.GetAsync(path);
        var settlement = await response.Content.ReadFromJsonAsync<JsonElement>();

        return (settlement, response.Headers.NonValidated["ETag"].ToString());
    }

    private static async Task<HttpStatusCode> UpdateSettlement(
        HttpClient client,
        string path,
        JsonElement settlement,
        string name,
        string etag
    )
    {
        using var request = new HttpRequestMessage(HttpMethod.Put, path);
        request.Headers.TryAddWithoutValidation("If-Match", etag);
        request.Content = JsonContent.Create(new { name, participants = settlement.GetProperty("participants") });

        using var response = await client.SendAsync(request);

        return response.StatusCode;
    }
}
