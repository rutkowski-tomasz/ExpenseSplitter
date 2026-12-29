using ExpenseSplitter.Api.Infrastructure.Caching;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.Caching.Hybrid;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;

namespace ExpenseSplitter.Api.Infrastructure.UnitTests.Caching;

public sealed class HybridCacheServiceTests : IDisposable
{
    private readonly IDistributedCache distributedCache = Substitute.For<IDistributedCache>();
    private readonly ServiceProvider serviceProvider;
    private readonly HybridCacheService cacheService;

    public HybridCacheServiceTests()
    {
        var services = new ServiceCollection();
        services.AddSingleton(distributedCache);
        services.AddHybridCache();
        serviceProvider = services.BuildServiceProvider();

        cacheService = new HybridCacheService(serviceProvider.GetRequiredService<HybridCache>());
    }

    [Fact]
    public async Task TryGet_ShouldNotWriteToCache_WhenKeyIsMissing()
    {
        var (isFound, result) = await cacheService.TryGet<string>("Key", CancellationToken.None);

        isFound.Should().BeFalse();
        result.Should().BeNull();
        await distributedCache.DidNotReceiveWithAnyArgs().SetAsync(default!, default!, default!, default);
    }

    [Fact]
    public async Task TryGet_ShouldReturnValue_WhenKeyIsCached()
    {
        await cacheService.Set("Key", "Value");

        var (isFound, result) = await cacheService.TryGet<string>("Key", CancellationToken.None);

        isFound.Should().BeTrue();
        result.Should().Be("Value");
    }

    public void Dispose()
    {
        serviceProvider.Dispose();
    }
}
