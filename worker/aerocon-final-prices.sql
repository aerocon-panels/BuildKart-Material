UPDATE Products
SET UnitPrice = CASE Sku
    WHEN 'AEROCON-SANDWICH-50' THEN 1700
    WHEN 'AEROCON-SANDWICH-50-8FT' THEN 1360
    WHEN 'AEROCON-SANDWICH-50-9FT' THEN 1530
    WHEN 'AEROCON-SANDWICH-50-10FT' THEN 1700
    WHEN 'AEROCON-SANDWICH-75-8FT' THEN 1680
    WHEN 'AEROCON-SANDWICH-75-9FT' THEN 1890
    WHEN 'AEROCON-SANDWICH-75-10FT' THEN 2100
END
WHERE Sku IN (
    'AEROCON-SANDWICH-50',
    'AEROCON-SANDWICH-50-8FT',
    'AEROCON-SANDWICH-50-9FT',
    'AEROCON-SANDWICH-50-10FT',
    'AEROCON-SANDWICH-75-8FT',
    'AEROCON-SANDWICH-75-9FT',
    'AEROCON-SANDWICH-75-10FT'
);

INSERT INTO Products (Sku, Name, Description, Specification, UnitPrice, UnitOfMeasure, CategoryId, IsActive)
SELECT
    'AEROCON-SANDWICH-50-9FT',
    'Aerocon Sandwich Partition Panel – 9ft',
    'Use the 9ft 50mm panel for taller partition runs with fewer joints along the wall.',
    '50mm - 9ft x 2ft',
    1530,
    'piece',
    category.Id,
    1
FROM Categories AS category
WHERE category.Name = 'Aerocon Panels'
AND NOT EXISTS (
    SELECT 1 FROM Products WHERE Sku = 'AEROCON-SANDWICH-50-9FT'
);

INSERT INTO Products (Sku, Name, Description, Specification, UnitPrice, UnitOfMeasure, CategoryId, IsActive)
SELECT
    'AEROCON-SANDWICH-50-10FT',
    'Aerocon Sandwich Partition Panel – 10ft',
    'The 10ft 50mm panel suits longer, uninterrupted partition sections.',
    '50mm - 10ft x 2ft',
    1700,
    'piece',
    category.Id,
    1
FROM Categories AS category
WHERE category.Name = 'Aerocon Panels'
AND NOT EXISTS (
    SELECT 1 FROM Products WHERE Sku = 'AEROCON-SANDWICH-50-10FT'
);
