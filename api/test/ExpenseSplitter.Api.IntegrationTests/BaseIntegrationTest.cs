using ExpenseSplitter.Api.Infrastructure;
using MediatR;
using Microsoft.Extensions.DependencyInjection;

namespace ExpenseSplitter.Api.IntegrationTests;

public abstract class BaseIntegrationTest : IClassFixture<IntegrationTestWebAppFactory>, IDisposable
{
    protected readonly IntegrationTestWebAppFactory AppFactory;
    protected readonly ISender Sender;
    protected readonly ApplicationDbContext DbContext;
    private readonly IServiceScope scope;

    protected BaseIntegrationTest(IntegrationTestWebAppFactory appFactory)
    {
        AppFactory = appFactory;
        scope = appFactory.Services.CreateScope();

        Sender = scope.ServiceProvider.GetRequiredService<ISender>();
        DbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    }

    public void Dispose()
    {
        Dispose(true);
        GC.SuppressFinalize(this);
    }

    protected virtual void Dispose(bool disposing)
    {
        if (disposing)
        {
            scope.Dispose();
        }
    }
}
