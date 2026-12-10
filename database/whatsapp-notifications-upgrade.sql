-- Apply once to an existing SQL Server database after the order-request upgrade.
IF COL_LENGTH('dbo.Orders', 'WhatsAppOptIn') IS NULL
BEGIN
    ALTER TABLE dbo.Orders
    ADD WhatsAppOptIn bit NOT NULL
        CONSTRAINT DF_Orders_WhatsAppOptIn DEFAULT (0);
END;

IF OBJECT_ID('dbo.WhatsAppNotificationLogs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.WhatsAppNotificationLogs
    (
        Id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_WhatsAppNotificationLogs PRIMARY KEY,
        OrderId int NOT NULL,
        Recipient nvarchar(20) NOT NULL,
        NotificationType nvarchar(20) NOT NULL,
        Status nvarchar(20) NOT NULL,
        AttemptCount int NOT NULL CONSTRAINT DF_WhatsAppNotificationLogs_AttemptCount DEFAULT (1),
        ProviderMessageId nvarchar(150) NULL,
        LastError nvarchar(500) NULL,
        CreatedAtUtc datetimeoffset(0) NOT NULL CONSTRAINT DF_WhatsAppNotificationLogs_CreatedAtUtc DEFAULT (SYSUTCDATETIME()),
        UpdatedAtUtc datetimeoffset(0) NOT NULL CONSTRAINT DF_WhatsAppNotificationLogs_UpdatedAtUtc DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT UQ_WhatsAppNotificationLogs_Order_Recipient_Type
            UNIQUE (OrderId, Recipient, NotificationType),
        CONSTRAINT FK_WhatsAppNotificationLogs_Orders
            FOREIGN KEY (OrderId) REFERENCES dbo.Orders (Id) ON DELETE CASCADE
    );

    CREATE INDEX IX_WhatsAppNotificationLogs_Status
        ON dbo.WhatsAppNotificationLogs (Status, UpdatedAtUtc);
END;
