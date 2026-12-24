using ExpenseSplitter.Api.Application.Abstractions.Authentication;
using ExpenseSplitter.Api.Application.Abstractions.Cqrs;
using ExpenseSplitter.Api.Domain.Abstractions;
using ExpenseSplitter.Api.Domain.Expenses;
using ExpenseSplitter.Api.Domain.Settlements;
using ExpenseSplitter.Api.Domain.SettlementUsers;

namespace ExpenseSplitter.Api.Application.Settlements.GetAllSettlements;

internal sealed class GetAllSettlementsQueryHandler : IQueryHandler<GetAllSettlementsQuery, GetAllSettlementsQueryResult>
{
    private readonly ISettlementRepository settlementRepository;
    private readonly IExpenseRepository expenseRepository;
    private readonly ISettlementUserRepository settlementUserRepository;
    private readonly IUserContext userContext;

    public GetAllSettlementsQueryHandler(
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

    public async Task<Result<GetAllSettlementsQueryResult>> Handle(GetAllSettlementsQuery query, CancellationToken cancellationToken)
    {
        var settlements = await settlementRepository.GetPaged(userContext.UserId, query.Page, query.PageSize, cancellationToken);

        var settlementResults = await SettlementSummaries.Create(
            settlements,
            expenseRepository,
            settlementUserRepository,
            cancellationToken
        );

        var response = new GetAllSettlementsQueryResult(settlementResults);
        return Result.Success(response);
    }
}
