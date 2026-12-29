using ExpenseSplitter.Api.Application.Abstractions.Cqrs;
using ExpenseSplitter.Api.Application.Abstractions.Idempotency;
using ExpenseSplitter.Api.Domain.Abstractions;
using MediatR;

namespace ExpenseSplitter.Api.Application.UnitTests.Abstractions.Idempotency;

public class IdempotentBehaviorTests
{
    private readonly IIdempotencyService idempotencyService;
    private readonly IdempotentBehavior<TestCommand, Result<int>> behavior;
    private readonly Guid idempotencyKey;

    public IdempotentBehaviorTests()
    {
        idempotencyService = Substitute.For<IIdempotencyService>();
        idempotencyKey = Guid.CreateVersion7();
        
        idempotencyService.GetIdempotencyKeyFromHeaders()
            .Returns(idempotencyKey);
        
        idempotencyService.GetProcessedRequest<string>(
            idempotencyKey, 
            Arg.Any<TestCommand>(),
            Arg.Any<CancellationToken>()
        ).Returns((true, "{\"IsSuccess\":true,\"Value\":43,\"AppError\":null}"));

        behavior = new IdempotentBehavior<TestCommand, Result<int>>(idempotencyService);
    }

    private sealed class TestCommand : IBaseCommand;

    [Fact]
    public async Task Handle_ShouldReturnNextValue_WhenIdempotencyKeyIsNotHeaders()
    {
        idempotencyService.GetIdempotencyKeyFromHeaders()
            .Returns(Result.Failure<Guid>(new AppError(ErrorType.NotFound, "Idempotency key not found")));

        var next = new RequestHandlerDelegate<Result<int>>(cancellationToken => Task.FromResult(Result.Success(3)));

        var result = await behavior.Handle(new TestCommand(), next, default);

        result.IsSuccess.Should().BeTrue();
        result.Value.Should().Be(3);
    }
    
    [Fact]
    public async Task Handle_ShouldReturnFailure_WhenIdempotencyKeyIsNotParseable()
    {
        idempotencyService.GetIdempotencyKeyFromHeaders()
            .Returns(Result.Failure<Guid>(new AppError(ErrorType.NotFound, "Idempotency key not found")));

        var next = new RequestHandlerDelegate<Result<int>>(cancellationToken => Task.FromResult(Result.Success(43)));

        var result = await behavior.Handle(new TestCommand(), next, default);

        result.IsSuccess.Should().BeTrue();
        result.Value.Should().Be(43);
    }
    
    [Fact]
    public async Task Handle_ShouldSuccess()
    {
        idempotencyService.GetProcessedRequest<string>(
            idempotencyKey, 
            Arg.Any<TestCommand>(),
            Arg.Any<CancellationToken>()
        ).Returns((false, null));

        var next = new RequestHandlerDelegate<Result<int>>(cancellationToken => Task.FromResult(Result.Success(43)));

        var result = await behavior.Handle(new TestCommand(), next, default);

        result.IsSuccess.Should().BeTrue();
        result.Value.Should().Be(43);
        
        await idempotencyService.Received(1).SaveIdempotentRequest(
            idempotencyKey, 
            Arg.Any<TestCommand>(),
            Arg.Any<string?>(), 
            Arg.Any<CancellationToken>()
        );
    }

    [Fact]
    public async Task Handle_ShouldNotSaveResponse_WhenCommandFails()
    {
        idempotencyService.GetProcessedRequest<string>(
            idempotencyKey,
            Arg.Any<TestCommand>(),
            Arg.Any<CancellationToken>()
        ).Returns((false, null));

        var next = new RequestHandlerDelegate<Result<int>>(cancellationToken => Task.FromResult(
            Result.Failure<int>(new AppError(ErrorType.BadGateway, "Transient failure"))
        ));

        var result = await behavior.Handle(new TestCommand(), next, default);

        result.IsFailure.Should().BeTrue();

        await idempotencyService.DidNotReceive().SaveIdempotentRequest(
            idempotencyKey,
            Arg.Any<TestCommand>(),
            Arg.Any<string?>(),
            Arg.Any<CancellationToken>()
        );
    }

    [Fact]
    public async Task Handle_ShouldReplaySavedValue_WhenCommandReturningValueIsRepeated()
    {
        SetupSavingRequests();
        var first = new RequestHandlerDelegate<Result<int>>(cancellationToken => Task.FromResult(Result.Success(43)));
        var second = new RequestHandlerDelegate<Result<int>>(cancellationToken => Task.FromResult(Result.Success(44)));

        await behavior.Handle(new TestCommand(), first, default);
        var result = await behavior.Handle(new TestCommand(), second, default);

        result.IsSuccess.Should().BeTrue();
        result.Value.Should().Be(43);
    }

    [Fact]
    public async Task Handle_ShouldReplaySuccess_WhenCommandWithoutValueIsRepeated()
    {
        SetupSavingRequests();
        var behaviorWithoutValue = new IdempotentBehavior<TestCommand, Result>(idempotencyService);
        var first = new RequestHandlerDelegate<Result>(cancellationToken => Task.FromResult(Result.Success()));
        var second = new RequestHandlerDelegate<Result>(cancellationToken => Task.FromResult(
            Result.Failure(new AppError(ErrorType.NotFound, "Already deleted"))
        ));

        await behaviorWithoutValue.Handle(new TestCommand(), first, default);
        var result = await behaviorWithoutValue.Handle(new TestCommand(), second, default);

        result.IsSuccess.Should().BeTrue();
    }

    private void SetupSavingRequests()
    {
        string? savedResponse = null;

        idempotencyService
            .SaveIdempotentRequest(idempotencyKey, Arg.Any<TestCommand>(), Arg.Do<string>(x => savedResponse = x), Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);

        idempotencyService
            .GetProcessedRequest<string>(idempotencyKey, Arg.Any<TestCommand>(), Arg.Any<CancellationToken>())
            .Returns(_ => (savedResponse is not null, savedResponse));
    }
}
