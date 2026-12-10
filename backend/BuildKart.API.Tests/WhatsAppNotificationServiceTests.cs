using System.Net;
using System.Text;
using System.Text.Json;
using BuildKart.API.Data;
using BuildKart.API.Models;
using BuildKart.API.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace BuildKart.API.Tests;

public sealed class WhatsAppNotificationServiceTests
{
    [Fact]
    public async Task SendOrderCreatedNotificationsAsync_SendsTemplateToEachAdminOnce()
    {
        await using var dbContext = CreateDbContext();
        var order = await CreateOrderAsync(dbContext);
        var handler = new CapturingHandler(HttpStatusCode.OK);
        var service = CreateService(dbContext, handler);

        await service.SendOrderCreatedNotificationsAsync(order, CancellationToken.None);
        await service.SendOrderCreatedNotificationsAsync(order, CancellationToken.None);

        Assert.Equal(2, handler.Requests.Count);
        Assert.Equal(
            new[] { "14155552671", "919876543210" },
            handler.Requests.Select(request => request.To).Order().ToArray());
        Assert.All(handler.Requests, request =>
        {
            Assert.Equal("Bearer test-token", request.Authorization);
            Assert.Equal("template", request.Type);
            Assert.Equal("bk_admin_order", request.TemplateName);
            Assert.Equal("BK-1001", request.BodyParameters[0]);
            Assert.Equal("Ravi Kumar", request.BodyParameters[1]);
            Assert.Equal("9999999999", request.BodyParameters[2]);
            Assert.Contains("Cement Board 12mm × 20 (12mm, 8 x 4 feet)", request.BodyParameters);
            Assert.Contains("INR 0.00", request.BodyParameters);
            Assert.Equal("Hyderabad", request.BodyParameters[5]);
            Assert.Equal(
                order.CreatedAtUtc.ToString("yyyy-MM-dd HH:mm 'UTC'", System.Globalization.CultureInfo.InvariantCulture),
                request.BodyParameters[6]);
        });
        Assert.Equal(2, await dbContext.WhatsAppNotificationLogs.CountAsync());
        Assert.All(await dbContext.WhatsAppNotificationLogs.ToListAsync(),
            notification => Assert.Equal("Accepted", notification.Status));
    }

    [Fact]
    public async Task SendOrderCreatedNotificationsAsync_SendsCustomerTemplateOnlyWithOptIn()
    {
        await using var dbContext = CreateDbContext();
        var order = await CreateOrderAsync(dbContext, whatsAppOptIn: true);
        var handler = new CapturingHandler(HttpStatusCode.OK);
        var service = CreateService(dbContext, handler);

        await service.SendOrderCreatedNotificationsAsync(order, CancellationToken.None);

        Assert.Equal(3, handler.Requests.Count);
        var customerRequest = Assert.Single(handler.Requests, request => request.To == "919999999999");
        Assert.Equal("bk_customer_order", customerRequest.TemplateName);
        Assert.Contains("BK-1001", customerRequest.BodyParameters);
        Assert.Contains("Cement Board 12mm × 20 (12mm, 8 x 4 feet)", customerRequest.BodyParameters);
        Assert.Equal(3, await dbContext.WhatsAppNotificationLogs.CountAsync());
    }

    [Fact]
    public async Task SendOrderCreatedNotificationsAsync_SkipsLocalCustomerNumberWithoutCountryCode()
    {
        await using var dbContext = CreateDbContext();
        var order = await CreateOrderAsync(dbContext, whatsAppOptIn: true);
        var handler = new CapturingHandler(HttpStatusCode.OK);
        var service = CreateService(dbContext, handler, defaultCountryCode: null);

        await service.SendOrderCreatedNotificationsAsync(order, CancellationToken.None);

        Assert.Equal(2, handler.Requests.Count);
        Assert.DoesNotContain(handler.Requests, request => request.To == "9999999999");
        Assert.Equal(2, await dbContext.WhatsAppNotificationLogs.CountAsync());
    }

