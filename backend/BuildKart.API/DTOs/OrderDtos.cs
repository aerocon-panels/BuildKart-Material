using System.ComponentModel.DataAnnotations;

namespace BuildKart.API.DTOs;

public sealed record OrderItemDto(
    int ProductId,
    string ProductName,
    decimal Quantity,
    decimal UnitPrice,
    decimal LineTotal);

public sealed record OrderDto(
    int Id,
    string OrderNumber,
    int CustomerId,
    string CustomerName,
    string CustomerMobile,
    string? CustomerLocation,
    string Status,
    string PaymentStatus,
    string? Thickness,
    string? Size,
    decimal Subtotal,
    decimal TaxRate,
    decimal TaxAmount,
    decimal Total,
    string? Notes,
    DateTimeOffset CreatedAtUtc,
    IReadOnlyList<OrderItemDto> Items);

public sealed record PagedResultDto<T>(
    IReadOnlyList<T> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages);

public sealed class CreateOrderRequest
{
    [Range(0, int.MaxValue)]
    public int ProductId { get; init; }

    [StringLength(50)]
    public string? ProductSku { get; init; }

    [StringLength(200)]
    public string? ProductName { get; init; }

    [StringLength(50)]
    public string? ProductCategory { get; init; }

    [Required, RegularExpression("^\\d+(\\.\\d+)?mm$", MatchTimeoutInMilliseconds = 1000)]
    public string Thickness { get; init; } = string.Empty;

    [Required, StringLength(120, MinimumLength = 2)]
    public string Size { get; init; } = string.Empty;

    [Range(1, 100000)]
    public int Quantity { get; init; }

    [Required, StringLength(300, MinimumLength = 2)]
    public string SiteAddress { get; init; } = string.Empty;

    public bool WhatsAppOptIn { get; init; }
}

public sealed class CreateOrderItemRequest
{
    [Range(1, int.MaxValue)]
    public int ProductId { get; init; }

    [Range(typeof(decimal), "0.001", "100000")]
    public decimal Quantity { get; init; }
}

public sealed class UpdateOrderStatusRequest
{
    [RegularExpression("^(New Request|Contacted|Confirmed|Completed|Cancelled)$")]
    public string? Status { get; init; }
}
