using System.Diagnostics;
using Microsoft.Extensions.Logging;

namespace ExpenseSplitter.Api.Infrastructure.Authentication;

public class LoggingDelegatingHandler(ILogger<LoggingDelegatingHandler> logger) : DelegatingHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        try
        {
            if (logger.IsEnabled(LogLevel.Information))
            {
                logger.LogInformation(
                    "Sending HTTP request to {Method} {Uri}",
                    request.Method,
                    request.RequestUri
                );
            }

            var stopWatch = Stopwatch.StartNew();
            var result = await base.SendAsync(request, cancellationToken);

            if (logger.IsEnabled(LogLevel.Information))
            {
                logger.LogInformation(
                    "Received HTTP response {StatusCode} in {Duration}ms",
                    result.StatusCode,
                    stopWatch.ElapsedMilliseconds
                );
            }

            return result;
        }
        catch (Exception e)
        {
            logger.LogError(e, "HTTP request failed");
            throw new HttpRequestException(e.Message, e);
        }
    }
}
