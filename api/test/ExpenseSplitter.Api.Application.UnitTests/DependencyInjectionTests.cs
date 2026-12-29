using ExpenseSplitter.Api.Application.Abstractions.Authentication;
using ExpenseSplitter.Api.Application.Abstractions.Behaviors;
using ExpenseSplitter.Api.Application.Abstractions.Idempotency;
using ExpenseSplitter.Api.Application.Abstractions.Metrics;
using ExpenseSplitter.Api.Application.Settlements.CreateSettlement;
using ExpenseSplitter.Api.Application.Users.LoginUser;
using ExpenseSplitter.Api.Domain.Abstractions;
using FluentValidation;
using MediatR;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace ExpenseSplitter.Api.Application.UnitTests;

public class DependencyInjectionTests
{
    [Fact]
    public void AddApplication_ShouldAddMediatR()
    {
        var services = new ServiceCollection();

        services.AddApplication();

        services.Should().Contain(x => x.ServiceType == typeof(IPublisher));
        services.Should().Contain(x => x.ImplementationType == typeof(ValidationBehavior<,>));
        services.Should().Contain(x => x.ImplementationType == typeof(LoggingBehavior<,>));
    }

    [Fact]
    public void AddApplication_ShouldAddValidators()
    {
        var services = new ServiceCollection();

        services.AddApplication();

        services.Should().Contain(x => x.ServiceType == typeof(IValidator<CreateSettlementCommand>));
    }

    [Fact]
    public async Task AddApplication_ShouldLogCommandsWithoutTheirContent()
    {
        var command = new LoginUserCommand("user@example.com", "secret-password");

        var logger = Substitute.For<ILogger>();
        logger.IsEnabled(Arg.Any<LogLevel>()).Returns(true);

        var loggerFactory = Substitute.For<ILoggerFactory>();
        loggerFactory.CreateLogger(Arg.Any<string>()).Returns(logger);

        var jwtService = Substitute.For<IJwtService>();
        jwtService
            .GetAccessTokenAsync(command.Email, command.Password, Arg.Any<CancellationToken>())
            .Returns(Result.Success("access-token"));

        var idempotencyService = Substitute.For<IIdempotencyService>();
        idempotencyService
            .GetIdempotencyKeyFromHeaders()
            .Returns(Result.Failure<Guid>(new AppError(ErrorType.PreConditionFailed, "Missing idempotency key")));

        var services = new ServiceCollection();
        services.AddSingleton(loggerFactory);
        services.AddSingleton(typeof(ILogger<>), typeof(Logger<>));
        services.AddSingleton(jwtService);
        services.AddSingleton(idempotencyService);
        services.AddSingleton(Substitute.For<IMetricsService>());
        services.AddApplication();

        await using var serviceProvider = services.BuildServiceProvider();
        var result = await serviceProvider.GetRequiredService<ISender>().Send(command);

        result.IsSuccess.Should().BeTrue();

        var messages = logger
            .ReceivedCalls()
            .Where(x => x.GetMethodInfo().Name == nameof(ILogger.Log))
            .Select(x => x.GetArguments()[2]!.ToString()!)
            .ToList();

        messages.Should().Contain(x => x.Contains($"Processing request {nameof(LoginUserCommand)}"));
        messages.Should().Contain(x => x.Contains($"Request success {nameof(LoginUserCommand)}"));
        messages.Should().NotContain(x =>
            x.Contains(command.Email) || x.Contains(command.Password) || x.Contains("access-token")
        );
    }
}
