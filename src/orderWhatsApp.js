function fieldLine(label, value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  return `• ${label}: ${value}`;
}

function valueLine(label, value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  return `${label} ${value}`;
}

function productDetailsLines(items, order) {
  return items.flatMap((item) => {
    const quantity = item.quantity === null || item.quantity === undefined || String(item.quantity).trim() === ''
      ? null
      : `${item.quantity} pieces`;
    const lines = [
      fieldLine('Product', item.productName),
      fieldLine('Thickness', item.thickness ?? order.thickness),
      fieldLine('Size', item.size ?? order.size),
      fieldLine('Requested Quantity', quantity),
    ].filter(Boolean);
    return lines.length ? [...lines, ''] : [];
  }).filter((line, index, lines) => line !== '' || lines[index - 1] !== '');
}

export function createOrderWhatsAppLink(number, order) {
  const recipient = String(number || '').replace(/\D/g, '');
  if (!recipient) return null;

  const items = Array.isArray(order.items) ? order.items : [];
  const message = [
    '🛒 *New Order Request – BuildKart*',
    '',
    'Hello Admin,',
    'You have received a new order request!',
    '',
    valueLine('*Order ID:*', order.orderId),
    '',
    '*Customer Details*',
    fieldLine('Name', order.customerName),
    fieldLine('Mobile', order.customerMobile),
    fieldLine('Location', order.customerLocation),
    '',
    '*Product Details*',
    ...productDetailsLines(items, order),
    valueLine('*Payment Status:*', order.paymentStatus),
    valueLine('*Order Status:*', order.orderStatus),
    '',
    'Please check the order in your BuildKart Admin Dashboard.',
    '',
    'Thank you!',
    '– BuildKart Store',
  ].filter((line) => line !== null);
  const text = message.join('\n').replace(/\n{3,}/g, '\n\n');

  return `https://wa.me/${recipient}?text=${encodeURIComponent(text)}`;
}
