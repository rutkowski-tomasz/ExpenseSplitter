using ExpenseSplitter.Api.Infrastructure.Caching;
using Microsoft.Extensions.Caching.Memory;

namespace ExpenseSplitter.Api.Infrastructure.UnitTests.Caching;

public sealed class InMemoryCacheServiceTests : IDisposable
{
    private readonly MemoryCache memoryCache = new(new MemoryCacheOptions());
    private readonly InMemoryCacheService cacheService;

    public InMemoryCacheServiceTests()
    {
        cacheService = new InMemoryCacheService(memoryCache);
    }

    [Fact]
    public async Task BatchGetOrCreate_ShouldUseFactoryOnlyForMissingKeys()
    {
        await cacheService.Set("Key1", "Value1");
        var requestedKeys = new List<string>();

        var result = await cacheService.BatchGetOrCreate(
            ["Key1", "Key2"],
            (keys, _) =>
            {
                requestedKeys.AddRange(keys);
                return Task.FromResult(keys.ToDictionary(key => key, key => $"Factory{key}"));
            }
        );

        requestedKeys.Should().Equal("Key2");
        result.Should().BeEquivalentTo(new Dictionary<string, string>
        {
            ["Key1"] = "Value1",
            ["Key2"] = "FactoryKey2"
        });
    }

    public void Dispose()
    {
        memoryCache.Dispose();
    }
}
