using BuildKart.API.Data;
using BuildKart.API.DTOs;
using BuildKart.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BuildKart.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class OrdersController(
    BuildKartDbContext dbContext,
    OrderService orderService,
    WhatsAppNotificationService whatsapp) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = AuthorizationPolicies.AdminOnly)]
    public async Task<ActionResult<IReadOnlyList<OrderDto>>> GetAll(CancellationToken cancellationToken)
    {
        var orders = await LoadOrders()
            .Where(order => order.Thickness != null)
            .OrderByDescending(order => order.CreatedAtUtc)
            .Take(500)
            .ToListAsync(cancellationToken);
        return Ok(orders.Select(ToDto).ToList());
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.AdminOnly)]
    public async Task<ActionResult<OrderDto>> GetById(int id, CancellationToken cancellationToken)
    {
        var order = await LoadOrders()
            .SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
        return order is null ? NotFound() : Ok(ToDto(order));
    }

    [HttpGet("mine")]
    [Authorize(Policy = AuthorizationPolicies.CustomerOnly)]
    public async Task<ActionResult<IReadOnlyList<OrderDto>>> GetMine(CancellationToken cancellationToken)
    {
        if (!int.TryParse(User.FindFirstValue("sub"), out var customerId))
        {
            return Unauthorized();
        }

        var orders = await LoadOrders()
            .Where(order => order.CustomerId == customerId && order.Thickness != null)
            .OrderByDescending(order => order.CreatedAtUtc)
            .ToListAsync(cancellationToken);
        return Ok(orders.Select(ToDto).ToList());
    }

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CustomerOnly)]
    public async Task<ActionResult<OrderDto>> Create(
        CreateOrderRequest request,
        CancellationToken cancellationToken)
    {
        if (!int.TryParse(User.FindFirstValue("sub"), out var customerId))
        {
            return Unauthorized();
        }

        var result = await orderService.CreateAsync(request, customerId, cancellationToken);
        if (result.Order is null)
        {
            return Problem(
                statusCode: result.ErrorStatus,
                title: "Order could not be created.",
                detail: result.Error);
        }

        var order = await LoadOrders()
            .SingleAsync(item => item.Id == result.Order.Id, cancellationToken);
        await whatsapp.SendOrderRequestAsync(order, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = order.Id }, ToDto(order));
    }

    [HttpPut("{id:int}/status")]
    [Authorize(Policy = AuthorizationPolicies.AdminOnly)]
    public async Task<ActionResult<OrderDto>> UpdateStatus(
        int id,
        UpdateOrderStatusRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Status is null && request.PaymentStatus is null)
        {
            return BadRequest(new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Provide an order status or payment status."
            });
        }

        var order = await dbContext.Orders.SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (order is null)
        {
            return NotFound();
        }

        if (request.Status is not null) order.Status = request.Status;
        if (request.PaymentStatus is not null) order.PaymentStatus = request.PaymentStatus;
        await dbContext.SaveChangesAsync(cancellationToken);

        var updated = await LoadOrders().SingleAsync(item => item.Id == id, cancellationToken);
        return Ok(ToDto(updated));
    }

    private IQueryable<Models.Order> LoadOrders() => dbContext.Orders
        .AsNoTracking()
        .Include(order => order.Customer)
        .Include(order => order.Items)
            .ThenInclude(item => item.Product);

    private static OrderDto ToDto(Models.Order order) => new(
        order.Id,
        order.OrderNumber,
        order.CustomerId,
        order.Customer.Name,
        order.Customer.Phone,
        order.Customer.Address,
        order.Status,
        order.PaymentStatus,
        order.Thickness,
        order.Size,
        order.Subtotal,
        order.TaxRate,
        order.TaxAmount,
        order.Total,
        order.Notes,
        order.CreatedAtUtc,
        order.Items
            .OrderBy(item => item.Id)
            .Select(item => new OrderItemDto(
                item.ProductId,
                order.Thickness is null ? item.Product.Name : order.Notes ?? item.Product.Name,
                item.Quantity,
                item.UnitPriceAtOrder,
                item.LineTotal))
            .ToList());
}
