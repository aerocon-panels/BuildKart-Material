import { useEffect, useMemo, useState } from 'react';
import { money } from '../data.js';
import { createOrderWhatsAppLink } from '../orderWhatsApp.js';

const SHOP_WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || '';

export default function OrderRequestPage({ customer, productDetails, initialQuantity, onCustomer, onSubmit, onBack }) {
  const [thickness, setThickness] = useState(productDetails.thickness);
  const [size, setSize] = useState(productDetails.size);
  const [quantity, setQuantity] = useState(String(initialQuantity || 1));
  const [location, setLocation] = useState(customer.address || '');
  const [whatsAppOptIn, setWhatsAppOptIn] = useState(false);
  const [error, setError] = useState('');
  const [savedOrder, setSavedOrder] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setWhatsAppOptIn(false);
  }, [customer.phone]);

  useEffect(() => {
    if (savedOrder) window.scrollTo(0, 0);
  }, [savedOrder]);

  const sizeOptions = useMemo(() => {
    if (productDetails.category !== 'Aerocon Panels') return productDetails.sizeOptions;
    return [...new Set(productDetails.productChoices
      .filter((choice) => choice.thickness === thickness && choice.size)
      .map((choice) => choice.size))];
  }, [productDetails, thickness]);

  function changeThickness(value) {
    setThickness(value);
    if (productDetails.category === 'Aerocon Panels') {
      const nextSize = productDetails.productChoices.find((choice) => choice.thickness === value)?.size;
      if (nextSize) setSize(nextSize);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const parsedQuantity = Number(quantity);
    if (customer.name?.trim().length < 2) {
      setError('Your account must have a valid name.');
      return;
    }
    if (!/^\d{10}$/.test(customer.phone || '')) {
      setError('Your account must have a valid 10-digit mobile number.');
      return;
    }
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setError('Quantity must be a whole number of at least 1 piece.');
      return;
    }
    if (!location.trim()) {
      setError('Enter the delivery/site location for this request.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const productChoice = productDetails.productChoices.find((choice) => (
        (!choice.thickness || choice.thickness === thickness)
        && (!choice.size || choice.size === size)
      )) || productDetails.productChoices.find((choice) => !choice.thickness || choice.thickness === thickness)
        || productDetails.productChoices[0];
      const orderSize = productDetails.category === 'Roofing Sheets' && productDetails.sizeInputType === 'number'
        ? `${size}ft length`
        : size;
      const result = await onSubmit({
        ...(Number.isInteger(Number(productChoice?.id)) && Number(productChoice?.id) > 0
          ? { productId: Number(productChoice.id) }
          : {}),
        ...(productChoice?.sku ? { productSku: productChoice.sku } : {}),
        productName: productDetails.productName,
        productCategory: productDetails.category,
        thickness,
        size: orderSize,
        quantity: parsedQuantity,
        siteAddress: location.trim(),
        whatsAppOptIn,
      });
      setSavedOrder(result);
      onCustomer('address', location.trim());
    } catch (submitError) {
      setError(submitError.message || 'The order request could not be submitted. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const whatsappLink = savedOrder && createOrderWhatsAppLink(SHOP_WHATSAPP_NUMBER, {
    orderId: savedOrder.orderNumber,
    customerName: savedOrder.customerName,
    customerMobile: savedOrder.customerMobile,
    customerLocation: savedOrder.customerLocation,
    items: savedOrder.items,
    thickness: savedOrder.thickness,
    size: savedOrder.size,
    paymentStatus: savedOrder.paymentStatus,
    orderStatus: savedOrder.status,
  });

  return (
    <section className="section order-request-page">
      <button type="button" className="button button-outline" onClick={onBack}>Back to Products</button>
      <div className="order-request-card">
        <span className="eyebrow">{productDetails.category.toUpperCase()} · ORDER REQUEST</span>
        <h1>Request {productDetails.productName}</h1>
        <p>Choose your product options and quantity. The store will contact you to confirm the request.</p>
        {savedOrder ? (
          <div className="order-success" role="status">
            <h2>Order request submitted</h2>
            <p>Your Order ID is <strong>{savedOrder.orderNumber}</strong>. You can follow its status from Track Order.</p>
            {whatsappLink && (
              <a className="button button-primary order-whatsapp-button" href={whatsappLink} target="_blank" rel="noopener noreferrer">
                Send order on WhatsApp
              </a>
            )}
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="order-request-grid">
              <label>Thickness
                <select value={thickness} onChange={(event) => changeThickness(event.target.value)}>
                  {productDetails.thicknessOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label>{productDetails.optionLabel}
                {productDetails.sizeInputType === 'number' ? (
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    step="0.5"
                    required
                    value={size}
                    onChange={(event) => setSize(event.target.value)}
                  />
                ) : sizeOptions.length > 1 ? (
                  <select value={size} onChange={(event) => setSize(event.target.value)}>
                    {sizeOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                ) : <input value={size} readOnly />}
              </label>
              <label>Quantity (pieces)
                <input
                  type="number"
                  min="1"
                  max="100000"
                  step="1"
                  required
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                />
              </label>
            </div>
            <h2>Customer details</h2>
            <div className="order-request-grid">
              <label>Name
                <input value={customer.name || ''} readOnly />
              </label>
              <label>Mobile
                <input value={customer.phone || ''} readOnly />
              </label>
              <label className="order-location-field">Location
                <input
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  maxLength="300"
                  required
                  placeholder="Area, city"
                />
              </label>
            </div>
            <div className="order-payment-zero">₹0 Payment</div>
            <p className="order-payment-note">Customer doesn't pay anything here.</p>
            <label className="whatsapp-opt-in">
              <input
                type="checkbox"
                checked={whatsAppOptIn}
                onChange={(event) => setWhatsAppOptIn(event.target.checked)}
              />
              <span>I agree to receive order updates on WhatsApp at {customer.phone}.</span>
            </label>
            {error && <p className="order-form-error" role="alert">{error}</p>}
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? 'Submitting…' : 'Submit Order Request'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
