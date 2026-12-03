using BuildKart.API.Data;
using BuildKart.API.Models;
using BuildKart.API.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BuildKart.API.Controllers;

[ApiController]
[Route("api/admin")]
public sealed class AdminAuthController(
    BuildKartDbContext dbContext,
    IPasswordHasher<AdminUser> passwordHasher,
    JwtTokenService jwtTokenService) : ControllerBase
{
    public sealed record LoginRequest(string? Username, string? Password);

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request, CancellationToken cancellationToken)
    {
        var username = request.Username?.Trim();
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(request.Password))
            return Unauthorized(new ProblemDetails { Title = "Wrong username or password." });

        var user = await dbContext.AdminUsers
            .SingleOrDefaultAsync(item => item.UserName == username && item.IsActive, cancellationToken);
        if (user is null || string.IsNullOrWhiteSpace(user.PasswordHash) ||
            passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password) ==
            PasswordVerificationResult.Failed)
        {
            return Unauthorized(new ProblemDetails { Title = "Wrong username or password." });
        }

        var token = jwtTokenService.CreateToken(user.Id.ToString(), user.Role, user.UserName);
        return Ok(new
        {
            token.AccessToken,
            token.ExpiresAtUtc,
            role = user.Role,
            username = user.UserName
        });
    }
}
