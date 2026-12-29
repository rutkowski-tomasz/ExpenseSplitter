using System.Diagnostics.CodeAnalysis;
using FluentValidation;

namespace ExpenseSplitter.Api.Application.Settlements.GetAllSettlements;

[ExcludeFromCodeCoverage]
public sealed class GetAllSettlementsWithCursorQueryValidator : AbstractValidator<GetAllSettlementsWithCursorQuery>
{
    public GetAllSettlementsWithCursorQueryValidator()
    {
        RuleFor(x => x.Limit).InclusiveBetween(1, 100);
    }
}
