using System.Diagnostics.Metrics;
using ExpenseSplitter.Api.Infrastructure.Metrics;
using Microsoft.Extensions.DependencyInjection;

namespace ExpenseSplitter.Api.Infrastructure.UnitTests.Metrics;

public class MetricsServiceTests
{
    [Fact]
    public void MetricsService_ShouldDescribeCountersWithoutUnit()
    {
        using var serviceProvider = new ServiceCollection().AddMetrics().BuildServiceProvider();
        var meterFactory = serviceProvider.GetRequiredService<IMeterFactory>();
        var instruments = new List<Instrument>();

        using var listener = new MeterListener();
        listener.InstrumentPublished = (instrument, _) =>
        {
            if (ReferenceEquals(instrument.Meter.Scope, meterFactory))
            {
                instruments.Add(instrument);
            }
        };
        listener.Start();

        _ = new MetricsService(meterFactory);

        instruments.Select(x => x.Description).Should().Equal("Number of registered users", "Number of active users");
        instruments.Should().OnlyContain(x => x.Unit == null);
    }
}
