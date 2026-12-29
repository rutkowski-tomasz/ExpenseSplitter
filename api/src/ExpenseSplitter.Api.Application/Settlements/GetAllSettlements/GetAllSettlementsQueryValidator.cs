using System.Diagnostics.CodeAnalysis;
using FluentValidation;

namespace ExpenseSplitter.Api.Application.Settlements.GetAllSettlements;

[ExcludeFromCodeCoverage]
public sealed class GetAllSettlementsQueryValidator : AbstractValidator<GetAllSettlementsQuery>
{
    public GetAllSettlementsQueryValidator()
    {
        RuleFor(x => x.Page)
            .GreaterThan(0)
            .Must((query, page) => (page - 1L) * query.PageSize <= int.MaxValue)
            .WithMessage("Page is out of range");

        RuleFor(x => x.PageSize).GreaterThan(0);
    }
}
