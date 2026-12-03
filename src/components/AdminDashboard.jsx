import { useEffect, useMemo, useState } from 'react';
import { loadAdminOrders, updateOrderStatus } from '../apiClient.js';

const ORDER_STATUSES = ['New Request', 'Contacted', 'Confirmed', 'Completed', 'Cancelled'];
const PAYMENT_STATUSES = ['Not Paid', 'Paid'];

export default function AdminDashboard({ onLogout }) {
  const [orders, setOrders] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    loadAdminOrders(controller.signal)
      .then(setOrders)
      .catch((loadError) => {
        if (loadError.name !== 'AbortError') setError(loadError.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const filteredOrders = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesQuery = !normalizedQuery || [
        order.orderNumber,
        order.customerName,
        order.customerMobile,
      ].some((value) => String(value || '').toLowerCase().includes(normalizedQuery));
      return matchesQuery && (!statusFilter || order.status === statusFilter);
    });
  }, [orders, query, statusFilter]);

  async function update(orderId, changes) {
    setSavingId(orderId);
    setError('');
    try {
      const updated = await updateOrderStatus(orderId, changes);
      setOrders((current) => current.map((order) => order.id === orderId ? updated : order));
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="section admin-dashboard">
      <div className="admin-dashboard-heading">
        <div><span className="eyebrow">BUILDKART ADMIN</span><h1>Order Requests</h1></div>
        <button type="button" className="button button-outline" onClick={onLogout}>Log out</button>
      </div>
      <div className="admin-order-filters">
        <label>Search by order ID, name or mobile
          <input value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label>Filter by order status
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>
      </div>
      {loading && <p role="status">Loading order requests…</p>}
      {error && <p className="order-form-error" role="alert">{error}</p>}
      {!loading && !error && filteredOrders.length === 0 && <p>No order requests found.</p>}
      {filteredOrders.length > 0 && (
        <div className="orders-table-wrap">
          <table className="orders-table admin-orders-table">
            <thead><tr>
              <th>Order ID</th><th>Customer</th><th>Mobile</th><th>Location</th><th>Product</th>
              <th>Thickness</th><th>Size</th><th>Quantity</th><th>Payment Status</th><th>Order Status</th><th>Created</th>
            </tr></thead>
            <tbody>{filteredOrders.map((order) => (
              <tr key={order.id}>
                <td>{order.orderNumber}</td>
                <td>{order.customerName}</td>
                <td>{order.customerMobile}</td>
                <td>{order.customerLocation}</td>
                <td>{order.items?.[0]?.productName || 'Cement Board'}</td>
                <td>{order.thickness}</td>
                <td>{order.size}</td>
                <td>{order.items?.[0]?.quantity} pcs</td>
                <td>
                  <select
                    aria-label={`Payment status for ${order.orderNumber}`}
                    value={order.paymentStatus}
                    disabled={savingId === order.id}
                    onChange={(event) => update(order.id, { paymentStatus: event.target.value })}
                  >
                    {PAYMENT_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </td>
                <td>
                  <select
                    aria-label={`Order status for ${order.orderNumber}`}
                    value={order.status}
                    disabled={savingId === order.id}
                    onChange={(event) => update(order.id, { status: event.target.value })}
                  >
                    {ORDER_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </td>
                <td>{new Date(order.createdAtUtc).toLocaleString()}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
