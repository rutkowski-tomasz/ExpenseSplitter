using ExpenseSplitter.Api.Application.Abstractions.Authentication;
using ExpenseSplitter.Api.Application.Abstractions.Cqrs;
using ExpenseSplitter.Api.Domain.Abstractions;
using ExpenseSplitter.Api.Domain.Expenses;
using ExpenseSplitter.Api.Domain.Settlements;
using ExpenseSplitter.Api.Domain.SettlementUsers;

namespace ExpenseSplitter.Api.Application.Settlements.GetAllSettlements;

internal sealed class GetAllSettlementsWithCursorQueryHandler : IQueryHandler<GetAllSettlementsWithCursorQuery, GetAllSettlementsWithCursorQueryResult>
{
    private readonly ISettlementRepository settlementRepository;
    private readonly IExpenseRepository expenseRepository;
    private readonly ISettlementUserRepository settlementUserRepository;
    private readonly IUserContext userContext;

    public GetAllSettlementsWithCursorQueryHandler(
        ISettlementRepository settlementRepository,
        IExpenseRepository expenseRepository,
        ISettlementUserRepository settlementUserRepository,
        IUserContext userContext)
    {
        this.settlementRepository = settlementRepository;
        this.expenseRepository = expenseRepository;
        this.settlementUserRepository = settlementUserRepository;
        this.userContext = userContext;
    }

    public async Task<Result<GetAllSettlementsWithCursorQueryResult>> Handle(GetAllSettlementsWithCursorQuery query, CancellationToken cancellationToken)
    {
        var pagedResult = await settlementRepository.GetPagedWithCursor(userContext.UserId, query.Cursor, query.Limit, cancellationToken);

        var settlementResults = await SettlementSummaries.Create(
            pagedResult.Items,
            expenseRepository,
            settlementUserRepository,
            cancellationToken
        );

        var response = new GetAllSettlementsWithCursorQueryResult(
            settlementResults,
            pagedResult.NextCursor,
            pagedResult.HasMore);
            
        return Result.Success(response);
    }
}
