-- Apply once to the D1 database after order-requests-upgrade.sql.
ALTER TABLE Orders ADD COLUMN WhatsAppOptIn INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS WhatsAppNotificationLogs (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    OrderId INTEGER NOT NULL,
    Recipient TEXT NOT NULL,
    NotificationType TEXT NOT NULL,
    Status TEXT NOT NULL DEFAULT 'Sending',
    AttemptCount INTEGER NOT NULL DEFAULT 1,
    ProviderMessageId TEXT,
    LastError TEXT,
    CreatedAtUtc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAtUtc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (OrderId, Recipient, NotificationType),
    FOREIGN KEY (OrderId) REFERENCES Orders (Id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS IX_WhatsAppNotificationLogs_Status
    ON WhatsAppNotificationLogs (Status, UpdatedAtUtc);
