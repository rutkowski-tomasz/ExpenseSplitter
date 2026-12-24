using ExpenseSplitter.Api.Application.Settlements.GetAllSettlements;
using ExpenseSplitter.Api.Domain.Expenses;
using ExpenseSplitter.Api.Domain.Participants;
using ExpenseSplitter.Api.Domain.Settlements;
using ExpenseSplitter.Api.Domain.SettlementUsers;

namespace ExpenseSplitter.Api.Application.UnitTests.Settlements;

public class SettlementSummariesTests
{
    private readonly Fixture fixture = CustomFixture.Create();
    private readonly IExpenseRepository expenseRepository = Substitute.For<IExpenseRepository>();
    private readonly ISettlementUserRepository settlementUserRepository = Substitute.For<ISettlementUserRepository>();
    private readonly Settlement settlement;
    private readonly SettlementUser settlementUser;

    public SettlementSummariesTests()
    {
        settlement = fixture.Create<Settlement>();
        settlement.AddParticipant(fixture.Create<string>());
        settlement.AddParticipant(fixture.Create<string>());

        settlementUser = fixture.Create<SettlementUser>();

        settlementUserRepository
            .GetBySettlementId(settlement.Id, Arg.Any<CancellationToken>())
            .Returns(settlementUser);
    }

    [Fact]
    public async Task Create_ShouldCalculateTotalsAndUserBalance()
    {
        var a = settlement.Participants[0].Id;
        var b = settlement.Participants[1].Id;
        settlementUser.SetParticipantId(a);

        MockExpenses(
            GenerateExpense(a, (a, 8), (b, 2)),
            GenerateExpense(b, (a, 3), (b, 4)),
            GenerateExpense(b, (b, 5))
        );

        var summary = await CreateSummary();

        summary.ParticipantCount.Should().Be(2);
        summary.TotalExpenses.Should().Be(22);
        summary.UserBalance.Should().Be(-1);
    }

    [Fact]
    public async Task Create_ShouldReturnZeroBalance_WhenUserHasNotClaimedParticipant()
    {
        var a = settlement.Participants[0].Id;
        MockExpenses(GenerateExpense(a, (a, 8)));

        var summary = await CreateSummary();

        summary.TotalExpenses.Should().Be(8);
        summary.UserBalance.Should().Be(0);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(-1)]
    public async Task Create_ShouldUseMostRecentActivity(int expenseOffsetInDays)
    {
        var a = settlement.Participants[0].Id;
        var expense = GenerateExpense(a, (a, 8));
        expense.LastModified = settlement.UpdatedOnUtc.AddDays(expenseOffsetInDays);
        MockExpenses(expense);

        var summary = await CreateSummary();

        summary.LastActivity.Should().Be(settlement.UpdatedOnUtc.AddDays(Math.Max(0, expenseOffsetInDays)));
    }

    private async Task<GetAllSettlementsQueryResultSettlement> CreateSummary()
    {
        var summaries = await SettlementSummaries.Create(
            [settlement],
            expenseRepository,
            settlementUserRepository,
            default
        );

        return summaries.Single();
    }

    private void MockExpenses(params Expense[] expenses)
    {
        expenseRepository
            .GetAllBySettlementId(settlement.Id, Arg.Any<CancellationToken>())
            .Returns(expenses);
    }

    private Expense GenerateExpense(
        ParticipantId payingParticipantId,
        params (ParticipantId ParticipantId, decimal Amount)[] expenseAllocations
    )
    {
        return Expense.Create(
            fixture.Create<string>(),
            fixture.Create<DateOnly>(),
            settlement.Id,
            payingParticipantId,
            expenseAllocations.ToDictionary(x => x.ParticipantId, x => x.Amount)
        ).Value;
    }
}
