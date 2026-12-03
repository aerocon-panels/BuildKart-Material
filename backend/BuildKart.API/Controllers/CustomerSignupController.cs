using BuildKart.API.Data;
using BuildKart.API.Models;
using BuildKart.API.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BuildKart.API.Controllers;

[ApiController]
[Route("api/customer-signup")]
public sealed class CustomerSignupController(
    BuildKartDbContext dbContext,
    JwtTokenService jwtTokenService) : ControllerBase
{
    public sealed record SignupRequest(string? Name, string? Phone, string? Address);

    [HttpPost]
    public async Task<IActionResult> SignUp(SignupRequest request, CancellationToken cancellationToken)
    {
        var name = request.Name?.Trim() ?? "";
        var phone = new string((request.Phone ?? "").Where(char.IsDigit).ToArray());
        var address = request.Address?.Trim();

        if (name.Length < 2 || name.Length > 150 || phone.Length != 10 || address?.Length > 300)
            return BadRequest(new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Enter a valid name and 10-digit phone number."
            });

        var existing = await dbContext.Customers
            .FirstOrDefaultAsync(c => c.Phone == phone, cancellationToken);
        var customer = existing ?? new Customer
        {
            Name = name,
            Phone = phone,
            Email = null,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        customer.Name = name;
        if (!string.IsNullOrWhiteSpace(address))
            customer.Address = address;
        if (existing is null)
            dbContext.Customers.Add(customer);
        await dbContext.SaveChangesAsync(cancellationToken);

        var token = jwtTokenService.CreateToken(customer.Id.ToString(), AuthorizationPolicies.CustomerRole, customer.Name);
        return Ok(new
        {
            id = customer.Id,
            customerId = customer.Id,
            name = customer.Name,
            phone = customer.Phone,
            address = customer.Address,
            token.AccessToken,
            token.ExpiresAtUtc,
            role = AuthorizationPolicies.CustomerRole
        });
    }
}