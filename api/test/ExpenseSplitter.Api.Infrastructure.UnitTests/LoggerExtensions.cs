using Microsoft.Extensions.Logging;
using NSubstitute;

namespace ExpenseSplitter.Api.Infrastructure.UnitTests;

internal static class LoggerExtensions
{
    public static IEnumerable<string> GetLoggedMessages(this ILogger logger)
    {
        return logger
            .ReceivedCalls()
            .Where(call => call.GetMethodInfo().Name == nameof(ILogger.Log))
            .Select(call => call.GetArguments()[2]!.ToString()!);
    }
}
