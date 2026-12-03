using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace BuildKart.API.Services;

public sealed class JwtTokenService(IConfiguration configuration)
{
    public (string AccessToken, DateTimeOffset ExpiresAtUtc) CreateToken(
        string subject,
        string role,
        string name)
    {
        var issuer = configuration["Authentication:Jwt:Issuer"] ?? "BuildKart.API";
        var audience = configuration["Authentication:Jwt:Audience"] ?? "BuildKart.React";
        var signingKey = configuration["Authentication:Jwt:SigningKey"];
        if (string.IsNullOrWhiteSpace(signingKey))
        {
            throw new InvalidOperationException("Authentication:Jwt:SigningKey is not configured.");
        }

        var expiresAt = DateTimeOffset.UtcNow.AddHours(8);
        var claims = new[]
        {
            new Claim("sub", subject),
            new Claim("role", role),
            new Claim("name", name)
        };
        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)),
            SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer,
            audience,
            claims,
            notBefore: DateTime.UtcNow,
            expires: expiresAt.UtcDateTime,
            signingCredentials: credentials);
        return (new JwtSecurityTokenHandler().WriteToken(token), expiresAt);
    }
}
