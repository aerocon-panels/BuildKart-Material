using BuildKart.API.Data;
using BuildKart.API.DTOs;
using BuildKart.API.Models;
using Microsoft.EntityFrameworkCore;

namespace BuildKart.API.Services;

public sealed class OrderService(BuildKartDbContext dbContext, SalesTaxPolicy taxPolicy)
{
    public async Task<(Order? Order, int? ErrorStatus, string? Error)> CreateGuestOrderAsync(
        CreatePaymentCheckoutRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Items.Count > 50)
        {
            return (null, StatusCodes.Status400BadRequest, "An order cannot contain more than 50 items.");
        }

        if (request.Items.Select(item => item.ProductId).Distinct().Count() != request.Items.Count)
        {
            return (null, StatusCodes.Status400BadRequest, "Each product may appear only once in an order.");
        }

        var productIds = request.Items.Select(item => item.ProductId).ToArray();
        var products = await dbContext.Products
            .Where(item => productIds.Contains(item.Id) && item.IsActive)
            .ToDictionaryAsync(item => item.Id, cancellationToken);
        if (products.Count != productIds.Length)
        {
            return (null, StatusCodes.Status400BadRequest, "One or more products do not exist or are inactive.");
        }

        var customer = new Customer
        {
            Name = request.CustomerName.Trim(),
            Phone = request.CustomerPhone.Trim(),
            Address = request.SiteAddress?.Trim(),
            PostalCode = request.PostalCode?.Trim()
        };
        var order = new Order
        {
            Customer = customer,
            OrderNumber = $"BK-{Guid.NewGuid():N}"[..13].ToUpperInvariant(),
            Status = "Pending",
            WhatsAppOptIn = request.WhatsAppOptIn,
            TaxRate = taxPolicy.Rate,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

        foreach (var requestedItem in request.Items)
        {
            var product = products[requestedItem.ProductId];
            order.Items.Add(new OrderItem
            {
                ProductId = product.Id,
                Product = product,
                Quantity = requestedItem.Quantity,
                UnitPriceAtOrder = product.UnitPrice
            });
        }

        order.Subtotal = order.Items.Sum(item => item.Quantity * item.UnitPriceAtOrder);
        order.TaxAmount = decimal.Round(order.Subtotal * order.TaxRate, 2, MidpointRounding.AwayFromZero);
        order.Total = order.Subtotal + order.TaxAmount;

        dbContext.Orders.Add(order);
        await dbContext.SaveChangesAsync(cancellationToken);
        return (order, null, null);
    }

    public async Task<(Order? Order, int? ErrorStatus, string? Error)> CreateAsync(
        CreateOrderRequest request,
        int customerId,
        CancellationToken cancellationToken)
    {
        if (request.Quantity is < 1 or > 100000)
        {
            return (null, StatusCodes.Status400BadRequest, "Quantity must be between 1 and 100000.");
        }

        if (request.ProductId < 0)
        {
            return (null, StatusCodes.Status400BadRequest, "The selected product ID is invalid.");
        }

        var customer = await dbContext.Customers
            .SingleOrDefaultAsync(item => item.Id == customerId, cancellationToken);
        if (customer is null)
        {
            return (null, StatusCodes.Status404NotFound, "The customer account was not found.");
        }

        var productCategory = string.IsNullOrWhiteSpace(request.ProductCategory)
            ? "Bison Boards"
            : request.ProductCategory.Trim();
        var allowedCategories = new[] { "Bison Boards", "Aerocon Panels", "Roofing Sheets", "Elevation Planks" };
        if (!allowedCategories.Contains(productCategory))
        {
            return (null, StatusCodes.Status400BadRequest, "Select a supported order-request product.");
        }

        var productSku = request.ProductSku?.Trim();
        if (request.ProductId <= 0 && string.IsNullOrWhiteSpace(productSku))
        {
            return (null, StatusCodes.Status400BadRequest, "Select a product for this order request.");
        }

        var productQuery = dbContext.Products
            .Include(item => item.Category)
            .Where(item => item.IsActive && item.Category.Name == productCategory);
        var product = request.ProductId > 0
            ? await productQuery.SingleOrDefaultAsync(item => item.Id == request.ProductId, cancellationToken)
            : !string.IsNullOrWhiteSpace(productSku)
                ? await productQuery.SingleOrDefaultAsync(item => item.Sku == productSku, cancellationToken)
                : null;
        if (product is null)
        {
            return (null, StatusCodes.Status400BadRequest, "The selected product does not exist, is inactive, or is not in the selected category.");
        }

        if (!string.IsNullOrWhiteSpace(productSku) &&
            !string.Equals(product.Sku, productSku, StringComparison.OrdinalIgnoreCase))
        {
            return (null, StatusCodes.Status400BadRequest, "The selected product ID and SKU do not match.");
        }

        customer.Address = request.SiteAddress.Trim();
        var order = new Order
        {
            CustomerId = customer.Id,
            Customer = customer,
            OrderNumber = $"TMP-{Guid.NewGuid():N}"[..16],
            Status = "New Request",
            PaymentStatus = "Not Paid",
            Thickness = request.Thickness,
            Size = request.Size,
            Notes = string.IsNullOrWhiteSpace(request.ProductName) ? product.Name : request.ProductName.Trim(),
            WhatsAppOptIn = request.WhatsAppOptIn,
            Subtotal = 0,
            TaxRate = 0,
            TaxAmount = 0,
            Total = 0,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            Items =
            [
                new OrderItem
                {
                    ProductId = product.Id,
                    Product = product,
                    Quantity = request.Quantity,
                    UnitPriceAtOrder = product.UnitPrice
                }
            ]
        };

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        dbContext.Orders.Add(order);
        await dbContext.SaveChangesAsync(cancellationToken);
        order.OrderNumber = $"BK-{order.Id + 1000}";
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return (order, null, null);
    }
}