    [Fact]
    public async Task SendOrderCreatedNotificationsAsync_LogsFailureWithoutThrowingOrRetryingSameNotification()
    {
        await using var dbContext = CreateDbContext();
        var order = await CreateOrderAsync(dbContext);
        var handler = new CapturingHandler(HttpStatusCode.BadRequest);
        var service = CreateService(dbContext, handler);

        await service.SendOrderCreatedNotificationsAsync(order, CancellationToken.None);
        await service.SendOrderCreatedNotificationsAsync(order, CancellationToken.None);

        Assert.Equal(2, handler.Requests.Count);
        Assert.Equal(2, await dbContext.WhatsAppNotificationLogs.CountAsync());
        Assert.All(await dbContext.WhatsAppNotificationLogs.ToListAsync(),
            notification =>
            {
                Assert.Equal("Failed", notification.Status);
                Assert.Equal("HTTP 400", notification.LastError);
            });
        Assert.Equal(0m, (await dbContext.Orders.SingleAsync()).Total);
    }

    private static BuildKartDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<BuildKartDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString("N"))
            .Options;
        return new BuildKartDbContext(options);
    }

    private static async Task<Order> CreateOrderAsync(
        BuildKartDbContext dbContext,
        bool whatsAppOptIn = false)
    {
        var category = new Category { Name = "Bison Boards" };
        var product = new Product
        {
            Sku = "BISON-12MM",
            Name = "Cement Board 12mm",
            UnitPrice = 950m,
            Category = category
        };
        var customer = new Customer
        {
            Name = "Ravi Kumar",
            Phone = "9999999999",
            Address = "Hyderabad"
        };
        var order = new Order
        {
            OrderNumber = "BK-1001",
            Customer = customer,
            Status = "New Request",
            PaymentStatus = "Not Paid",
            Thickness = "12mm",
            Size = "8 x 4 feet",
            Total = 0,
            WhatsAppOptIn = whatsAppOptIn,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            Items =
            [
                new OrderItem
                {
                    Product = product,
                    Quantity = 20,
                    UnitPriceAtOrder = product.UnitPrice
                }
            ]
        };
        dbContext.Orders.Add(order);
        await dbContext.SaveChangesAsync();
        return order;
    }

    private static WhatsAppNotificationService CreateService(
        BuildKartDbContext dbContext,
        CapturingHandler handler,
        string? defaultCountryCode = "91")
    {
        var settings = new Dictionary<string, string?>
        {
            ["WHATSAPP_TOKEN"] = "test-token",
            ["WHATSAPP_PHONE_NUMBER_ID"] = "test-phone-number-id",
            ["WHATSAPP_ADMIN_NUMBERS"] = "+91 9876543210, +1 (415) 555-2671",
            ["WHATSAPP_ADMIN_TEMPLATE_NAME"] = "bk_admin_order",
            ["WHATSAPP_CUSTOMER_TEMPLATE_NAME"] = "bk_customer_order",
            ["WHATSAPP_TEMPLATE_LANGUAGE"] = "en_US"
        };
        if (defaultCountryCode is not null)
        {
            settings["WHATSAPP_DEFAULT_COUNTRY_CODE"] = defaultCountryCode;
        }

        var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
        return new WhatsAppNotificationService(
            new HttpClient(handler),
            dbContext,
            configuration,
            NullLogger<WhatsAppNotificationService>.Instance);
    }

    private sealed class CapturingHandler(HttpStatusCode responseStatus) : HttpMessageHandler
    {
        public List<CapturedRequest> Requests { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            using var document = JsonDocument.Parse(
                await request.Content!.ReadAsStringAsync(cancellationToken));
            var root = document.RootElement;
            var parameters = root.GetProperty("template")
                .GetProperty("components")[0]
                .GetProperty("parameters")
                .EnumerateArray()
                .Select(parameter => parameter.GetProperty("text").GetString() ?? string.Empty)
                .ToArray();
            Requests.Add(new CapturedRequest(
                root.GetProperty("to").GetString()!,
                root.GetProperty("type").GetString()!,
                root.GetProperty("template").GetProperty("name").GetString()!,
                request.Headers.Authorization?.ToString() ?? string.Empty,
                parameters));

            return new HttpResponseMessage(responseStatus)
            {
                Content = new StringContent(
                    """{"messages":[{"id":"wamid.test"}]}""",
                    Encoding.UTF8,
                    "application/json")
            };
        }
    }

    private sealed record CapturedRequest(
        string To,
        string Type,
        string TemplateName,
        string Authorization,
        IReadOnlyList<string> BodyParameters);
}
