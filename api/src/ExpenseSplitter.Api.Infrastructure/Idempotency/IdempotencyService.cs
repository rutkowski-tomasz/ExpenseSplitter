using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using ExpenseSplitter.Api.Application.Abstractions.Caching;
using ExpenseSplitter.Api.Application.Abstractions.Idempotency;
using ExpenseSplitter.Api.Domain.Abstractions;
using Microsoft.AspNetCore.Http;

namespace ExpenseSplitter.Api.Infrastructure.Idempotency;

internal sealed class IdempotencyService(
    ICacheService cacheService,
    IHttpContextAccessor accessor
) : IIdempotencyService
{
    private const string IdempotencyKeyHeaderName = "X-Idempotency-Key";
    private readonly AppError noIdempotencyKey = new(ErrorType.NotFound, "Idempotency key not found in headers");
    private readonly AppError idempotencyKeyNotAGuid = new(ErrorType.PreConditionFailed, "Idempotency key is not a valid GUID");
    private readonly TimeSpan idempotencyExpiration = TimeSpan.FromHours(24);

    public Result<Guid> GetIdempotencyKeyFromHeaders()
    {
        var idempotencyKey = accessor.HttpContext?.Request.Headers[IdempotencyKeyHeaderName].FirstOrDefault();

        if (idempotencyKey is null)
        {
            return noIdempotencyKey;
        }

        return Guid.TryParse(idempotencyKey, out var parsedIdempotencyKey)
            ? parsedIdempotencyKey
            : idempotencyKeyNotAGuid;
    }

    public Task<(bool isProcessed, T? result)> GetProcessedRequest<T>(Guid parsedIdempotencyKey, object request, CancellationToken cancellationToken)
    {
        var cacheKey = BuildIdempotencyCacheKey<T>(parsedIdempotencyKey, request);

        return cacheKey is null
            ? Task.FromResult((false, default(T)))
            : cacheService.TryGet<T>(cacheKey, cancellationToken);
    }

    public Task SaveIdempotentRequest<T>(Guid parsedIdempotencyKey, object request, T value, CancellationToken cancellationToken)
    {
        var cacheKey = BuildIdempotencyCacheKey<T>(parsedIdempotencyKey, request);

        return cacheKey is null
            ? Task.CompletedTask
            : cacheService.Set(cacheKey, value, idempotencyExpiration, cancellationToken);
    }

    private string? BuildIdempotencyCacheKey<T>(Guid parsedIdempotencyKey, object request)
    {
        var httpContext = accessor.HttpContext!;
        var userId = httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (userId is null)
        {
            return null;
        }

        var requestHash = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(request)));

        return $"IdempotentRequest_{userId}_{typeof(T).Name}_{parsedIdempotencyKey}_{httpContext.Request.Method}_{httpContext.Request.Path}_{requestHash}";
    }
}
