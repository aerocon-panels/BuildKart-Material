import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AEROCON_50_VARIANTS,
  AEROCON_75_VARIANTS,
  AEROCON_CATEGORY_PATH,
  getAerocon50Variants,
  getAerocon75Variants,
  getAeroconRoute,
  getAeroconVariants,
  isAeroconSizeVariant,
} from './aeroconProducts.js';

test('exposes exactly the two requested Aerocon variants', () => {
  const variants = getAeroconVariants([{
    id: 'existing-75mm-panel',
    name: 'Aerocon Sandwich Partition Panels',
    category: 'Aerocon Panels',
    spec: '75mm Thickness • 8ft x 2ft',
    rate: 1360,
    coverage: 16,
  }]);

  assert.equal(variants.length, 2);
  assert.deepEqual(variants.map(({ name }) => name), [
    'Aerocon Sandwich Partition Panel – 75mm',
    'Aerocon Sandwich Partition Panel – 50mm',
  ]);
  assert.equal(variants[0].priceAvailable, true);
  assert.equal(variants[0].rate, 2100);
  assert.equal(variants[0].marketPrice, 3000);
  assert.equal(variants[0].sellingPrice, 2100);
  assert.notEqual(variants[0].id, 'existing-75mm-panel');
  assert.equal(variants[1].priceAvailable, true);
  assert.equal(variants[1].image, '/product-images/50mm/aerocon-50mm.png');
  assert.equal(variants[1].dimensions, '8ft × 2ft');
  assert.equal(variants[1].coverage, 16);
  assert.equal(variants[1].rate, 1360);
  assert.equal(variants[1].marketPrice, 1960);
  assert.equal(variants[1].sellingPrice, 1360);
  assert.equal(
    variants[1].description,
    'An ideal solution for lightweight and space-efficient interior partitions. The 50mm aerated-concrete panel provides reliable fire resistance and sound insulation while maximizing usable space. Perfect for residential and commercial applications, each 8ft × 2ft panel covers 16 sq. ft., making installation and area planning simple and convenient.',
  );
});

test('exposes three independently priced 75mm panel sizes', () => {
  const variants = getAerocon75Variants([]);

  assert.equal(
    variants[0].description,
    'The 10ft panel suits longer, uninterrupted partition sections and can reduce the number of joins across a wall. Its lightweight 75mm aerated-concrete core offers fire resistance and sound insulation, with 20 SFT covered per piece.',
  );
  assert.equal(variants.length, 3);
  assert.deepEqual(variants.map(({ name }) => name), [
    'Aerocon Sandwich Partition Panel – 10ft',
    'Aerocon Sandwich Partition Panel – 9ft',
    'Aerocon Sandwich Partition Panel – 8ft',
  ]);
  assert.deepEqual(variants.map(({ dimensions, coverage, rate }) => [dimensions, coverage, rate]), [
    ['10ft × 2ft', 20, 2100],
    ['9ft × 2ft', 18, 1890],
    ['8ft × 2ft', 16, 1680],
  ]);
  assert.deepEqual(variants.map(({ marketPrice }) => marketPrice), [3000, 2700, 2400]);
  assert.equal(new Set(variants.map(({ id }) => id)).size, 3);
  assert.equal(new Set(variants.map(({ sku }) => sku)).size, 3);
  assert.ok(variants.every(({ image }) => image === '/product-images/75mm/aerocon-75mm.png'));
  const descriptions = variants.map(({ description }) => description);
  assert.equal(new Set(descriptions).size, 3);
  assert.ok(descriptions.every((description) => description.length >= 180));
  assert.ok(variants.every(isAeroconSizeVariant));
});

test('exposes three independently priced 50mm panel sizes', () => {
  const variants = getAerocon50Variants([]);

  assert.equal(
    variants[0].description,
    'The 10ft 50mm panel suits longer, uninterrupted partition sections and can reduce the number of joins across a wall. Its lightweight aerated-concrete core offers fire resistance and sound insulation, with 20 SFT covered per piece.',
  );
  assert.equal(
    variants[2].description,
    'An ideal solution for lightweight and space-efficient interior partitions. The 50mm aerated-concrete panel provides reliable fire resistance and sound insulation while maximizing usable space. Perfect for residential and commercial applications, each 8ft × 2ft panel covers 16 sq. ft., making installation and area planning simple and convenient.',
  );
  assert.equal(variants.length, 3);
  assert.deepEqual(variants.map(({ dimensions, coverage, rate }) => [dimensions, coverage, rate]), [
    ['10ft × 2ft', 20, 1700],
    ['9ft × 2ft', 18, 1530],
    ['8ft × 2ft', 16, 1360],
  ]);
  assert.deepEqual(variants.map(({ marketPrice }) => marketPrice), [2450, 2205, 1960]);
  assert.ok(variants.every(({ thickness }) => thickness === '50mm'));
  assert.ok(variants.every(({ image }) => image === '/product-images/50mm/aerocon-50mm.png'));
  assert.ok(variants.every(isAeroconSizeVariant));
});

