using System.Diagnostics.CodeAnalysis;
using FluentValidation;

namespace ExpenseSplitter.Api.Application.Expenses.CreateExpense;

[ExcludeFromCodeCoverage]
public sealed class CreateExpenseCommandValidator : AbstractValidator<CreateExpenseCommand>
{
    public CreateExpenseCommandValidator()
    {
        RuleFor(x => x.Title).NotEmpty();

        RuleFor(x => x.PaymentDate)
            .NotEmpty()
            .LessThanOrEqualTo(_ => DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1));

        RuleFor(x => x.SettlementId).NotEmpty();

        RuleFor(x => x.PayingParticipantId).NotEmpty();

        RuleForEach(x => x.Allocations)
            .SetValidator(new CreateExpenseCommandAllocationValidator());

        RuleFor(x => x.Allocations)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .WithMessage("Must contain at least one allocation")
            .Must(x => x.DistinctBy(y => y.ParticipantId).Count() == x.Count())
            .WithMessage("Each participant can have only one allocation");
    }
}

[ExcludeFromCodeCoverage]
public sealed class CreateExpenseCommandAllocationValidator : AbstractValidator<CreateExpenseCommandAllocation>
{
    public CreateExpenseCommandAllocationValidator()
    {
        RuleFor(x => x.Value).GreaterThanOrEqualTo(0);
        
        RuleFor(x => x.ParticipantId).NotEmpty();
    }
}
