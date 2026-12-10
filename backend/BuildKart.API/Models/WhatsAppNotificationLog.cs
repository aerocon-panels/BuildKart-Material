using System.ComponentModel.DataAnnotations;

namespace BuildKart.API.Models;

public sealed class WhatsAppNotificationLog
{
    public int Id { get; set; }

    [Range(1, int.MaxValue)]
    public int OrderId { get; set; }

    [Required, StringLength(20)]
    public string Recipient { get; set; } = string.Empty;

    [Required, StringLength(20)]
    public string NotificationType { get; set; } = string.Empty;

    [Required, StringLength(20)]
    public string Status { get; set; } = "Sending";

    public int AttemptCount { get; set; } = 1;

    [StringLength(150)]
    public string? ProviderMessageId { get; set; }

    [StringLength(500)]
    public string? LastError { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
}
