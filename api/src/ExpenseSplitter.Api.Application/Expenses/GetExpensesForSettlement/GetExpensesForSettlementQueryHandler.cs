using ExpenseSplitter.Api.Application.Abstractions.Cqrs;
using ExpenseSplitter.Api.Domain.Abstractions;
using ExpenseSplitter.Api.Domain.Expenses;
using ExpenseSplitter.Api.Domain.Settlements;
using ExpenseSplitter.Api.Domain.SettlementUsers;

namespace ExpenseSplitter.Api.Application.Expenses.GetExpensesForSettlement;

internal sealed class GetExpensesForSettlementQueryHandler : IQueryHandler<GetExpensesForSettlementQuery, GetExpensesForSettlementQueryResult>
{
    private readonly IExpenseRepository expenseRepository;
    private readonly ISettlementUserRepository settlementUserRepository;

    public GetExpensesForSettlementQueryHandler(
        IExpenseRepository expenseRepository,
        ISettlementUserRepository settlementUserRepository
    )
    {
        this.expenseRepository = expenseRepository;
        this.settlementUserRepository = settlementUserRepository;
    }

    public async Task<Result<GetExpensesForSettlementQueryResult>> Handle(GetExpensesForSettlementQuery request, CancellationToken cancellationToken)
    {
        var settlementId = new SettlementId(request.SettlementId);
        if (!await settlementUserRepository.CanUserAccessSettlement(settlementId, cancellationToken))
        {
            return Result.Failure<GetExpensesForSettlementQueryResult>(SettlementErrors.Forbidden);
        }

        var expenses = await expenseRepository
            .GetPagedBySettlementId(settlementId, 1, 100, cancellationToken);

        var resultExpenses = expenses.Select(x => new GetExpensesForSettlementQueryResultExpense(
            x.Id.Value,
            x.Title,
            x.Amount.Value,
            x.PayingParticipantId.Value,
            x.PaymentDate
        ));
        var result = new GetExpensesForSettlementQueryResult(resultExpenses);
        
        return Result.Success(result);
    }
}
