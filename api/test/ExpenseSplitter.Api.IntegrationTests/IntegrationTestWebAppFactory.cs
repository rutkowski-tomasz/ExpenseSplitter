using System.Net.Http.Headers;
using System.Security.Claims;
using ExpenseSplitter.Api.Domain.Users;
using ExpenseSplitter.Api.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Testcontainers.PostgreSql;

namespace ExpenseSplitter.Api.IntegrationTests;

public class IntegrationTestWebAppFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private const string TestUserId = "00000000-0000-0000-0000-000000000000";
    private readonly PostgreSqlContainer postgreSqlContainer = new PostgreSqlBuilder("postgres:17-alpine")
        .WithDatabase("expensesplitter")
        .WithUsername("admin")
        .WithPassword("admin")
        .Build();

    public async Task InitializeAsync()
    {
        await postgreSqlContainer.StartAsync();
        await AddUserAsync(new UserId(Guid.Parse(TestUserId)));
    }

    public async Task<HttpClient> CreateClientForNewUserAsync()
    {
        var userId = UserId.New();
        await AddUserAsync(userId);

        var client = CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            JwtBearerDefaults.AuthenticationScheme,
            TestAccessToken.Create(userId.Value)
        );

        return client;
    }

    private async Task AddUserAsync(UserId userId)
    {
        using var scope = Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        var user = User.Create("Test user", $"{userId.Value}@test.com", userId).Value;
        dbContext.Users.Add(user);
        await dbContext.SaveChangesAsync();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureTestServices(services =>
        {
            var descriptor = services
                .SingleOrDefault(s => s.ServiceType == typeof(DbContextOptions<ApplicationDbContext>));

            if (descriptor is not null)
            {
                services.Remove(descriptor);
            }

            services.AddDbContext<ApplicationDbContext>(options => options
                .UseNpgsql(postgreSqlContainer.GetConnectionString())
                .UseSnakeCaseNamingConvention()
            );

            ConfigureIHttpContextAccessor(services);
            ConfigureJwtBearer(services);
        });
    }

    private static void ConfigureIHttpContextAccessor(IServiceCollection services)
    {
        var httpContextAccessorDescriptor = services
            .Single(s => s.ServiceType == typeof(IHttpContextAccessor));

        services.Remove(httpContextAccessorDescriptor);

        var claimsPrincipal = new ClaimsPrincipal(new ClaimsIdentity([
            new(ClaimTypes.NameIdentifier, TestUserId)
        ]));

        services.AddSingleton<IHttpContextAccessor>(
            new TestHttpContextAccessor(new DefaultHttpContext { User = claimsPrincipal })
        );
    }

    private static void ConfigureJwtBearer(IServiceCollection services)
    {
        services.Configure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
        {
            options.Configuration = new OpenIdConnectConfiguration();
            options.Audience = TestAccessToken.Audience;
            options.TokenValidationParameters.ValidIssuer = TestAccessToken.Issuer;
            options.TokenValidationParameters.IssuerSigningKey = TestAccessToken.SigningKey;
        });
    }

    public new Task DisposeAsync()
    {
        return postgreSqlContainer.DisposeAsync().AsTask();
    }
}
