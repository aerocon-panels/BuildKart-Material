import assert from 'node:assert/strict';
import test from 'node:test';
import { createOrderWhatsAppLink } from './orderWhatsApp.js';

test('creates an encoded WhatsApp link with saved order data', () => {
  const url = createOrderWhatsAppLink('+91 98765-43210', {
    orderId: 'BK-1002',
    customerName: 'Asha Sharma',
    customerMobile: '9876543210',
    customerLocation: 'Pune',
    items: [{ productName: 'Aerocon Panel', quantity: 3 }],
    thickness: '75mm',
    size: '8 x 4 feet',
    paymentStatus: 'Not Paid',
    orderStatus: 'New Request',
  });

  assert.equal(url.startsWith('https://wa.me/919876543210?text='), true);
  assert.match(url, /%F0%9F%9B%92/);
  assert.equal(
    decodeURIComponent(url.split('?text=')[1]),
    [
      '🛒 *New Order Request – BuildKart*',
      '',
      'Hello Admin,',
      'You have received a new order request!',
      '',
      '*Order ID:* BK-1002',
      '',
      '*Customer Details*',
      '• Name: Asha Sharma',
      '• Mobile: 9876543210',
      '• Location: Pune',
      '',
      '*Product Details*',
      '• Product: Aerocon Panel',
      '• Thickness: 75mm',
      '• Size: 8 x 4 feet',
      '• Requested Quantity: 3 pieces',
      '',
      '*Payment Status:* Not Paid',
      '*Order Status:* New Request',
      '',
      'Please check the order in your BuildKart Admin Dashboard.',
      '',
      'Thank you!',
      '– BuildKart Store',
    ].join('\n'),
  );
});

test('repeats details for multiple saved products and omits unavailable fields', () => {
  const url = createOrderWhatsAppLink('919876543210', {
    orderId: 'BK-1003',
    customerName: 'Asha',
    items: [
      { productName: 'Panel', quantity: 2 },
      { productName: 'Board', quantity: 4 },
    ],
    status: 'New Request',
  });
  const message = decodeURIComponent(url.split('?text=')[1]);

  assert.match(message, /• Product: Panel\n• Requested Quantity: 2 pieces\n\n• Product: Board\n• Requested Quantity: 4 pieces/);
  assert.doesNotMatch(message, /Mobile:|Location:|Thickness:|Size:|Payment Status:|Order Status:|Total:/);
});

test('does not create a WhatsApp link when the shop number is missing', () => {
  assert.equal(createOrderWhatsAppLink('', {
    orderId: 'BK-1004',
    customerName: 'Asha Sharma',
    items: [],
  }), null);
});
