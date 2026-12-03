CREATE TABLE IF NOT EXISTS Categories (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    Name TEXT NOT NULL UNIQUE,
    Description TEXT,
    IsActive INTEGER NOT NULL DEFAULT 1,
    CreatedAtUtc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Products (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    Sku TEXT NOT NULL UNIQUE,
    Name TEXT NOT NULL,
    Description TEXT,
    Specification TEXT,
    UnitPrice REAL NOT NULL CHECK (UnitPrice > 0),
    UnitOfMeasure TEXT NOT NULL DEFAULT 'piece',
    CategoryId INTEGER NOT NULL,
    IsActive INTEGER NOT NULL DEFAULT 1,
    CreatedAtUtc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (CategoryId) REFERENCES Categories (Id)
);

CREATE INDEX IF NOT EXISTS IX_Products_CategoryId ON Products (CategoryId);

CREATE TABLE IF NOT EXISTS Customers (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    Name TEXT NOT NULL,
    Email TEXT,
    Phone TEXT NOT NULL,
    Address TEXT,
    PostalCode TEXT,
    CreatedAtUtc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    SyncedAtUtc TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS UX_Customers_Email
    ON Customers (Email) WHERE Email IS NOT NULL;

CREATE TABLE IF NOT EXISTS Orders (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    OrderNumber TEXT NOT NULL UNIQUE,
    CustomerId INTEGER NOT NULL,
    Status TEXT NOT NULL DEFAULT 'New Request',
    Subtotal REAL NOT NULL,
    TaxRate REAL NOT NULL,
    TaxAmount REAL NOT NULL,
    Total REAL NOT NULL,
    Notes TEXT,
    CreatedAtUtc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    SyncedAtUtc TEXT,
    FOREIGN KEY (CustomerId) REFERENCES Customers (Id)
);

CREATE INDEX IF NOT EXISTS IX_Orders_CustomerId ON Orders (CustomerId);
CREATE INDEX IF NOT EXISTS IX_Orders_CreatedAtUtc ON Orders (CreatedAtUtc);

CREATE TABLE IF NOT EXISTS OrderItems (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    OrderId INTEGER NOT NULL,
    ProductId INTEGER NOT NULL,
    Quantity REAL NOT NULL CHECK (Quantity > 0 AND Quantity <= 100000),
    UnitPriceAtOrder REAL NOT NULL CHECK (UnitPriceAtOrder > 0),
    LineTotal REAL GENERATED ALWAYS AS (Quantity * UnitPriceAtOrder) STORED,
    FOREIGN KEY (OrderId) REFERENCES Orders (Id),
    FOREIGN KEY (ProductId) REFERENCES Products (Id)
);

CREATE INDEX IF NOT EXISTS IX_OrderItems_OrderId ON OrderItems (OrderId);
CREATE INDEX IF NOT EXISTS IX_OrderItems_ProductId ON OrderItems (ProductId);

CREATE TABLE IF NOT EXISTS Quotations (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    QuoteNumber TEXT NOT NULL UNIQUE,
    CustomerId INTEGER NOT NULL,
    Status TEXT NOT NULL DEFAULT 'Draft',
    Subtotal REAL NOT NULL,
    TaxRate REAL NOT NULL,
    TaxAmount REAL NOT NULL,
    Total REAL NOT NULL,
    ValidUntilUtc TEXT,
    CreatedAtUtc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    SyncedAtUtc TEXT,
    FOREIGN KEY (CustomerId) REFERENCES Customers (Id)
);

CREATE INDEX IF NOT EXISTS IX_Quotations_CustomerId ON Quotations (CustomerId);

CREATE TABLE IF NOT EXISTS Payments (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    OrderId INTEGER NOT NULL,
    Amount REAL NOT NULL CHECK (Amount > 0),
    Method TEXT NOT NULL,
    PaymentType TEXT NOT NULL,
    Status TEXT NOT NULL DEFAULT 'Pending',
    TransactionReference TEXT,
    GatewayTransactionId TEXT,
    PaidAtUtc TEXT,
    CreatedAtUtc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAtUtc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (OrderId) REFERENCES Orders (Id)
);

CREATE UNIQUE INDEX IF NOT EXISTS UX_Payments_TransactionReference
    ON Payments (TransactionReference) WHERE TransactionReference IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS UX_Payments_GatewayTransactionId
    ON Payments (GatewayTransactionId) WHERE GatewayTransactionId IS NOT NULL;
CREATE INDEX IF NOT EXISTS IX_Payments_OrderId ON Payments (OrderId);

CREATE TABLE IF NOT EXISTS AdminUsers (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    UserName TEXT NOT NULL UNIQUE,
    Email TEXT NOT NULL UNIQUE,
    PasswordHash TEXT NOT NULL,
    Role TEXT NOT NULL,
    IsActive INTEGER NOT NULL DEFAULT 1,
    CreatedAtUtc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ProductImages (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    Image TEXT,
    Thickness TEXT,
    SizeLabel TEXT,
    ImageUrl TEXT,
    SortOrder INTEGER NOT NULL DEFAULT 0,
    IsActive INTEGER NOT NULL DEFAULT 1
);
