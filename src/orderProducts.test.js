import test from 'node:test';
import assert from 'node:assert/strict';
import { orderProductDetails, orderProductSlug } from './orderProducts.js';

const catalog = [
  { id: 1, sku: 'AEROCON-SANDWICH-50', name: 'Aerocon Sandwich Panel', category: 'Aerocon Panels', spec: '50mm - 8ft x 2ft' },
  { id: 2, sku: 'AEROCON-SANDWICH-75-8FT', name: 'Aerocon Sandwich Partition Panel – 8ft', category: 'Aerocon Panels', spec: '75mm - 8ft x 2ft' },
  { id: 3, sku: 'AEROCON-SANDWICH-75-9FT', name: 'Aerocon Sandwich Partition Panel – 9ft', category: 'Aerocon Panels', spec: '75mm - 9ft x 2ft' },
  { id: 4, sku: 'BISON-CEMENT-12', name: 'Bison Cement Board', category: 'Bison Boards', spec: '12mm - 8ft x 4ft' },
  { id: 5, sku: 'ROOFING-COLOUR-045', name: 'Colour Coated Roofing Sheet', category: 'Roofing Sheets', spec: '0.45mm TCT - 10ft length x 3.25ft profile' },
  { id: 6, sku: 'ELEVATION-PLANK-8FT', name: 'Exterior Elevation Plank', category: 'Elevation Planks', spec: '8mm Wood Grain Texture - 8ft x 6in Plank' },
];

test('creates product-specific routes from catalog options', () => {
  assert.equal(orderProductSlug(catalog[0]), 'aerocon-sandwich-partition-panel-50mm-8ft');
  assert.equal(orderProductSlug(catalog[2]), 'aerocon-sandwich-partition-panel-75mm-9ft');
  assert.equal(orderProductSlug(catalog[3]), 'cement-board-12mm');
  assert.equal(orderProductSlug(catalog[4]), 'colour-coated-roofing-sheet');
  assert.equal(orderProductSlug(catalog[5]), 'exterior-elevation-plank');
});

test('Aerocon form options retain the chosen thickness and available sizes', () => {
  const details = orderProductDetails(catalog[1], {}, catalog);
  assert.equal(details.thickness, '75mm');
  assert.equal(details.size, '8ft x 2ft');
  assert.deepEqual(details.thicknessOptions, ['75mm', '50mm']);
  assert.deepEqual(details.productChoices.filter((choice) => choice.thickness === '75mm').map((choice) => choice.size), [
    '8ft x 2ft',
    '9ft x 2ft',
  ]);
});

test('Cement Board form defaults to the catalog 12mm board', () => {
  const details = orderProductDetails(catalog[3], {}, catalog);
  assert.equal(details.thickness, '12mm');
  assert.equal(details.size, '8 x 4 feet');
  assert.ok(details.thicknessOptions.includes('12mm'));
});

test('Roofing form uses catalog dimensions or requests a custom length', () => {
  const fixed = orderProductDetails(catalog[4], {}, catalog);
  assert.equal(fixed.size, '10ft length x 3.25ft profile');
  assert.equal(fixed.sizeInputType, 'text');

  const custom = orderProductDetails({
    ...catalog[4],
    spec: '0.45mm TCT - custom length',
  }, {}, catalog);
  assert.equal(custom.sizeInputType, 'number');
  assert.equal(custom.size, '10');
});
