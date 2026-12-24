using ExpenseSplitter.Api.Application.Settlements.GetAllSettlements;
using ExpenseSplitter.Api.Presentation.MediatrEndpoints;

namespace ExpenseSplitter.Api.Presentation.Settlements;

public record GetAllSettlementsRequest(int Page, int PageSize);

public record GetAllSettlementsResponse(
    IEnumerable<GetAllSettlementsResponseSettlement> Settlements
);

public record GetAllSettlementsResponseSettlement(
    Guid Id,
    string Name,
    int ParticipantCount,
    decimal TotalExpenses,
    DateTime LastActivity,
    decimal UserBalance
);

public class GetAllSettlementsEndpoint() : Endpoint<GetAllSettlementsRequest, GetAllSettlementsQuery, GetAllSettlementsQueryResult, GetAllSettlementsResponse>(
    Endpoints.Settlements.Get("").ProducesErrorCodes([
        StatusCodes.Status400BadRequest
    ]),
    request => new GetAllSettlementsQuery(request.Page, request.PageSize),
    result => new GetAllSettlementsResponse(
        result.Settlements.Select(settlement => new GetAllSettlementsResponseSettlement(
            settlement.Id,
            settlement.Name,
            settlement.ParticipantCount,
            settlement.TotalExpenses,
            settlement.LastActivity,
            settlement.UserBalance
        ))
    )
);
