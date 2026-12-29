using ExpenseSplitter.Api.Application.Settlements.CreateSettlement;
using ExpenseSplitter.Api.Application.Settlements.GetAllSettlements;
using ExpenseSplitter.Api.Domain.Settlements;

namespace ExpenseSplitter.Api.IntegrationTests;

public class SettlementTests(IntegrationTestWebAppFactory appFactory) : BaseIntegrationTest(appFactory)
{
    [Fact]
    public async Task Create_ShouldAddNewSettlementToDatabase()
    {
        var command = new Fixture().Create<CreateSettlementCommand>();

        var result = await Sender.Send(command);

        result.Value.Should().NotBeEmpty();

        DbContext
            .Set<Settlement>()
            .FirstOrDefault(x => x.Id == new SettlementId(result.Value))
            .Should()
            .NotBeNull();
    }

    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(5)]
    public async Task GetAllWithCursor_ShouldReturnEverySettlementExactlyOnce(int limit)
    {
        var createdIds = new List<Guid>();
        for (var i = 0; i < 5; i += 1)
        {
            var result = await Sender.Send(new Fixture().Create<CreateSettlementCommand>());
            createdIds.Add(result.Value);
        }

        DbContext.ChangeTracker.Clear();

        var returnedIds = new List<Guid>();
        string? cursor = null;
        do
        {
            var page = await Sender.Send(new GetAllSettlementsWithCursorQuery(cursor, limit));

            page.Value.Settlements.Count().Should().BeLessThanOrEqualTo(limit);
            returnedIds.AddRange(page.Value.Settlements.Select(x => x.Id));
            cursor = page.Value.NextCursor;
        }
        while (cursor is not null);

        returnedIds.Should().OnlyHaveUniqueItems();
        returnedIds.Should().Contain(createdIds);
    }
}
