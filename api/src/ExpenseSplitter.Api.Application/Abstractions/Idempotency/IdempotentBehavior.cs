using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization;
using ExpenseSplitter.Api.Application.Abstractions.Cqrs;
using ExpenseSplitter.Api.Domain.Abstractions;
using MediatR;

namespace ExpenseSplitter.Api.Application.Abstractions.Idempotency;

internal static class JsonSerializerConfig
{
    internal static readonly JsonSerializerOptions JsonSerializerOptions = new()
    {
        Converters = { new ResultJsonConverterFactory() }
    };
}

// Note there is also IdempotentFilter which works on request level
internal sealed class IdempotentBehavior<TRequest, TResponse>(IIdempotencyService service)
    : IPipelineBehavior<TRequest, TResponse>
    where TRequest : IBaseCommand
    where TResponse : Result
{
    public async Task<TResponse> Handle(TRequest request, RequestHandlerDelegate<TResponse> next, CancellationToken cancellationToken)
    {
        var getIdempotencyKey = service.GetIdempotencyKeyFromHeaders();
        if (getIdempotencyKey.IsFailure)
        {
            return await next(cancellationToken);
        }
        
        var parsedIdempotencyKey = getIdempotencyKey.Value;
        var (isProcessed, cachedResponse) = await service.GetProcessedRequest<string>(
            parsedIdempotencyKey,
            request,
            cancellationToken
        );
        
        if (isProcessed)
        {
            var deserialized = JsonSerializer.Deserialize<TResponse?>(cachedResponse!, JsonSerializerConfig.JsonSerializerOptions);
            return deserialized;
        }
        
        var response = await next(cancellationToken);
        if (response.IsFailure)
        {
            return response;
        }

        var serialized = JsonSerializer.Serialize(response, JsonSerializerConfig.JsonSerializerOptions);
        await service.SaveIdempotentRequest(parsedIdempotencyKey, request, serialized, cancellationToken);

        return response;
    }
}

public class ResultJsonConverterFactory : JsonConverterFactory
{
    public override bool CanConvert(Type typeToConvert)
    {
        return typeToConvert == typeof(Result) ||
               typeToConvert.IsGenericType &&
               typeToConvert.GetGenericTypeDefinition() == typeof(Result<>);
    }

    public override JsonConverter? CreateConverter(
        Type typeToConvert, 
        JsonSerializerOptions options)
    {
        if (typeToConvert == typeof(Result))
        {
            return new ResultJsonConverter();
        }

        var valueType = typeToConvert.GetGenericArguments()[0];
        
        var converterInstance = (JsonConverter)Activator.CreateInstance(
            typeof(ResultJsonConverter<>).MakeGenericType(valueType),
            BindingFlags.Instance | BindingFlags.Public,
            binder: null,
            args: null,
            culture: null)!;

        return converterInstance;
    }
}

public class ResultJsonConverter : JsonConverter<Result>
{
    public override Result Read(
        ref Utf8JsonReader reader,
        Type typeToConvert,
        JsonSerializerOptions options)
    {
        using var jsonDocument = JsonDocument.ParseValue(ref reader);
        var root = jsonDocument.RootElement;

        return root.GetProperty("IsSuccess").GetBoolean()
            ? Result.Success()
            : Result.Failure(root.GetProperty("AppError").Deserialize<AppError>(options)!);
    }

    public override void Write(
        Utf8JsonWriter writer,
        Result value,
        JsonSerializerOptions options)
    {
        writer.WriteStartObject();
        writer.WriteBoolean("IsSuccess", value.IsSuccess);

        if (value.IsFailure)
        {
            writer.WritePropertyName("AppError");
            JsonSerializer.Serialize(writer, value.AppError, options);
        }

        writer.WriteEndObject();
    }
}

public class ResultJsonConverter<TValue> : JsonConverter<Result<TValue>>
{
    public override Result<TValue> Read(
        ref Utf8JsonReader reader, 
        Type typeToConvert, 
        JsonSerializerOptions options)
    {
        using var jsonDocument = JsonDocument.ParseValue(ref reader);
        var root = jsonDocument.RootElement;

        return root.GetProperty("IsSuccess").GetBoolean()
            ? Result.Success(root.GetProperty("Value").Deserialize<TValue>(options)!)
            : Result.Failure<TValue>(root.GetProperty("AppError").Deserialize<AppError>(options)!);
    }

    public override void Write(
        Utf8JsonWriter writer, 
        Result<TValue> value, 
        JsonSerializerOptions options)
    {
        writer.WriteStartObject();
        writer.WriteBoolean("IsSuccess", value.IsSuccess);
        
        if (value.IsSuccess)
        {
            writer.WritePropertyName("Value");
            JsonSerializer.Serialize(writer, value.Value, options);
        }
        else
        {
            writer.WritePropertyName("AppError");
            JsonSerializer.Serialize(writer, value.AppError, options);
        }
        
        writer.WriteEndObject();
    }
}

