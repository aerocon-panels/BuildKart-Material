namespace BuildKart.API.Services;

public static class AuthorizationPolicies
{
    public const string Staff = "Staff";
    public const string AdminOnly = "AdminOnly";
    public const string CustomerOnly = "CustomerOnly";
    public const string AdminRole = "Admin";
    public const string SalesRole = "Sales";
    public const string CustomerRole = "Customer";
}
