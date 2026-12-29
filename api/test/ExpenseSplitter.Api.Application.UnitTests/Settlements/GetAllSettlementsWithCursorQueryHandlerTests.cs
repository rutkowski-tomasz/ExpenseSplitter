using ExpenseSplitter.Api.Application.Abstractions.Authentication;
using ExpenseSplitter.Api.Application.Settlements.GetAllSettlements;
using ExpenseSplitter.Api.Domain.Expenses;
using ExpenseSplitter.Api.Domain.Settlements;
using ExpenseSplitter.Api.Domain.SettlementUsers;
using ExpenseSplitter.Api.Domain.Users;

namespace ExpenseSplitter.Api.Application.UnitTests.Settlements;

public class GetAllSettlementsWithCursorQueryHandlerTests
{
    private readonly Fixture fixture = CustomFixture.Create();
    private readonly ISettlementRepository settlementRepository = Substitute.For<ISettlementRepository>();
    private readonly IExpenseRepository expenseRepository = Substitute.For<IExpenseRepository>();
    private readonly ISettlementUserRepository settlementUserRepository = Substitute.For<ISettlementUserRepository>();
    private readonly IUserContext userContext = Substitute.For<IUserContext>();
    private readonly GetAllSettlementsWithCursorQueryHandler handler;
    private readonly GetAllSettlementsWithCursorQuery query;
    private readonly Settlement settlement;

    public GetAllSettlementsWithCursorQueryHandlerTests()
    {
        var userId = fixture.Create<UserId>();
        userContext.UserId.Returns(userId);

        query = fixture.Create<GetAllSettlementsWithCursorQuery>();
        settlement = fixture.Create<Settlement>();

        settlementRepository
            .GetPagedWithCursor(userId, query.Cursor, query.Limit, Arg.Any<CancellationToken>())
            .Returns(new SettlementPageResult([settlement], "next-cursor", true));

        handler = new GetAllSettlementsWithCursorQueryHandler(
            settlementRepository,
            expenseRepository,
            settlementUserRepository,
            userContext
        );
    }

    [Fact]
    public async Task Handle_ShouldMapSettlementsAndPagingToDto()
    {
        var response = await handler.Handle(query, default);

        response.IsSuccess.Should().BeTrue();
        response.Value.NextCursor.Should().Be("next-cursor");
        response.Value.HasMore.Should().BeTrue();
        response.Value.Settlements.Should().BeEquivalentTo([
            new GetAllSettlementsQueryResultSettlement(
                settlement.Id.Value,
                settlement.Name,
                0,
                0M,
                settlement.UpdatedOnUtc,
                0M
            )
        ]);
    }

    [Theory]
    [InlineData(0, false)]
    [InlineData(1, true)]
    [InlineData(100, true)]
    [InlineData(101, false)]
    public async Task Validate_ShouldCheckLimit(int limit, bool expectedValue)
    {
        var validator = new GetAllSettlementsWithCursorQueryValidator();
        var result = await validator.ValidateAsync(query with { Limit = limit });

        result.IsValid.Should().Be(expectedValue);
    }
}
