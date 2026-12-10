using BuildKart.API.Data;
using BuildKart.API.DTOs;
using BuildKart.API.Models;
using BuildKart.API.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Xunit;

namespace BuildKart.API.Tests;

public sealed class OrderServiceTests
{
    [Fact]
    public async Task CreateAsync_WithValidRequest_SavesZeroTotalUnpaidOrderAndPreservesCatalogPrice()
    {
        await using var data = await CreateDataAsync();

        var result = await data.Service.CreateAsync(
            CreateRequest(data),
            data.Customer.Id,
            CancellationToken.None);

        Assert.Null(result.Error);
        Assert.NotNull(result.Order);
        Assert.Equal(data.Customer.Id, result.Order.CustomerId);
        Assert.Equal("BK-1001", result.Order.OrderNumber);
        Assert.Equal("New Request", result.Order.Status);
        Assert.Equal("Not Paid", result.Order.PaymentStatus);
        Assert.Equal(0m, result.Order.Subtotal);
        Assert.Equal(0m, result.Order.TaxRate);
        Assert.Equal(0m, result.Order.TaxAmount);
        Assert.Equal(0m, result.Order.Total);
        Assert.Empty(result.Order.Payments);

        var item = Assert.Single(result.Order.Items);
        Assert.Equal(data.Product.Id, item.ProductId);
        Assert.Equal(4m, item.Quantity);
        Assert.Equal(data.Product.UnitPrice, item.UnitPriceAtOrder);

        var persistedOrder = await data.DbContext.Orders
            .Include(order => order.Items)
            .SingleAsync(order => order.Id == result.Order.Id);
        Assert.Equal(0m, persistedOrder.Total);
        Assert.Equal("Not Paid", persistedOrder.PaymentStatus);
        Assert.Equal("New Request", persistedOrder.Status);
    }

    [Fact]
    public async Task CreateAsync_WithUnknownProductId_ReturnsBadRequestWithoutSaving()
    {
        await using var data = await CreateDataAsync();
        var request = CreateRequest(data, productId: 999);

        var result = await data.Service.CreateAsync(request, data.Customer.Id, CancellationToken.None);

        Assert.Null(result.Order);
        Assert.Equal(StatusCodes.Status400BadRequest, result.ErrorStatus);
        Assert.False(string.IsNullOrWhiteSpace(result.Error));
        Assert.Empty(await data.DbContext.Orders.ToListAsync());
    }

    [Fact]
    public async Task CreateAsync_WithSkuOnly_UsesTheExactSelectedProduct()
    {
        await using var data = await CreateDataAsync();
        var request = CreateRequest(data, productId: 0);

        var result = await data.Service.CreateAsync(request, data.Customer.Id, CancellationToken.None);

        Assert.NotNull(result.Order);
        Assert.Equal(data.Product.Id, Assert.Single(result.Order.Items).ProductId);
    }

    [Fact]
    public async Task CreateAsync_WithoutProductIdOrSku_ReturnsBadRequestWithoutSaving()
    {
        await using var data = await CreateDataAsync();
        var request = new CreateOrderRequest
        {
            ProductCategory = data.Category.Name,
            ProductName = data.Product.Name,
            Thickness = "12mm",
            Size = "8 x 4 feet",
            Quantity = 4,
            SiteAddress = "Central Hyderabad"
        };

        var result = await data.Service.CreateAsync(request, data.Customer.Id, CancellationToken.None);

        Assert.Null(result.Order);
        Assert.Equal(StatusCodes.Status400BadRequest, result.ErrorStatus);
        Assert.Contains("Select a product", result.Error);
        Assert.Empty(await data.DbContext.Orders.ToListAsync());
    }

