using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using BuildKart.API.Models;

namespace BuildKart.API.Services;

public sealed class WhatsAppNotificationService(
    HttpClient httpClient,
    IConfiguration configuration,
    ILogger<WhatsAppNotificationService> logger)
{
    public async Task SendOrderRequestAsync(Order order, CancellationToken cancellationToken)
    {
        var token = configuration["WHATSAPP_TOKEN"];
        var phoneNumberId = configuration["WHATSAPP_PHONE_NUMBER_ID"];
        var adminNumber = configuration["ADMIN_WHATSAPP_NUMBER"];
        var digitsOnlyNumber = new string((adminNumber ?? "").Where(char.IsDigit).ToArray());
        if (string.IsNullOrWhiteSpace(token) ||
            string.IsNullOrWhiteSpace(phoneNumberId) ||
            string.IsNullOrWhiteSpace(digitsOnlyNumber))
        {
            logger.LogWarning("WhatsApp notification skipped for {OrderNumber}: WhatsApp environment settings are incomplete.",
                order.OrderNumber);
            return;
        }

        var version = configuration["WHATSAPP_API_VERSION"] ?? "v22.0";
        if (string.IsNullOrWhiteSpace(version))
            version = "v22.0";
        if (!version.StartsWith("v", StringComparison.OrdinalIgnoreCase))
            version = $"v{version}";
        var item = order.Items.Single();
        var message = string.Join('\n',
            "🛒 New Order Request – BuildKart",
            "Hello Admin,",
            "You have received a new order request!",
            $"Order ID: {order.OrderNumber}",
            "Customer Details",
            $"• Name: {order.Customer.Name}",
            $"• Mobile: {order.Customer.Phone}",
            $"• Location: {order.Customer.Address}",
            "Product Details",
            $"• Product: {order.Notes ?? item.Product.Name}",
            $"• Thickness: {order.Thickness}",
            $"• Size: {order.Size?.Replace(" x ", " × ", StringComparison.Ordinal)}",
            $"• Requested Quantity: {item.Quantity:0} Pieces",
            $"Payment Status: {order.PaymentStatus}",
            $"Order Status: {order.Status}",
            "Please check the order in your BuildKart Admin Dashboard.",
            "Thank you!",
            "– BuildKart Store");

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"https://graph.facebook.com/{version}/{Uri.EscapeDataString(phoneNumberId)}/messages");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Content = JsonContent.Create(new WhatsAppMessageRequest(
            "whatsapp",
            digitsOnlyNumber,
            "text",
            new WhatsAppText(message)));

        try
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(TimeSpan.FromSeconds(10));
            using var response = await httpClient.SendAsync(request, timeout.Token);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogError(
                    "WhatsApp notification failed for {OrderNumber} with HTTP status {StatusCode}.",
                    order.OrderNumber,
                    (int)response.StatusCode);
            }
        }
        catch (HttpRequestException exception)
        {
            logger.LogError(exception, "WhatsApp notification failed for {OrderNumber}.", order.OrderNumber);
        }
        catch (OperationCanceledException exception)
        {
            logger.LogError(exception, "WhatsApp notification was cancelled or timed out for {OrderNumber}.",
                order.OrderNumber);
        }
    }

    private sealed record WhatsAppMessageRequest(
        [property: JsonPropertyName("messaging_product")] string MessagingProduct,
        [property: JsonPropertyName("to")] string To,
        [property: JsonPropertyName("type")] string Type,
        [property: JsonPropertyName("text")] WhatsAppText Text);

    private sealed record WhatsAppText(
        [property: JsonPropertyName("body")] string Body);
}
