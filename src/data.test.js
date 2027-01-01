import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getAeroconDiscountLabel,
  getDiscountedUnitPrice,
  getMarketUnitPrice,
  ensureBisonBoardProducts,
  INITIAL_PRODUCTS,
  mergeCatalogPrices,
  restoreAeroconDefaultRate,
} from './data.js';

test('uses final Aerocon prices and size-specific discount labels without another discount', () => {
  const prices = [
    ['AEROCON-SANDWICH-75-10FT', 3000, 2100, '30% Discounted Price'],
    ['AEROCON-SANDWICH-75-9FT', 2700, 1890, '30% Discounted Price'],
    ['AEROCON-SANDWICH-75-8FT', 2400, 1680, '30% Discounted Price'],
    ['AEROCON-SANDWICH-50-10FT', 2450, 1700, '30% Discounted Price'],
    ['AEROCON-SANDWICH-50-9FT', 2205, 1530, '30% Discounted Price'],
    ['AEROCON-SANDWICH-50-8FT', 1960, 1360, '30% Discounted Price'],
  ];

  for (const [sku, marketPrice, sellingPrice, label] of prices) {
    const product = { sku, rate: sellingPrice };
    assert.equal(getMarketUnitPrice(product), marketPrice);
    assert.equal(getDiscountedUnitPrice(product), sellingPrice);
    assert.equal(getAeroconDiscountLabel(product), label);
  }

  assert.equal(getDiscountedUnitPrice({ sku: 'BISON-CEMENT-12', rate: 1856 }), 1299.2);
});

test('keeps local catalog content and images while taking prices and IDs from the database', () => {
  const localProduct = INITIAL_PRODUCTS.find((product) => product.id === 'bison-cement-board-12mm');
  const [product] = mergeCatalogPrices([localProduct], [{
    id: 45,
    sku: 'BISON-CEMENT-12',
    unitPrice: 1900,
    unitOfMeasure: 'piece',
    isActive: true,
  }]);

  assert.equal(product.name, localProduct.name);
  assert.equal(product.description, localProduct.description);
  assert.equal(product.spec, localProduct.spec);
  assert.equal(product.image, localProduct.image);
  assert.equal(product.id, 45);
  assert.equal(product.rate, 1900);
  assert.equal(product.priceAvailable, true);
});

test('assigns the 12mm Bison database row to the parent and 12mm variant cards', () => {
  const bisonProducts = INITIAL_PRODUCTS.filter((product) => product.category === 'Bison Boards');
  const mergedProducts = mergeCatalogPrices(bisonProducts, [{
    id: 45,
    sku: 'BISON-CEMENT-12',
    unitPrice: 1856,
    unitOfMeasure: 'piece',
    isActive: true,
  }]);
  const parent = mergedProducts.find((product) => product.name === 'Cement Fiber Board');
  const twelveMillimetre = mergedProducts.find((product) => product.name === 'Cement Fiber Board - 12mm');

  assert.equal(parent.rate, 1856);
  assert.equal(parent.priceAvailable, true);
  assert.equal(twelveMillimetre.id, 45);
  assert.equal(twelveMillimetre.rate, 1856);
  assert.equal(twelveMillimetre.priceAvailable, true);
});

test('matches the main Aerocon 75mm card to the 75mm database price SKU', () => {
  const localAerocon = INITIAL_PRODUCTS.find((product) => product.id === 'aerocon-sandwich-panel');
  const [product] = mergeCatalogPrices([localAerocon], [{
    id: 12,
    sku: 'AEROCON-SANDWICH-75-10FT',
    unitPrice: 2100,
    isActive: true,
  }]);

  assert.equal(product.sku, 'AEROCON-SANDWICH-75-10FT');
  assert.equal(product.id, 12);
  assert.equal(product.spec.includes('75mm'), true);
  assert.equal(product.spec.includes('10ft x 2ft'), true);
  assert.equal(product.coverage, 20);
  assert.equal(product.marketPrice, 3000);
  assert.equal(product.rate, 2100);
  assert.equal(getDiscountedUnitPrice(product), 2100);
  assert.equal(getAeroconDiscountLabel(product), '30% Discounted Price');
});

