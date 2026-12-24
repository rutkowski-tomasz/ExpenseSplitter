using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ExpenseSplitter.Api.IntegrationTests;

public class IdempotencyTests(IntegrationTestWebAppFactory appFactory) : BaseIntegrationTest(appFactory)
{
    private static readonly string[] ParticipantNames = ["Alice", "Bob"];

    [Fact]
    public async Task CreateSettlement_ShouldReturnTheSameSettlement_WhenRequestIsRepeated()
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();
        var idempotencyKey = Guid.CreateVersion7();

        var firstId = await CreateSettlement(client, idempotencyKey);
        var secondId = await CreateSettlement(client, idempotencyKey);

        secondId.Should().Be(firstId);
    }

    [Fact]
    public async Task CreateSettlement_ShouldNotReplayResponse_WhenKeyIsReusedByAnotherUser()
    {
        using var firstClient = await AppFactory.CreateClientForNewUserAsync();
        using var secondClient = await AppFactory.CreateClientForNewUserAsync();
        var idempotencyKey = Guid.CreateVersion7();

        var firstId = await CreateSettlement(firstClient, idempotencyKey);
        var secondId = await CreateSettlement(secondClient, idempotencyKey);

        secondId.Should().NotBe(firstId);
    }

    [Fact]
    public async Task DeleteSettlement_ShouldSucceed_WhenRequestIsRepeated()
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();
        var settlementId = await CreateSettlement(client, Guid.CreateVersion7());
        var idempotencyKey = Guid.CreateVersion7();

        using var firstResponse = await Send(client, HttpMethod.Delete, $"api/v1/settlements/{settlementId}", idempotencyKey);
        using var secondResponse = await Send(client, HttpMethod.Delete, $"api/v1/settlements/{settlementId}", idempotencyKey);

        firstResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        secondResponse.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task CreateExpense_ShouldReplayOnlySuccessfulResponse()
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();
        var settlementId = await CreateSettlement(client, Guid.CreateVersion7());
        var settlement = await client.GetFromJsonAsync<JsonElement>($"api/v1/settlements/{settlementId}");
        var participantId = settlement.GetProperty("participants")[0].GetProperty("id").GetGuid();
        var idempotencyKey = Guid.CreateVersion7();

        using var failedResponse = await CreateExpense(client, Guid.CreateVersion7(), participantId, idempotencyKey);
        using var createdResponse = await CreateExpense(client, settlementId, participantId, idempotencyKey);
        using var replayedResponse = await CreateExpense(client, settlementId, participantId, idempotencyKey);

        failedResponse.IsSuccessStatusCode.Should().BeFalse();
        createdResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        createdResponse.Headers.Contains("X-Cached-Response").Should().BeFalse();
        replayedResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        replayedResponse.Headers.Contains("X-Cached-Response").Should().BeTrue();

        var createdId = await createdResponse.Content.ReadFromJsonAsync<Guid>();
        var replayedId = await replayedResponse.Content.ReadFromJsonAsync<Guid>();
        replayedId.Should().Be(createdId);
    }

    [Fact]
    public async Task CreateExpense_ShouldNotReplayResponse_WhenKeyIsReusedWithAnotherBody()
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();
        var settlementId = await CreateSettlement(client, Guid.CreateVersion7());
        var settlement = await client.GetFromJsonAsync<JsonElement>($"api/v1/settlements/{settlementId}");
        var participants = settlement.GetProperty("participants");
        var idempotencyKey = Guid.CreateVersion7();

        using var firstResponse = await CreateExpense(
            client,
            settlementId,
            participants[0].GetProperty("id").GetGuid(),
            idempotencyKey
        );
        using var secondResponse = await CreateExpense(
            client,
            settlementId,
            participants[1].GetProperty("id").GetGuid(),
            idempotencyKey
        );

        var firstId = await firstResponse.Content.ReadFromJsonAsync<Guid>();
        var secondId = await secondResponse.Content.ReadFromJsonAsync<Guid>();
        secondId.Should().NotBe(firstId);
    }

    [Fact]
    public async Task UpdateSettlement_ShouldApplyChanges_WhenKeyIsReusedWithAnotherBody()
    {
        using var client = await AppFactory.CreateClientForNewUserAsync();
        var settlementId = await CreateSettlement(client, Guid.CreateVersion7());
        var idempotencyKey = Guid.CreateVersion7();

        using var firstResponse = await UpdateSettlement(client, settlementId, "First", idempotencyKey);
        using var secondResponse = await UpdateSettlement(client, settlementId, "Second", idempotencyKey);

        firstResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        secondResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var settlement = await client.GetFromJsonAsync<JsonElement>($"api/v1/settlements/{settlementId}");
        settlement.GetProperty("name").GetString().Should().Be("Second");
    }

    private static async Task<Guid> CreateSettlement(HttpClient client, Guid idempotencyKey)
    {
        using var response = await Send(
            client,
            HttpMethod.Post,
            "api/v1/settlements",
            idempotencyKey,
            new { name = "Trip", participantNames = ParticipantNames }
        );

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return await response.Content.ReadFromJsonAsync<Guid>();
    }

    private static Task<HttpResponseMessage> CreateExpense(
        HttpClient client,
        Guid settlementId,
        Guid participantId,
        Guid idempotencyKey
    )
    {
        return Send(client, HttpMethod.Post, "api/v1/expenses", idempotencyKey, new
        {
            name = "Dinner",
            paymentDate = "2025-01-01",
            settlementId,
            payingParticipantId = participantId,
            allocations = new[] { new { participantId, value = 10m } }
        });
    }

    private static Task<HttpResponseMessage> UpdateSettlement(
        HttpClient client,
        Guid settlementId,
        string name,
        Guid idempotencyKey
    )
    {
        return Send(client, HttpMethod.Put, $"api/v1/settlements/{settlementId}", idempotencyKey, new
        {
            name,
            participants = new[] { new { nickname = "Alice" } }
        });
    }

    private static async Task<HttpResponseMessage> Send(
        HttpClient client,
        HttpMethod method,
        string uri,
        Guid idempotencyKey,
        object? body = null
    )
    {
        using var request = new HttpRequestMessage(method, uri);
        request.Headers.Add("X-Idempotency-Key", idempotencyKey.ToString());
        request.Content = body is null ? null : JsonContent.Create(body);

        return await client.SendAsync(request);
    }
}
