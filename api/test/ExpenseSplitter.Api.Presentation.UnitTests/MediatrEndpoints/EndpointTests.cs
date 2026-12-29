using ExpenseSplitter.Api.Application.Settlements.DeleteSettlement;
using ExpenseSplitter.Api.Domain.Abstractions;
using ExpenseSplitter.Api.Presentation.MediatrEndpoints;
using MediatR;
using Microsoft.AspNetCore.Http;

namespace ExpenseSplitter.Api.Presentation.UnitTests.MediatrEndpoints;

public class EndpointTests
{
    private readonly ISender sender = Substitute.For<ISender>();

    [Theory]
    [InlineData(ErrorType.None, StatusCodes.Status500InternalServerError)]
    [InlineData(ErrorType.Validation, StatusCodes.Status400BadRequest)]
    [InlineData(ErrorType.NotFound, StatusCodes.Status404NotFound)]
    [InlineData(ErrorType.BadRequest, StatusCodes.Status400BadRequest)]
    [InlineData(ErrorType.ServerInternalError, StatusCodes.Status500InternalServerError)]
    [InlineData(ErrorType.PreConditionFailed, StatusCodes.Status412PreconditionFailed)]
    [InlineData(ErrorType.Conflict, StatusCodes.Status409Conflict)]
    [InlineData(ErrorType.BadGateway, StatusCodes.Status502BadGateway)]
    [InlineData(ErrorType.Unauthorized, StatusCodes.Status401Unauthorized)]
    [InlineData(ErrorType.NotModified, StatusCodes.Status304NotModified)]
    public async Task HandleCommand_ShouldMapErrorTypeToStatusCode(ErrorType errorType, int expectedStatusCode)
    {
        var command = new DeleteSettlementCommand(Guid.CreateVersion7());
        sender
            .Send(command, Arg.Any<CancellationToken>())
            .Returns(Result.Failure(new AppError(errorType, "Description")));

        var result = await TestEndpoint.Handle(sender, command);

        result
            .Should().BeAssignableTo<IStatusCodeHttpResult>()
            .Which.StatusCode.Should().Be(expectedStatusCode);
    }

    private sealed class TestEndpoint() : Endpoint<DeleteSettlementCommand, DeleteSettlementCommand>(
        EndpointDefinition.Delete(""),
        request => request
    )
    {
        public static Task<IResult> Handle(ISender sender, DeleteSettlementCommand command)
        {
            return HandleCommand(sender, command);
        }
    }
}
