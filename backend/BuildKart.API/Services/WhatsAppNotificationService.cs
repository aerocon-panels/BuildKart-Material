using System.Globalization;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using BuildKart.API.Data;
using BuildKart.API.Models;
using Microsoft.EntityFrameworkCore;

namespace BuildKart.API.Services;

public sealed class WhatsAppNotificationService(
    HttpClient httpClient,
    BuildKartDbContext dbContext,
    IConfiguration configuration,
    ILogger<WhatsAppNotificationService> logger)
{
    private const string AdminNotification = "Admin";
    private const string CustomerNotification = "Customer";

    public async Task SendOrderCreatedNotificationsAsync(Order order, CancellationToken cancellationToken)
    {
        try
        {
            var token = configuration["WHATSAPP_TOKEN"];
            var phoneNumberId = configuration["WHATSAPP_PHONE_NUMBER_ID"];
            if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(phoneNumberId))
            {
                logger.LogWarning(
                    "WhatsApp notifications skipped for order {OrderNumber}: Cloud API credentials are incomplete.",
                    order.OrderNumber);
                return;
            }

            var apiVersion = configuration["WHATSAPP_API_VERSION"] ?? "v22.0";
            if (!Regex.IsMatch(apiVersion, "^v\\d+\\.\\d+$", RegexOptions.CultureInvariant))
            {
                logger.LogError("WhatsApp notifications skipped for order {OrderNumber}: API version is invalid.",
                    order.OrderNumber);
                return;
            }

            foreach (var recipient in GetAdminRecipients())
            {
                await SendTemplateAsync(order, recipient, AdminNotification,
                    configuration["WHATSAPP_ADMIN_TEMPLATE_NAME"], apiVersion, token, phoneNumberId,
                    GetAdminTemplateParameters(order), cancellationToken);
            }

            if (!order.WhatsAppOptIn)
            {
                return;
            }

            var customerRecipient = NormalizeCustomerNumber(
                order.Customer.Phone,
                configuration["WHATSAPP_DEFAULT_COUNTRY_CODE"]);
            if (customerRecipient is null)
            {
                logger.LogWarning(
                    "WhatsApp customer confirmation skipped for order {OrderNumber}: customer number is not in international format.",
                    order.OrderNumber);
                return;
            }

            await SendTemplateAsync(order, customerRecipient, CustomerNotification,
                configuration["WHATSAPP_CUSTOMER_TEMPLATE_NAME"], apiVersion, token, phoneNumberId,
                GetCustomerTemplateParameters(order), cancellationToken);
        }
        catch (Exception exception)
        {
            logger.LogError(exception,
                "WhatsApp notification processing failed for saved order {OrderNumber}.",
                order.OrderNumber);
        }
    }

    private async Task SendTemplateAsync(
        Order order,
        string recipient,
        string notificationType,
        string? templateName,
        string apiVersion,
        string token,
        string phoneNumberId,
        IReadOnlyList<string> parameters,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(templateName))
        {
            logger.LogWarning(
                "WhatsApp {NotificationType} notification skipped for order {OrderNumber}: template name is not configured.",
                notificationType,
                order.OrderNumber);
            return;
        }

        WhatsAppNotificationLog? notification;
        try
        {
            notification = await ClaimNotificationAsync(
                order.Id, recipient, notificationType, cancellationToken);
            if (notification is null)
            {
                logger.LogInformation(
                    "Duplicate WhatsApp {NotificationType} notification skipped for order {OrderNumber}.",
                    notificationType,
                    order.OrderNumber);
                return;
            }
        }
        catch (DbUpdateException exception)
        {
            logger.LogError(exception,
                "WhatsApp {NotificationType} notification could not be claimed for order {OrderNumber}.",
                notificationType,
                order.OrderNumber);
            return;
        }

        try
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(TimeSpan.FromSeconds(10));

            using var request = new HttpRequestMessage(
                HttpMethod.Post,
                $"https://graph.facebook.com/{apiVersion}/{Uri.EscapeDataString(phoneNumberId)}/messages");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            request.Content = JsonContent.Create(new WhatsAppMessageRequest(
                "whatsapp",
                recipient,
                "template",
                new WhatsAppTemplate(
                    templateName,
                    new WhatsAppLanguage(configuration["WHATSAPP_TEMPLATE_LANGUAGE"] ?? "en_US"),
                    [
                        new WhatsAppTemplateComponent(
                            "body",
                            parameters.Select(value => new WhatsAppTemplateParameter("text", value)).ToArray())
                    ])));

            using var response = await httpClient.SendAsync(request, timeout.Token);
            if (!response.IsSuccessStatusCode)
            {
                await MarkNotificationFailedAsync(notification, $"HTTP {(int)response.StatusCode}");
                logger.LogError(
                    "WhatsApp {NotificationType} notification failed for order {OrderNumber} with HTTP status {StatusCode}.",
                    notificationType,
                    order.OrderNumber,
                    (int)response.StatusCode);
                return;
            }

            var responseBody = await response.Content.ReadAsStringAsync(timeout.Token);
            notification.ProviderMessageId = ReadMessageId(responseBody);
            notification.Status = "Accepted";
            notification.LastError = null;
            notification.UpdatedAtUtc = DateTimeOffset.UtcNow;
            await dbContext.SaveChangesAsync(CancellationToken.None);
            logger.LogInformation(
                "WhatsApp {NotificationType} notification accepted for order {OrderNumber}.",
                notificationType,
                order.OrderNumber);
        }
        catch (HttpRequestException exception)
        {
            await MarkNotificationFailedAsync(notification, "HTTP request failed");
            logger.LogError(exception,
                "WhatsApp {NotificationType} notification failed for order {OrderNumber}.",
                notificationType,
                order.OrderNumber);
        }
        catch (OperationCanceledException exception)
        {
            await MarkNotificationFailedAsync(notification, "Request timed out or was cancelled");
            logger.LogError(exception,
                "WhatsApp {NotificationType} notification timed out for order {OrderNumber}.",
                notificationType,
                order.OrderNumber);
        }
        catch (DbUpdateException exception)
        {
            logger.LogError(exception,
                "WhatsApp notification state could not be saved for order {OrderNumber}.",
                order.OrderNumber);
        }
    }

    private async Task<WhatsAppNotificationLog?> ClaimNotificationAsync(
        int orderId,
        string recipient,
        string notificationType,
        CancellationToken cancellationToken)
    {
        var exists = await dbContext.WhatsAppNotificationLogs.AnyAsync(
            item => item.OrderId == orderId &&
                    item.Recipient == recipient &&
                    item.NotificationType == notificationType,
            cancellationToken);
        if (exists)
        {
            return null;
        }

        var notification = new WhatsAppNotificationLog
        {
            OrderId = orderId,
            Recipient = recipient,
            NotificationType = notificationType,
            Status = "Sending",
            AttemptCount = 1,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        dbContext.WhatsAppNotificationLogs.Add(notification);

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return notification;
        }
        catch (DbUpdateException)
        {
            dbContext.Entry(notification).State = EntityState.Detached;
            if (await dbContext.WhatsAppNotificationLogs.AnyAsync(
                    item => item.OrderId == orderId &&
                            item.Recipient == recipient &&
                            item.NotificationType == notificationType,
                    cancellationToken))
            {
                return null;
            }

            throw;
        }
    }

    private async Task MarkNotificationFailedAsync(WhatsAppNotificationLog notification, string error)
    {
        notification.Status = "Failed";
        notification.LastError = error;
        notification.UpdatedAtUtc = DateTimeOffset.UtcNow;
        try
        {
            await dbContext.SaveChangesAsync(CancellationToken.None);
        }
        catch (DbUpdateException exception)
        {
            logger.LogError(exception,
                "WhatsApp failure state could not be saved for order {OrderId}.",
                notification.OrderId);
        }
    }

    private IReadOnlyList<string> GetAdminRecipients()
    {
        var configuredRecipients = configuration["WHATSAPP_ADMIN_NUMBERS"];
        if (string.IsNullOrWhiteSpace(configuredRecipients))
        {
            configuredRecipients = configuration["ADMIN_WHATSAPP_NUMBER"];
        }

        var recipients = (configuredRecipients ?? string.Empty)
            .Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(NormalizeNumber)
            .Where(number => number is not null)
            .Select(number => number!)
            .Distinct(StringComparer.Ordinal)
            .ToArray();
        if (recipients.Length == 0)
        {
            logger.LogWarning("WhatsApp admin notifications are disabled: no valid admin recipients are configured.");
        }

        return recipients;
    }

    private static string? NormalizeNumber(string value)
    {
        var digits = new string(value.Where(char.IsDigit).ToArray());
        return digits.Length is >= 7 and <= 15 ? digits : null;
    }

    private static string? NormalizeCustomerNumber(string value, string? defaultCountryCode)
    {
        var digits = new string(value.Where(char.IsDigit).ToArray());
        if (digits.Length == 10)
        {
            if (string.IsNullOrWhiteSpace(defaultCountryCode))
            {
                return null;
            }

            var countryCode = new string(defaultCountryCode.Where(char.IsDigit).ToArray());
            if (countryCode.Length is < 1 or > 3)
            {
                return null;
            }

            digits = countryCode + digits;
        }

        return digits.Length is >= 7 and <= 15 ? digits : null;
    }

    private static IReadOnlyList<string> GetAdminTemplateParameters(Order order) =>
    [
        order.OrderNumber,
        order.Customer.Name,
        order.Customer.Phone,
        FormatProducts(order),
        $"INR {order.Total.ToString("0.00", CultureInfo.InvariantCulture)}",
        order.Customer.Address ?? string.Empty,
        order.CreatedAtUtc.ToString("yyyy-MM-dd HH:mm 'UTC'", CultureInfo.InvariantCulture)
    ];

    private static IReadOnlyList<string> GetCustomerTemplateParameters(Order order) =>
    [
        order.Customer.Name,
        order.OrderNumber,
        FormatProducts(order),
        $"INR {order.Total.ToString("0.00", CultureInfo.InvariantCulture)}",
        order.Customer.Address ?? string.Empty,
        order.CreatedAtUtc.ToString("yyyy-MM-dd HH:mm 'UTC'", CultureInfo.InvariantCulture)
    ];

    private static string FormatProducts(Order order)
    {
        var summary = string.Join("; ", order.Items.Select(item =>
            $"{item.Product.Name} × {item.Quantity.ToString("0.###", CultureInfo.InvariantCulture)}"));
        var dimensions = string.Join(", ",
            new[] { order.Thickness, order.Size }.Where(value => !string.IsNullOrWhiteSpace(value)));
        var result = dimensions.Length == 0 ? summary : $"{summary} ({dimensions})";
        return result.Length <= 900 ? result : $"{result[..897]}...";
    }

    private static string? ReadMessageId(string responseBody)
    {
        try
        {
            using var response = JsonDocument.Parse(responseBody);
            return response.RootElement.TryGetProperty("messages", out var messages) &&
                   messages.ValueKind == JsonValueKind.Array &&
                   messages.GetArrayLength() > 0 &&
                   messages[0].TryGetProperty("id", out var id)
                ? id.GetString()
                : null;
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private sealed record WhatsAppMessageRequest(
        [property: JsonPropertyName("messaging_product")] string MessagingProduct,
        [property: JsonPropertyName("to")] string To,
        [property: JsonPropertyName("type")] string Type,
        [property: JsonPropertyName("template")] WhatsAppTemplate Template);

    private sealed record WhatsAppTemplate(
        [property: JsonPropertyName("name")] string Name,
        [property: JsonPropertyName("language")] WhatsAppLanguage Language,
        [property: JsonPropertyName("components")] IReadOnlyList<WhatsAppTemplateComponent> Components);

    private sealed record WhatsAppLanguage(
        [property: JsonPropertyName("code")] string Code);

    private sealed record WhatsAppTemplateComponent(
        [property: JsonPropertyName("type")] string Type,
        [property: JsonPropertyName("parameters")] IReadOnlyList<WhatsAppTemplateParameter> Parameters);

    private sealed record WhatsAppTemplateParameter(
        [property: JsonPropertyName("type")] string Type,
        [property: JsonPropertyName("text")] string Text);
}
