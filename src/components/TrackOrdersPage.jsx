import { useEffect, useState } from 'react';
import { loadMyOrders } from '../apiClient.js';

export default function TrackOrdersPage({ onBack }) {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    loadMyOrders(controller.signal)
      .then(setOrders)
      .catch((loadError) => {
        if (loadError.name !== 'AbortError') setError(loadError.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  return (
    <section className="section track-orders-page">
      <button type="button" className="button button-outline" onClick={onBack}>Back to Store</button>
      <div className="section-heading">
        <div><span className="eyebrow">YOUR ACCOUNT</span><h1>Track Order</h1></div>
      </div>
      {loading && <p role="status">Loading your orders…</p>}
      {error && <p className="order-form-error" role="alert">{error}</p>}
      {!loading && !error && orders.length === 0 && <p>You haven’t submitted any order requests yet.</p>}
      {orders.length > 0 && (
        <div className="orders-table-wrap">
          <table className="orders-table">
            <thead><tr><th>Order ID</th><th>Product</th><th>Thickness</th><th>Size / finish</th><th>Quantity</th><th>Payment</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>{orders.map((order) => (
              <tr key={order.id}>
                <td>{order.orderNumber}</td>
                <td>{order.items?.[0]?.productName || 'Order request'}</td>
                <td>{order.thickness}</td>
                <td>{order.size}</td>
                <td>{order.items?.[0]?.quantity} pcs</td>
                <td>{order.paymentStatus}</td>
                <td>{order.status}</td>
                <td>{new Date(order.createdAtUtc).toLocaleString()}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
