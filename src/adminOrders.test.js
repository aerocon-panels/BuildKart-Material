import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeAdminOrderPage } from './adminOrders.js';

test('normalizes and paginates the Worker order array response', () => {
  const orders = Array.from({ length: 3 }, (_, index) => ({
    id: index + 1,
    orderNumber: `BK-${index + 1}`,
    customerName: `Customer ${index + 1}`,
    customerMobile: `900000000${index + 1}`,
    status: index === 1 ? 'Confirmed' : 'New Request',
  }));

  assert.deepEqual(normalizeAdminOrderPage(orders, {
    page: 2,
    pageSize: 1,
    search: 'customer',
    status: 'New Request',
  }), {
    items: [orders[2]],
    page: 2,
    pageSize: 1,
    totalCount: 2,
    totalPages: 2,
  });
});

test('preserves the paginated .NET API response', () => {
  const response = { items: [], page: 1, pageSize: 25, totalCount: 0, totalPages: 0 };

  assert.equal(normalizeAdminOrderPage(response, {
    page: 1,
    pageSize: 25,
    search: '',
    status: '',
  }), response);
});

test('rejects an invalid admin orders response instead of crashing during render', () => {
  assert.throws(
    () => normalizeAdminOrderPage({ orders: [] }, {
      page: 1,
      pageSize: 25,
      search: '',
      status: '',
    }),
    /Admin orders API returned an invalid response/,
  );
});
