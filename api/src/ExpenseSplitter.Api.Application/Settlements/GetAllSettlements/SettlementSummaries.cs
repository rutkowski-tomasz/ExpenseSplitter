using ExpenseSplitter.Api.Domain.Expenses;
using ExpenseSplitter.Api.Domain.Participants;
using ExpenseSplitter.Api.Domain.Settlements;
using ExpenseSplitter.Api.Domain.SettlementUsers;

namespace ExpenseSplitter.Api.Application.Settlements.GetAllSettlements;

internal static class SettlementSummaries
{
    public static async Task<List<GetAllSettlementsQueryResultSettlement>> Create(
        IEnumerable<Settlement> settlements,
        IExpenseRepository expenseRepository,
        ISettlementUserRepository settlementUserRepository,
        CancellationToken cancellationToken
    )
    {
        var summaries = new List<GetAllSettlementsQueryResultSettlement>();

        foreach (var settlement in settlements)
        {
            var settlementUser = await settlementUserRepository.GetBySettlementId(settlement.Id, cancellationToken);
            var expenses = (await expenseRepository.GetAllBySettlementId(settlement.Id, cancellationToken)).ToList();

            summaries.Add(new GetAllSettlementsQueryResultSettlement(
                settlement.Id.Value,
                settlement.Name,
                settlement.Participants.Count,
                expenses.Sum(x => x.Amount.Value),
                GetLastActivity(settlement, expenses),
                CalculateUserBalance(expenses, settlementUser?.ParticipantId)
            ));
        }

        return summaries;
    }

    private static DateTime GetLastActivity(Settlement settlement, List<Expense> expenses)
    {
        return expenses
            .Select(x => x.LastModified)
            .Append(settlement.UpdatedOnUtc)
            .Max();
    }

    private static decimal CalculateUserBalance(List<Expense> expenses, ParticipantId? userParticipantId)
    {
        if (userParticipantId is null)
        {
            return 0m;
        }

        var balance = 0m;

        foreach (var expense in expenses)
        {
            if (expense.PayingParticipantId == userParticipantId)
            {
                balance += expense.Amount.Value;
            }

            var userAllocation = expense.Allocations.FirstOrDefault(x => x.ParticipantId == userParticipantId);
            if (userAllocation is not null)
            {
                balance -= userAllocation.Amount.Value;
            }
        }

        return balance;
    }
}
