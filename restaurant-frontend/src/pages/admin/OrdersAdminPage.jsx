import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { NEXT_ORDER_STATUSES, ORDER_FLOW, dateTime, humanize, money } from '../../lib/format';
import { Alert, Spinner, StatusBadge } from '../../components/ui';

const FILTERS = ['ALL', ...ORDER_FLOW, 'CANCELLED'];

export default function OrdersAdminPage() {
  const [orders, setOrders] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      setOrders(await api.orders());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000); // kitchen view refreshes every 15s
    return () => clearInterval(timer);
  }, [load]);

  const changeStatus = async (order, next) => {
    if (next === 'CANCELLED') {
      const ok = window.confirm(
        `Cancel order #${order.id}? Refunds are NOT automatic. If it was paid, refund it from the SSLCommerz merchant panel.`
      );
      if (!ok) return;
    }
    setBusyId(order.id);
    setError('');
    try {
      await api.updateOrderStatus(order.id, next);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const visible = orders?.filter((o) => filter === 'ALL' || o.status === filter) ?? [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Kitchen orders</h1>
          <p className="muted">Live queue. Refreshes automatically every 15 seconds.</p>
        </div>
        <button type="button" className="btn btn-sm" onClick={load}>Refresh</button>
      </div>

      <div className="chips" style={{ marginBottom: 18 }}>
        {FILTERS.map((f) => (
          <button key={f} type="button" className={`chip-btn ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
            {humanize(f)}
          </button>
        ))}
      </div>

      <Alert>{error}</Alert>

      {!orders ? (
        <Spinner label="Loading orders…" />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Type</th>
                <th className="num">Total</th>
                <th>Status</th>
                <th>Placed</th>
                <th className="actions-col">Update</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((o) => {
                const next = NEXT_ORDER_STATUSES[o.status] || [];
                return (
                  <tr key={o.id}>
                    <td><Link to={`/orders/${o.id}`}><strong>#{o.id}</strong></Link></td>
                    <td>{o.customer_email}</td>
                    <td>{o.order_type === 'DINE_IN' ? 'Dine in' : 'Takeaway'}</td>
                    <td className="num">{money(o.total_amount)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td className="small">{dateTime(o.created_at)}</td>
                    <td>
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        {next.map((n) => (
                          <button
                            key={n}
                            type="button"
                            className={`btn btn-sm ${n === 'CANCELLED' ? 'btn-danger' : 'btn-primary'}`}
                            disabled={busyId === o.id}
                            onClick={() => changeStatus(o, n)}
                          >
                            {humanize(n)}
                          </button>
                        ))}
                        {next.length === 0 && <span className="muted small">—</span>}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted" style={{ textAlign: 'center' }}>No orders here.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
