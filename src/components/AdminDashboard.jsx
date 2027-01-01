import { useEffect, useRef, useState } from 'react';
import { loadAdminOrder, loadAdminOrders, updateOrderStatus } from '../apiClient.js';

const ORDER_STATUSES = ['New Request', 'Contacted', 'Confirmed', 'Completed', 'Cancelled'];
const PAGE_SIZE = 25;

function displayValue(value) {
  return value || '—';
}

function formatCreatedDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

function csvValue(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export default function AdminDashboard({ onLogout }) {
  const [orders, setOrders] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [exporting, setExporting] = useState(false);
  const detailsController = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    loadAdminOrders({ page, pageSize: PAGE_SIZE, search: query, status: statusFilter }, controller.signal)
      .then((result) => {
        setOrders(result.items);
        setTotalCount(result.totalCount);
        setTotalPages(result.totalPages);
      })
      .catch((loadError) => {
        if (loadError.name !== 'AbortError') setError(loadError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, query, statusFilter]);

  useEffect(() => () => detailsController.current?.abort(), []);

  async function openDetails(orderId) {
    detailsController.current?.abort();
    const controller = new AbortController();
    detailsController.current = controller;
    setSelectedOrder(null);
    setDetailsError('');
    setDetailsLoading(true);
    try {
      const order = await loadAdminOrder(orderId, controller.signal);
      if (!controller.signal.aborted) setSelectedOrder(order);
    } catch (detailError) {
      if (detailError.name !== 'AbortError') setDetailsError(detailError.message);
    } finally {
      if (!controller.signal.aborted) setDetailsLoading(false);
    }
  }

  async function update(orderId, changes) {
    setSavingId(orderId);
    setError('');
    try {
      const updated = await updateOrderStatus(orderId, changes);
      setOrders((current) => current.map((order) => order.id === orderId ? updated : order));
      setSelectedOrder((current) => current?.id === orderId ? updated : current);
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setSavingId(null);
    }
  }

  function closeDetails() {
    detailsController.current?.abort();
    detailsController.current = null;
    setSelectedOrder(null);
    setDetailsError('');
    setDetailsLoading(false);
  }

  async function exportOrders() {
    setExporting(true);
    setError('');
    try {
      const result = await loadAdminOrders({
        page: 1,
        pageSize: 100000,
        search: query,
        status: statusFilter,
      });
      const rows = [
        ['Order ID', 'Customer', 'Mobile', 'Location', 'Product', 'Thickness', 'Size', 'Quantity', 'Payment Status', 'Order Status', 'Created', 'Order Total'],
        ...result.items.map((order) => [
          order.orderNumber,
          order.customerName,
          order.customerMobile,
          displayValue(order.customerLocation),
          order.items?.[0]?.productName || order.notes || '—',
          displayValue(order.thickness),
          displayValue(order.size),
          order.items?.reduce((sum, item) => sum + item.quantity, 0) || '—',
          order.paymentStatus,
          order.status,
          formatCreatedDate(order.createdAtUtc),
          order.total,
        ]),
      ];
      const csv = `\ufeff${rows.map((row) => row.map(csvValue).join(',')).join('\r\n')}`;
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const date = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `buildkart-order-requests-${date}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (exportError) {
      setError(exportError.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="section admin-dashboard">
      <div className="admin-dashboard-heading">
        <div><span className="eyebrow">BUILDKART ADMIN</span><h1>Order Requests</h1></div>
        <div className="admin-dashboard-actions">
          <button type="button" className="button button-outline" onClick={exportOrders} disabled={exporting || loading}>
            {exporting ? 'Exporting…' : 'Export Excel'}
          </button>
          <button type="button" className="button button-outline" onClick={onLogout}>Log out</button>
        </div>
      </div>
      <div className="admin-order-filters">
        <label>Search by order ID, name or mobile
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>Filter by order status
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>
      </div>
      {loading && <p role="status">Loading order requests…</p>}
      {error && <p className="order-form-error" role="alert">{error}</p>}
      {!loading && !error && orders.length === 0 && <p>No order requests found.</p>}
      {orders.length > 0 && (
        <>
          <div className="orders-table-wrap">
            <table className="orders-table admin-orders-table">
              <thead><tr>
                <th>Order ID</th><th>Customer</th><th>Mobile</th><th>Location</th><th>Product</th>
                <th>Thickness</th><th>Size</th><th>Quantity</th><th>Payment Status</th><th>Order Status</th><th>Created</th><th>Details</th>
              </tr></thead>
              <tbody>{orders.map((order) => (
                <tr key={order.id}>
                  <td>{order.orderNumber}</td>
                  <td>{order.customerName}</td>
                  <td>{order.customerMobile}</td>
                  <td>{displayValue(order.customerLocation)}</td>
                  <td>{order.items?.[0]?.productName || order.notes || '—'}</td>
                  <td>{displayValue(order.thickness)}</td>
                  <td>{displayValue(order.size)}</td>
                  <td>{order.items?.reduce((sum, item) => sum + item.quantity, 0) || '—'} pcs</td>
                  <td>{order.paymentStatus}</td>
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
                  <td>{formatCreatedDate(order.createdAtUtc)}</td>
                  <td>
                    <button type="button" className="button button-outline admin-order-details-button" onClick={() => openDetails(order.id)}>
                      View Details
                    </button>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="admin-order-pagination" aria-label="Order request pages">
            <span>{totalCount} order requests · Page {page} of {totalPages}</span>
            <div>
              <button
                type="button"
                className="button button-outline"
                disabled={loading || page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="button button-outline"
                disabled={loading || page >= totalPages}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
      {(detailsLoading || detailsError || selectedOrder) && (
        <div className="admin-order-details-backdrop">
          <section className="admin-order-details" role="dialog" aria-modal="true" aria-labelledby="admin-order-details-title">
            <div className="admin-order-details-heading">
              <h2 id="admin-order-details-title">Order Details</h2>
              <button type="button" className="button button-outline" onClick={closeDetails} aria-label="Close order details">Close</button>
            </div>
            {detailsLoading && <p role="status">Loading order details…</p>}
            {detailsError && <p className="order-form-error" role="alert">{detailsError}</p>}
            {selectedOrder && (
              <dl className="admin-order-details-grid">
                <div><dt>Order ID</dt><dd>{selectedOrder.orderNumber}</dd></div>
                <div><dt>Customer Name</dt><dd>{selectedOrder.customerName}</dd></div>
                <div><dt>Mobile Number</dt><dd>{selectedOrder.customerMobile}</dd></div>
                <div><dt>Location</dt><dd>{displayValue(selectedOrder.customerLocation)}</dd></div>
                <div><dt>Product</dt><dd>{selectedOrder.items?.map((item) => item.productName).join(', ') || selectedOrder.notes || '—'}</dd></div>
                <div><dt>Thickness</dt><dd>{displayValue(selectedOrder.thickness)}</dd></div>
                <div><dt>Size</dt><dd>{displayValue(selectedOrder.size)}</dd></div>
                <div><dt>Quantity</dt><dd>{selectedOrder.items?.map((item) => `${item.quantity} pcs`).join(', ') || '—'}</dd></div>
                <div><dt>Payment Status</dt><dd>{selectedOrder.paymentStatus}</dd></div>
                <div><dt>Order Status</dt><dd>{selectedOrder.status}</dd></div>
                <div><dt>Created Date</dt><dd>{formatCreatedDate(selectedOrder.createdAtUtc)}</dd></div>
                <div><dt>Order Total</dt><dd>₹{selectedOrder.total}</dd></div>
              </dl>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
