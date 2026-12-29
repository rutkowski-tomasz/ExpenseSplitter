using AutoFixture.Dsl;
using ExpenseSplitter.Api.Application.Abstractions.Clock;
using ExpenseSplitter.Api.Application.Abstractions.Etag;
using ExpenseSplitter.Api.Application.Exceptions;
using ExpenseSplitter.Api.Application.Settlements.UpdateSettlement;
using ExpenseSplitter.Api.Domain.Abstractions;
using ExpenseSplitter.Api.Domain.Expenses;
using ExpenseSplitter.Api.Domain.Participants;
using ExpenseSplitter.Api.Domain.Settlements;
using ExpenseSplitter.Api.Domain.SettlementUsers;
using NSubstitute.ExceptionExtensions;

namespace ExpenseSplitter.Api.Application.UnitTests.Settlements;

public class UpdateSettlementCommandHandlerTests
{
    private readonly Fixture fixture = CustomFixture.Create();
    private readonly ISettlementUserRepository settlementUserRepository = Substitute.For<ISettlementUserRepository>();
    private readonly ISettlementRepository settlementRepository = Substitute.For<ISettlementRepository>();
    private readonly IExpenseRepository expenseRepository = Substitute.For<IExpenseRepository>();
    private readonly IDateTimeProvider dateTimeProvider = Substitute.For<IDateTimeProvider>();
    private readonly IUnitOfWork unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly IEtagService etagService = Substitute.For<IEtagService>();
    private readonly UpdateSettlementCommandHandler handler;
    private readonly Settlement settlement;
    private readonly DateTime someDateTime;

    public UpdateSettlementCommandHandlerTests()
    {
        settlement = fixture.Create<Settlement>();
        settlement.AddParticipant(fixture.Create<string>());
        settlement.AddParticipant(fixture.Create<string>());

        settlementUserRepository
            .CanUserAccessSettlement(settlement.Id, Arg.Any<CancellationToken>())
            .Returns(true);

        settlementRepository
            .GetById(settlement.Id, Arg.Any<CancellationToken>())
            .Returns(settlement);
        
        someDateTime = fixture.Create<DateTime>();
        dateTimeProvider.UtcNow.Returns(someDateTime);

        handler = new UpdateSettlementCommandHandler(
            settlementUserRepository,
            settlementRepository,
            expenseRepository,
            dateTimeProvider,
            unitOfWork,
            etagService
        );
    }
    
    [Fact]
    public async Task Handle_ShouldReturnFailure_WhenUserHasNoAccessToSettlement()
    {
        settlementUserRepository
            .CanUserAccessSettlement(settlement.Id, Arg.Any<CancellationToken>())
            .Returns(false);

        var command = ComposeCommand().Create();
        var result = await handler.Handle(command, default);

        result.IsFailure.Should().BeTrue();
        result.AppError.Type.Should().Be(SettlementErrors.Forbidden.Type);
    }

    [Fact]
    public async Task Handle_ShouldReturnFailure_WhenSettlementDoesNotExist()
    {
        settlementRepository
            .GetById(settlement.Id, Arg.Any<CancellationToken>())
            .Returns((Settlement) default);

        var command = ComposeCommand().Create();
        var result = await handler.Handle(command, default);

        result.IsFailure.Should().BeTrue();
        result.AppError.Type.Should().Be(SettlementErrors.NotFound.Type);
    }

    [Fact]
    public async Task Handle_ShouldReturnFailure_WhenIfMatchHeaderDoesNotMatchLastModified()
    {
        settlement.LastModified = someDateTime;
        etagService.HasIfMatchConflict(someDateTime).Returns(true);
        var originalName = settlement.Name;

        var result = await handler.Handle(ComposeCommand().Create(), default);

        result.IsFailure.Should().BeTrue();
        result.AppError.Should().Be(SettlementErrors.IfMatchHeaderConflict);
        settlement.Name.Should().Be(originalName);
        await unitOfWork.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }
    
    [Fact]
    public async Task Handle_ShouldSetUpdatedOnUtc()
    {
        var command = ComposeCommand().Create();

        var result = await handler.Handle(command, default);

        result.IsSuccess.Should().BeTrue();
        settlement.UpdatedOnUtc.Should().Be(someDateTime);
    }
    
    [Fact]
    public async Task Handle_ShouldSetSettlementName()
    {
        var command = ComposeCommand().Create();
        var result = await handler.Handle(command, default);

        result.IsSuccess.Should().BeTrue();
        settlement.Name.Should().Be(command.Name);
    }
    
    [Fact]
    public async Task Handle_ShouldReturnFailure_WhenNameIsEmpty()
    {
        var command = ComposeCommand()
            .With(x => x.Name, "")
            .Create();
        var result = await handler.Handle(command, default);

        result.IsFailure.Should().BeTrue();
        result.AppError.Type.Should().Be(SettlementErrors.EmptyName.Type);
    }

    [Fact]
    public async Task Handle_ShouldRemoveParticipants_WhenNotPresentInUpdateCommand()
    {
        var command = ComposeCommand()
            .With(x => x.Participants, [
                new UpdateSettlementCommandParticipant(settlement.Participants[1].Id.Value, "Andrzej")
            ])
            .Create();

        var result = await handler.Handle(command, default);

        result.IsSuccess.Should().BeTrue();
        settlement.Participants.Should().HaveCount(1);
    }