    [Fact]
    public async Task CreateAsync_WithMismatchedProductSku_ReturnsBadRequestWithoutSaving()
    {
        await using var data = await CreateDataAsync();
        var request = CreateRequest(data);
        request = new CreateOrderRequest
        {
            ProductId = request.ProductId,
            ProductSku = "OTHER-SKU",
            ProductCategory = request.ProductCategory,
            ProductName = request.ProductName,
            Thickness = request.Thickness,
            Size = request.Size,
            Quantity = request.Quantity,
            SiteAddress = request.SiteAddress
        };

        var result = await data.Service.CreateAsync(request, data.Customer.Id, CancellationToken.None);

        Assert.Null(result.Order);
        Assert.Equal(StatusCodes.Status400BadRequest, result.ErrorStatus);
        Assert.Contains("do not match", result.Error);
        Assert.Empty(await data.DbContext.Orders.ToListAsync());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(100001)]
    public async Task CreateAsync_WithInvalidQuantity_ReturnsBadRequestWithoutSaving(int quantity)
    {
        await using var data = await CreateDataAsync();
        var request = CreateRequest(data, quantity);

        var result = await data.Service.CreateAsync(request, data.Customer.Id, CancellationToken.None);

        Assert.Null(result.Order);
        Assert.Equal(StatusCodes.Status400BadRequest, result.ErrorStatus);
        Assert.Contains("Quantity", result.Error);
        Assert.Empty(await data.DbContext.Orders.ToListAsync());
    }

    [Fact]
    public async Task CreateAsync_AssociatesOrderWithCustomerIdProvidedByCaller()
    {
        await using var data = await CreateDataAsync();

        var result = await data.Service.CreateAsync(
            CreateRequest(data),
            data.OtherCustomer.Id,
            CancellationToken.None);

        Assert.NotNull(result.Order);
        Assert.Equal(data.OtherCustomer.Id, result.Order.CustomerId);
        Assert.Equal(data.OtherCustomer.Name, result.Order.Customer.Name);
        Assert.NotEqual(data.Customer.Id, result.Order.CustomerId);
    }

    [Fact]
    public async Task CreateAsync_PersistsExplicitWhatsAppOptIn()
    {
        await using var data = await CreateDataAsync();
        var request = new CreateOrderRequest
        {
            ProductId = data.Product.Id,
            ProductSku = data.Product.Sku,
            ProductName = data.Product.Name,
            ProductCategory = data.Category.Name,
            Thickness = "12mm",
            Size = "8 x 4 feet",
            Quantity = 4,
            SiteAddress = "Central Hyderabad",
            WhatsAppOptIn = true
        };

        var result = await data.Service.CreateAsync(request, data.Customer.Id, CancellationToken.None);

        Assert.NotNull(result.Order);
        Assert.True(result.Order.WhatsAppOptIn);
        Assert.True((await data.DbContext.Orders.SingleAsync()).WhatsAppOptIn);
    }

    private static CreateOrderRequest CreateRequest(
        TestData data,
        int quantity = 4,
        int? productId = null) => new()
    {
        ProductId = productId ?? data.Product.Id,
        ProductSku = data.Product.Sku,
        ProductName = data.Product.Name,
        ProductCategory = data.Category.Name,
        Thickness = "12mm",
        Size = "8 x 4 feet",
        Quantity = quantity,
        SiteAddress = "Central Hyderabad"
    };

    private static async Task<TestData> CreateDataAsync()
    {
        var options = new DbContextOptionsBuilder<BuildKartDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString("N"))
            .ConfigureWarnings(warnings => warnings.Ignore(InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        var dbContext = new BuildKartDbContext(options);
        var category = new Category { Id = 7, Name = "Bison Boards" };
        var product = new Product
        {
            Id = 123,
            Sku = "BISON-BOARD-12MM",
            Name = "Cement Board 12mm",
            UnitPrice = 950m,
            CategoryId = category.Id,
            Category = category
        };
        var customer = new Customer { Id = 20, Name = "Ravi Kumar", Phone = "9876543210" };
        var otherCustomer = new Customer { Id = 21, Name = "Other Customer", Phone = "9876543211" };

        dbContext.AddRange(category, product, customer, otherCustomer);
        await dbContext.SaveChangesAsync();

        return new TestData(
            dbContext,
            new OrderService(dbContext, new SalesTaxPolicy(0.18m)),
            category,
            product,
            customer,
            otherCustomer);
    }

    private sealed record TestData(
        BuildKartDbContext DbContext,
        OrderService Service,
        Category Category,
        Product Product,
        Customer Customer,
        Customer OtherCustomer) : IAsyncDisposable
    {
        public ValueTask DisposeAsync() => DbContext.DisposeAsync();
    }
}
