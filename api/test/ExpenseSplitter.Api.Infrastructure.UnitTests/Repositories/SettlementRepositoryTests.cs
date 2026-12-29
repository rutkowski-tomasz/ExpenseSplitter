using ExpenseSplitter.Api.Domain.Settlements;
using ExpenseSplitter.Api.Domain.SettlementUsers;
using ExpenseSplitter.Api.Domain.Users;
using ExpenseSplitter.Api.Infrastructure.Repositories;

namespace ExpenseSplitter.Api.Infrastructure.UnitTests.Repositories;

public sealed class SettlementRepositoryTests : IDisposable
{
    private readonly ApplicationDbContext context = TestApplicationDbContext.Create();
    private readonly SettlementRepository repository;
    private readonly UserId userId = UserId.New();

    public SettlementRepositoryTests()
    {
        repository = new SettlementRepository(context);
    }

    [Fact]
    public async Task GetPagedWithCursor_ShouldNotSkipSettlementsBetweenPages()
    {
        await AddSettlements("Oldest", "Middle", "Newest");

        var firstPage = await repository.GetPagedWithCursor(userId, null, 1, CancellationToken.None);
        var secondPage = await repository.GetPagedWithCursor(userId, firstPage.NextCursor, 1, CancellationToken.None);
        var thirdPage = await repository.GetPagedWithCursor(userId, secondPage.NextCursor, 1, CancellationToken.None);

        firstPage.Items.Should().ContainSingle(x => x.Name == "Newest");
        firstPage.HasMore.Should().BeTrue();
        secondPage.Items.Should().ContainSingle(x => x.Name == "Middle");
        secondPage.HasMore.Should().BeTrue();
        thirdPage.Items.Should().ContainSingle(x => x.Name == "Oldest");
        thirdPage.HasMore.Should().BeFalse();
        thirdPage.NextCursor.Should().BeNull();
    }

    private async Task AddSettlements(params string[] names)
    {
        var createdOnUtc = new DateTime(2025, 1, 1, 0, 0, 0, DateTimeKind.Utc);

        foreach (var name in names)
        {
            createdOnUtc = createdOnUtc.AddDays(1);
            var settlement = Settlement.Create(name, name, userId, createdOnUtc).Value;
            context.Add(settlement);
            context.Add(SettlementUser.Create(settlement.Id, userId));
        }

        await context.SaveChangesAsync();
        context.ChangeTracker.Clear();
    }

    public void Dispose()
    {
        context.Dispose();
    }
}