test('keeps Aerocon primary card in storefront list when its SKU is also a size SKU', () => {
  const aerocon = INITIAL_PRODUCTS.find((product) => product.id === 'aerocon-sandwich-panel');

  assert.equal(aerocon.sku, 'AEROCON-SANDWICH-75-10FT');
  assert.equal(aerocon.isStorefrontPrimary, true);
});

test('uses production prices for the main Cement, Roofing and Elevation cards', () => {
  const products = mergeCatalogPrices(INITIAL_PRODUCTS, [
    { id: 5, sku: 'BISON-CEMENT-12', unitPrice: 1856, isActive: true },
    { id: 6, sku: 'ROOFING-COLOUR-045', unitPrice: 72, isActive: true },
    { id: 7, sku: 'ELEVATION-PLANK-8FT', unitPrice: 760, isActive: true },
  ]);
  const productByName = new Map(products.map((product) => [product.name, product]));

  assert.equal(productByName.get('Cement Fiber Board').rate, 1856);
  assert.equal(productByName.get('Color Coated Corrugated Roofing Sheets').rate, 72);
  assert.equal(productByName.get('Fiber Cement Exterior Elevation Planks').rate, 760);
});

test('keeps local products visible but marks products without a database SKU match unavailable', () => {
  const localProduct = INITIAL_PRODUCTS.find((product) => product.id === 'bison-cement-board-12mm');
  const [product] = mergeCatalogPrices([localProduct], []);

  assert.equal(product.name, localProduct.name);
  assert.equal(product.rate, null);
  assert.equal(product.priceAvailable, false);
  assert.equal(product.databaseProductAvailable, false);
});

test('fills a short Bison catalog to six unique product cards', () => {
  const products = ensureBisonBoardProducts([
    { ...INITIAL_PRODUCTS.find((product) => product.category === 'Bison Boards'), id: 101 },
    INITIAL_PRODUCTS.find((product) => product.category === 'Aerocon Panels'),
  ]);
  const bisonProducts = products.filter((product) => product.category === 'Bison Boards');

  assert.equal(bisonProducts.length, 6);
  assert.equal(new Set(bisonProducts.map((product) => product.name.toLowerCase())).size, 6);
  assert.equal(bisonProducts.filter((product) => product.isBisonVariant).length, 5);
  assert.equal(bisonProducts.filter((product) => !product.isBisonVariant).length, 1);
  assert.equal(products.filter((product) => product.category === 'Aerocon Panels').length, 1);
});

test('does not duplicate matching Bison products already supplied by the catalog', () => {
  const products = ensureBisonBoardProducts([
    ...INITIAL_PRODUCTS.filter((product) => product.category !== 'Bison Boards'),
    ...INITIAL_PRODUCTS.filter((product) => product.category === 'Bison Boards'),
  ]);
  const bisonProducts = products.filter((product) => product.category === 'Bison Boards');

  assert.equal(bisonProducts.length, 6);
  assert.equal(new Set(bisonProducts.map((product) => product.name)).size, 6);
});

test('keeps distinct Bison parent and variant cards that share the same database SKU', () => {
  const products = ensureBisonBoardProducts(mergeCatalogPrices(
    INITIAL_PRODUCTS.filter((product) => product.category === 'Bison Boards'),
    [{ id: 5, sku: 'BISON-CEMENT-12', unitPrice: 1856, isActive: true }],
  ));
  const matchingProducts = products.filter((product) => product.sku === 'BISON-CEMENT-12');

  assert.deepEqual(matchingProducts.map((product) => product.name), [
    'Cement Fiber Board',
    'Cement Fiber Board - 12mm',
  ]);
});

test('restores the saved Aerocon parent rate without changing other products', () => {
  const products = restoreAeroconDefaultRate([
    { ...INITIAL_PRODUCTS[0], rate: 105 },
    { id: 'custom-aerocon', category: 'Aerocon Panels', rate: 105 },
  ]);

  assert.deepEqual(products.map(({ rate }) => rate), [85, 105]);
});