    [Fact]
    public async Task Handle_ShouldReturnFailure_WhenRemovedParticipantPaidForExpense()
    {
        var removedParticipantId = settlement.Participants[0].Id;
        var remainingParticipantId = settlement.Participants[1].Id;

        await AssertParticipantCannotBeRemoved(
            removedParticipantId,
            payingParticipantId: removedParticipantId,
            allocationParticipantId: remainingParticipantId
        );
    }

    [Fact]
    public async Task Handle_ShouldReturnFailure_WhenRemovedParticipantIsAllocatedInExpense()
    {
        var removedParticipantId = settlement.Participants[0].Id;
        var remainingParticipantId = settlement.Participants[1].Id;

        await AssertParticipantCannotBeRemoved(
            removedParticipantId,
            payingParticipantId: remainingParticipantId,
            allocationParticipantId: removedParticipantId
        );
    }

    [Fact]
    public async Task Handle_ShouldRemoveParticipant_WhenOnlyOthersHaveExpenses()
    {
        var removedParticipantId = settlement.Participants[0].Id;
        var remainingParticipantId = settlement.Participants[1].Id;
        MockExpense(remainingParticipantId, remainingParticipantId);

        var result = await handler.Handle(ComposeCommandWithout(removedParticipantId), default);

        result.IsSuccess.Should().BeTrue();
        settlement.Participants.Should().ContainSingle(x => x.Id == remainingParticipantId);
    }

    [Fact]
    public async Task Handle_ShouldReturnConflict_WhenDbConcurrencyExceptionOccurs()
    {
        unitOfWork
            .SaveChangesAsync(Arg.Any<CancellationToken>())
            .ThrowsAsync(new ConcurrencyException("concurrency", new Exception()));

        var result = await handler.Handle(ComposeCommand().Create(), default);

        result.IsFailure.Should().BeTrue();
        result.AppError.Type.Should().Be(ErrorType.Conflict);
    }

    [Fact]
    public async Task Handle_ShouldAddParticipants_WhenNotPresentInRepository()
    {
        var firstParticipantId = settlement.Participants[0].Id;
        var secondParticipantName = settlement.Participants[1].Nickname;

        var command = ComposeCommand()
            .With(
                x => x.Participants, 
                [
                    new (null, "Krzysztof"),
                    new (settlement.Participants[1].Id.Value, settlement.Participants[1].Nickname)
                ]
            )
            .Create();

        var result = await handler.Handle(command, default);

        result.IsSuccess.Should().BeTrue();
        settlement.Participants.Should().HaveCount(2);
        settlement.Participants.Should().NotContain(x => x.Id == firstParticipantId);
        settlement.Participants.Should().Contain(x => x.Nickname == secondParticipantName);
        settlement.Participants.Should().Contain(x => x.Nickname == "Krzysztof");
    }
    
    [Fact]
    public async Task Handle_ShouldReturnFailure_WhenTryingToUpdateParticipantToEmptyName()
    {
        var command = ComposeCommand()
            .With(x => x.Participants, [
                new UpdateSettlementCommandParticipant(settlement.Participants[1].Id.Value, "")
            ])
            .Create();

        var result = await handler.Handle(command, default);

        result.IsFailure.Should().BeTrue();
        result.AppError.Type.Should().Be(ParticipantErrors.NicknameEmpty.Type);
    }
    
    [Fact]
    public async Task Handle_ShouldReturnFailure_WhenCreatingParticipantWithEmptyNickname()
    {
        var command = ComposeCommand()
            .With(x => x.Participants, [
                new UpdateSettlementCommandParticipant(null, "")
            ])
            .Create();

        var result = await handler.Handle(command, default);

        result.IsFailure.Should().BeTrue();
        result.AppError.Type.Should().Be(ParticipantErrors.NicknameEmpty.Type);
    }
    
    private async Task AssertParticipantCannotBeRemoved(
        ParticipantId removedParticipantId,
        ParticipantId payingParticipantId,
        ParticipantId allocationParticipantId
    )
    {
        MockExpense(payingParticipantId, allocationParticipantId);

        var result = await handler.Handle(ComposeCommandWithout(removedParticipantId), default);

        result.IsFailure.Should().BeTrue();
        result.AppError.Should().Be(SettlementErrors.ParticipantHasExpenses);
        settlement.Participants.Should().Contain(x => x.Id == removedParticipantId);
        await unitOfWork.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    private void MockExpense(ParticipantId payingParticipantId, ParticipantId allocationParticipantId)
    {
        var expense = Expense.Create(
            fixture.Create<string>(),
            fixture.Create<DateOnly>(),
            settlement.Id,
            payingParticipantId,
            new Dictionary<ParticipantId, decimal> { [allocationParticipantId] = 10M }
        ).Value;

        expenseRepository
            .GetAllBySettlementId(settlement.Id, Arg.Any<CancellationToken>())
            .Returns([expense]);
    }

    private UpdateSettlementCommand ComposeCommandWithout(ParticipantId participantId)
    {
        return ComposeCommand()
            .With(x => x.Participants, settlement.Participants
                .Where(x => x.Id != participantId)
                .Select(x => new UpdateSettlementCommandParticipant(x.Id.Value, x.Nickname))
                .ToList()
            )
            .Create();
    }

    private IPostprocessComposer<UpdateSettlementCommand> ComposeCommand()
    {
        var participants = settlement.Participants.Select(x => new UpdateSettlementCommandParticipant(
            x.Id.Value,
            fixture.Create<string>())
        ).ToList();

        return fixture
            .Build<UpdateSettlementCommand>()
            .With(x => x.Id, settlement.Id.Value)
            .With(x => x.Participants, participants);
    }
}
