using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using BuildKart.API.Data;
using BuildKart.API.DTOs;
using BuildKart.API.Models;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace BuildKart.API.Tests;

public sealed class OrderManagementApiTests(OrderManagementApiFactory factory)
    : IClassFixture<OrderManagementApiFactory>
{
    [Fact]
    public async Task AdminCanListAllPagesOfOrderRequests()
    {
        await factory.EnsureSeededAsync();
        using var client = factory.CreateAuthenticatedClient("Admin");

        using var firstPageResponse = await client.GetAsync("/api/orders?page=1&pageSize=2");
        Assert.Equal(HttpStatusCode.OK, firstPageResponse.StatusCode);
        var firstPage = await firstPageResponse.Content.ReadFromJsonAsync<PagedResultDto<OrderDto>>();
        Assert.NotNull(firstPage);
        Assert.Equal(1, firstPage.Page);
        Assert.Equal(2, firstPage.PageSize);
        Assert.Equal(3, firstPage.TotalCount);
        Assert.Equal(2, firstPage.TotalPages);
        Assert.Equal(2, firstPage.Items.Count);

        using var secondPageResponse = await client.GetAsync("/api/orders?page=2&pageSize=2");
        Assert.Equal(HttpStatusCode.OK, secondPageResponse.StatusCode);
        var secondPage = await secondPageResponse.Content.ReadFromJsonAsync<PagedResultDto<OrderDto>>();
        Assert.NotNull(secondPage);
        Assert.Single(secondPage.Items);
        Assert.Equal(3, firstPage.Items.Concat(secondPage.Items).Select(order => order.Id).Distinct().Count());
    }

    [Fact]
    public async Task AdminCanFetchCompleteOrderDetails()
    {
        await factory.EnsureSeededAsync();
        using var client = factory.CreateAuthenticatedClient("Admin");
        var orderId = await factory.GetSeedOrderIdAsync("BK-TEST-1");

        using var response = await client.GetAsync($"/api/orders/{orderId}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var order = await response.Content.ReadFromJsonAsync<OrderDto>();
        Assert.NotNull(order);
        Assert.Equal("BK-TEST-1", order.OrderNumber);
        Assert.Equal("Test Customer", order.CustomerName);
        Assert.Equal("9876543210", order.CustomerMobile);
        Assert.Equal("Test location", order.CustomerLocation);
        Assert.Equal("New Request", order.Status);
        Assert.Equal("Not Paid", order.PaymentStatus);
        Assert.Equal("12mm", order.Thickness);
        Assert.Equal("8 x 4 feet", order.Size);
        Assert.Equal(3m, Assert.Single(order.Items).Quantity);
    }

    [Theory]
    [InlineData("Customer")]
    [InlineData("Sales")]
    public async Task NonAdminCannotAccessOrderManagementEndpoints(string role)
    {
        await factory.EnsureSeededAsync();
        using var client = factory.CreateAuthenticatedClient(role);
        var orderId = await factory.GetSeedOrderIdAsync("BK-TEST-1");

        using var listResponse = await client.GetAsync("/api/orders?page=1&pageSize=10");
        using var detailResponse = await client.GetAsync($"/api/orders/{orderId}");
        using var updateResponse = await client.PutAsJsonAsync(
            $"/api/orders/{orderId}/status",
            new { status = "Contacted" });

        Assert.Equal(HttpStatusCode.Forbidden, listResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, detailResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, updateResponse.StatusCode);
    }

    [Fact]
    public async Task UnauthenticatedCallerCannotAccessAdminOrderListOrOrderDetails()
    {
        await factory.EnsureSeededAsync();
        using var client = factory.CreateClient();
        var orderId = await factory.GetSeedOrderIdAsync("BK-TEST-1");

        using var listResponse = await client.GetAsync("/api/orders?page=1&pageSize=10");
        using var detailResponse = await client.GetAsync($"/api/orders/{orderId}");

        Assert.Equal(HttpStatusCode.Unauthorized, listResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, detailResponse.StatusCode);
    }

    [Fact]
    public async Task AdminOrderListRejectsInvalidPageSize()
    {
        await factory.EnsureSeededAsync();
        using var client = factory.CreateAuthenticatedClient("Admin");

        using var response = await client.GetAsync("/api/orders?page=1&pageSize=101");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task AdminCannotManuallyChangePaymentStatusThroughOrderRequestApi()
    {
        await factory.EnsureSeededAsync();
        using var client = factory.CreateAuthenticatedClient("Admin");
        var orderId = await factory.GetSeedOrderIdAsync("BK-TEST-1");

        using var response = await client.PutAsJsonAsync(
            $"/api/orders/{orderId}/status",
            new { paymentStatus = "Paid" });
        using var detailResponse = await client.GetAsync($"/api/orders/{orderId}");
        var order = await detailResponse.Content.ReadFromJsonAsync<OrderDto>();

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, detailResponse.StatusCode);
        Assert.NotNull(order);
        Assert.Equal("Not Paid", order.PaymentStatus);
    }
}

public sealed class OrderManagementApiFactory : WebApplicationFactory<Program>
{
    private readonly string _databaseName = Guid.NewGuid().ToString("N");
    private readonly SemaphoreSlim _seedLock = new(1, 1);
    private bool _seeded;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureAppConfiguration((_, configuration) =>
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:BuildKart"] = "Server=BuildKartTests;",
                ["Authentication:Jwt:Issuer"] = "BuildKart.API",
                ["Authentication:Jwt:Audience"] = "BuildKart.React",
                ["Cors:AllowedOrigins:0"] = "http://localhost:5173"
            }));
        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<BuildKartDbContext>();
            services.RemoveAll<DbContextOptions<BuildKartDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<BuildKartDbContext>>();
            services.AddDbContext<BuildKartDbContext>(options =>
                options.UseInMemoryDatabase(_databaseName)
                    .ConfigureWarnings(warnings => warnings.Ignore(InMemoryEventId.TransactionIgnoredWarning)));
        });
    }

    public HttpClient CreateAuthenticatedClient(string role)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", CreateToken(role));
        return client;
    }

    public async Task EnsureSeededAsync()
    {
        await _seedLock.WaitAsync();
        try
        {
            if (_seeded) return;

            using var scope = Services.CreateScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<BuildKartDbContext>();
            var category = new Category { Name = "Bison Boards" };
            var product = new Product
            {
                Sku = "TEST-BISON-12MM",
                Name = "Cement Board 12mm",
                UnitPrice = 950m,
                Category = category
            };
            var customer = new Customer
            {
                Name = "Test Customer",
                Phone = "9876543210",
                Address = "Test location"
            };

            for (var index = 1; index <= 3; index++)
            {
                var order = new Order
                {
                    OrderNumber = $"BK-TEST-{index}",
                    Customer = customer,
                    Status = "New Request",
                    PaymentStatus = "Not Paid",
                    Thickness = "12mm",
                    Size = "8 x 4 feet",
                    Notes = product.Name,
                    CreatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-index),
                    Items =
                    [
                        new OrderItem
                        {
                            Product = product,
                            Quantity = index + 2,
                            UnitPriceAtOrder = product.UnitPrice
                        }
                    ]
                };
                dbContext.Orders.Add(order);
            }

            await dbContext.SaveChangesAsync();
            _seeded = true;
        }
        finally
        {
            _seedLock.Release();
        }
    }

    public async Task<int> GetSeedOrderIdAsync(string orderNumber)
    {
        using var scope = Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<BuildKartDbContext>();
        return await dbContext.Orders
            .Where(order => order.OrderNumber == orderNumber)
            .Select(order => order.Id)
            .SingleAsync();
    }

    private string CreateToken(string role)
    {
        var configuration = Services.GetRequiredService<IConfiguration>();
        var signingKey = configuration["Authentication:Jwt:SigningKey"]
            ?? throw new InvalidOperationException("The test API did not configure a JWT signing key.");
        var issuer = configuration["Authentication:Jwt:Issuer"] ?? "BuildKart.API";
        var audience = configuration["Authentication:Jwt:Audience"] ?? "BuildKart.React";
        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)),
            SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims:
            [
                new Claim("sub", "1"),
                new Claim("role", role),
                new Claim("name", role)
            ],
            notBefore: DateTime.UtcNow.AddMinutes(-1),
            expires: DateTime.UtcNow.AddMinutes(10),
            signingCredentials: credentials);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