test('uses database prices for all 50mm sizes in 10ft, 9ft, 8ft order', () => {
  const variants = getAerocon50Variants(AEROCON_50_VARIANTS.map((variant, index) => ({
    id: index + 20,
    sku: variant.sku,
    rate: variant.price,
    isActive: true,
  })), true);

  assert.deepEqual(variants.map(({ dimensions, rate, marketPrice }) => [
    dimensions,
    rate,
    marketPrice,
  ]), [
    ['10ft × 2ft', 1700, 2450],
    ['9ft × 2ft', 1530, 2205],
    ['8ft × 2ft', 1360, 1960],
  ]);
});

test('uses bundled image assets and database pricing in production mode', () => {
  const variants = getAerocon75Variants([
    { id: 9, sku: 'AEROCON-SANDWICH-75-8FT', rate: 1500, isActive: true },
  ], true);

  const eightFootVariant = variants.find((variant) => variant.sku === 'AEROCON-SANDWICH-75-8FT');
  const tenFootVariant = variants.find((variant) => variant.sku === 'AEROCON-SANDWICH-75-10FT');

  assert.equal(eightFootVariant.image, '/product-images/75mm/aerocon-75mm.png');
  assert.equal(eightFootVariant.rate, 1500);
  assert.equal(tenFootVariant.rate, null);
  assert.equal(tenFootVariant.priceAvailable, false);
});

test('does not use bundled Aerocon prices when the production database has no matching price', () => {
  const variants = getAerocon75Variants([], true);

  assert.ok(variants.every((variant) => variant.rate === null));
  assert.ok(variants.every((variant) => variant.priceAvailable === false));
});

test('uses supplied 75mm size data and the catalog price for the 50mm variant', () => {
  const variants = getAeroconVariants([
    {
      id: 42,
      name: 'Aerocon Sandwich Panel',
      category: 'Aerocon Panels',
      spec: '50mm - 8ft x 2ft',
      rate: 1360,
      coverage: 16,
      image: '/product-images/material-1.jpg',
      description: 'Lightweight insulated panel for partitions and exterior walls.',
    },
  ]);

  assert.equal(variants[0].priceAvailable, true);
  assert.equal(variants[1].priceAvailable, true);
  assert.equal(variants[1].id, 42);
  assert.equal(variants[1].rate, 1360);
});

test('uses catalog price and IDs for each exact Aerocon size SKU', () => {
  const products = AEROCON_75_VARIANTS.map((variant, index) => ({
    id: index + 10,
    sku: variant.sku,
    name: variant.name,
    category: 'Aerocon Panels',
    spec: `75mm - ${variant.dimensions.replace('×', 'x')}`,
    rate: variant.price,
    coverage: variant.coverage,
    image: '/product-images/material-1.jpg',
  }));
  const variants = getAerocon75Variants(products);

  assert.deepEqual(variants.map(({ id, rate, coverage }) => [id, rate]), [
    [10, 2100],
    [11, 1890],
    [12, 1680],
  ]);
  assert.ok(variants.every(({ image }) => image === '/product-images/75mm/aerocon-75mm.png'));
});

test('maps previously saved 1.75mm SKUs to their 75mm variants', () => {
  const products = AEROCON_75_VARIANTS.map((variant, index) => ({
    id: index + 20,
    sku: variant.sku.replace('-75-', '-175-'),
    name: variant.name,
    category: 'Aerocon Panels',
    spec: `75mm - ${variant.dimensions.replace('×', 'x')}`,
    rate: variant.price,
    coverage: variant.coverage,
  }));
  const variants = getAerocon75Variants(products);

  assert.deepEqual(variants.map(({ sku }) => sku), [
    'AEROCON-SANDWICH-75-10FT',
    'AEROCON-SANDWICH-75-9FT',
    'AEROCON-SANDWICH-75-8FT',
  ]);
  assert.deepEqual(variants.map(({ id }) => id), [20, 21, 22]);
  assert.ok(isAeroconSizeVariant({ sku: 'AEROCON-SANDWICH-175-8FT' }));
});

test('maps category and individual product paths', () => {
  assert.deepEqual(getAeroconRoute(AEROCON_CATEGORY_PATH), { type: 'category' });
  assert.deepEqual(getAeroconRoute('/products/aerocon-sandwich-partition-panel-75mm'), {
    type: 'size-list',
    slug: 'aerocon-sandwich-partition-panel-75mm',
  });
  assert.deepEqual(getAeroconRoute('/products/aerocon-sandwich-partition-panel-175mm'), {
    type: 'size-list',
    slug: 'aerocon-sandwich-partition-panel-75mm',
  });
  AEROCON_75_VARIANTS.forEach(({ path, sku }) => {
    assert.deepEqual(getAeroconRoute(path), { type: 'size-detail', sku });
    assert.deepEqual(getAeroconRoute(path.replace('-75mm-', '-175mm-')), { type: 'size-detail', sku });
  });
  assert.deepEqual(getAeroconRoute('/products/aerocon-sandwich-partition-panel-50mm'), {
    type: 'size-list',
    slug: 'aerocon-sandwich-partition-panel-50mm',
  });
  AEROCON_50_VARIANTS.forEach(({ path, sku }) => {
    assert.deepEqual(getAeroconRoute(path), { type: 'size-detail', sku });
  });
  assert.equal(getAeroconRoute('/products/unknown'), null);
});
