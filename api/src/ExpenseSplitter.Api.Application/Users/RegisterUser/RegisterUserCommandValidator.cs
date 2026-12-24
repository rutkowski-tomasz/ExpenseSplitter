using System.Diagnostics.CodeAnalysis;
using FluentValidation;

namespace ExpenseSplitter.Api.Application.Users.RegisterUser;

[ExcludeFromCodeCoverage]
public sealed class RegisterUserCommandValidator : AbstractValidator<RegisterUserCommand>
{
    public RegisterUserCommandValidator()
    {
        RuleFor(c => c.Nickname).NotEmpty().MaximumLength(50);

        RuleFor(c => c.Email).NotEmpty().EmailAddress().MaximumLength(200);

        RuleFor(c => c.Password).NotEmpty().MinimumLength(5);
    }
}
