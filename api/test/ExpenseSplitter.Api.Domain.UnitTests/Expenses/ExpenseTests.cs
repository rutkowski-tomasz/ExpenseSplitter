using ExpenseSplitter.Api.Domain.Common;
using ExpenseSplitter.Api.Domain.Expenses;
using ExpenseSplitter.Api.Domain.Participants;
using ExpenseSplitter.Api.Domain.Settlements;

namespace ExpenseSplitter.Api.Domain.UnitTests.Expenses;

public class ExpenseTests
{
    private readonly Fixture fixture = new();

    [Fact]
    public void Create_ShouldReturnSuccess()
    {
        var title = fixture.Create<string>();
        var dateTime = fixture.Create<DateTime>();
        var settlementId = fixture.Create<SettlementId>();
        var participantIds = fixture.CreateMany<ParticipantId>().ToList();
        var allocations = participantIds.ToDictionary(
            x => x,
            _ => fixture.Create<decimal>()
        );

        var expense = Expense.Create(
            title,
            DateOnly.FromDateTime(dateTime),
            settlementId,
            participantIds[0],
            allocations
        );

        var expectedTotalAmount = Amount.Create(allocations.Sum(x => x.Value)).Value;

        expense.IsSuccess.Should().BeTrue();
        expense.Value.Id.Value.Should().NotBeEmpty();
        expense.Value.Title.Should().Be(title);
        expense.Value.Amount.Should().Be(expectedTotalAmount);
        expense.Value.PaymentDate.Should().Be(DateOnly.FromDateTime(dateTime));
        expense.Value.SettlementId.Should().Be(settlementId);
        expense.Value.PayingParticipantId.Should().Be(participantIds[0]);
    }

    [Fact]
    public void InvolvesParticipant_ShouldIncludePayingAndAllocatedParticipants()
    {
        var payingParticipantId = ParticipantId.New();
        var allocatedParticipantId = ParticipantId.New();

        var expense = Expense.Create(
            fixture.Create<string>(),
            DateOnly.FromDateTime(fixture.Create<DateTime>()),
            fixture.Create<SettlementId>(),
            payingParticipantId,
            new Dictionary<ParticipantId, decimal> { [allocatedParticipantId] = 10M }
        ).Value;

        expense.InvolvesParticipant(payingParticipantId).Should().BeTrue();
        expense.InvolvesParticipant(allocatedParticipantId).Should().BeTrue();
        expense.InvolvesParticipant(ParticipantId.New()).Should().BeFalse();
    }

    [Fact]
    public void ExpenseIdNew_ShouldGenerateNonEmptyGuid()
    {
        ExpenseId.New().Value.Should().NotBeEmpty();
    }
}
