-- Run once against an existing BuildKart database before deploying order requests.
ALTER TABLE dbo.Orders
ADD PaymentStatus nvarchar(20) NOT NULL
    CONSTRAINT DF_Orders_PaymentStatus DEFAULT (N'Not Paid');

ALTER TABLE dbo.Orders
ADD Thickness nvarchar(10) NULL,
    Size nvarchar(30) NULL;

ALTER TABLE dbo.Orders
ADD CONSTRAINT CK_Orders_PaymentStatus
    CHECK (PaymentStatus IN (N'Not Paid', N'Paid'));

ALTER TABLE dbo.Orders
DROP CONSTRAINT DF_Orders_Status;

ALTER TABLE dbo.Orders
ADD CONSTRAINT DF_Orders_Status
    DEFAULT (N'New Request') FOR Status;
