using System.Diagnostics.CodeAnalysis;
using FluentValidation;

namespace ExpenseSplitter.Api.Application.Expenses.UpdateExpense;

[ExcludeFromCodeCoverage]
public sealed class UpdateExpenseCommandValidator : AbstractValidator<UpdateExpenseCommand>
{
    public UpdateExpenseCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();

        RuleFor(x => x.Title).NotEmpty();

        RuleFor(x => x.PaymentDate)
            .NotEmpty()
            .LessThanOrEqualTo(_ => DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1));

        RuleFor(x => x.PayingParticipantId).NotEmpty();

        RuleForEach(x => x.Allocations)
            .SetValidator(new UpdateExpenseCommandAllocationValidator());

        RuleFor(x => x.Allocations)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .WithMessage("Must contain at least one allocation")
            .Must(x => x.DistinctBy(y => y.ParticipantId).Count() == x.Count())
            .WithMessage("Each participant can have only one allocation");
    }
}

[ExcludeFromCodeCoverage]
public sealed class UpdateExpenseCommandAllocationValidator : AbstractValidator<UpdateExpenseCommandAllocation>
{
    public UpdateExpenseCommandAllocationValidator()
    {
        RuleFor(x => x.Value).GreaterThanOrEqualTo(0);
        
        RuleFor(x => x.ParticipantId).NotEmpty();
    }
}
