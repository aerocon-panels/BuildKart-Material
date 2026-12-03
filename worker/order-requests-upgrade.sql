-- Apply once to the D1 database used by the Worker.
ALTER TABLE Orders ADD COLUMN PaymentStatus TEXT NOT NULL DEFAULT 'Not Paid';
ALTER TABLE Orders ADD COLUMN Thickness TEXT;
ALTER TABLE Orders ADD COLUMN Size TEXT;
