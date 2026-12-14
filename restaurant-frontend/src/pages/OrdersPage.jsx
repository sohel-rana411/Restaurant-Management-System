import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { dateTime, money } from '../lib/format';
import { Alert, EmptyState, Spinner, StatusBadge } from '../components/ui';

export default function OrdersPage() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.orders().then(setOrders).catch((err) => setError(err.message));
  }, []);

  if (!orders && !error) return <Spinner label="Loading your orders…" />;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My orders</h1>
          <p className="muted">Track progress and pay for orders that are still pending.</p>
        </div>
      </div>
      <Alert>{error}</Alert>

      {orders?.length === 0 && (
        <EmptyState icon="receipt" title="No orders yet">
          <Link className="btn btn-primary" to="/menu">Browse the menu</Link>
        </EmptyState>
      )}

      <div className="stack">
        {orders?.map((o) => (
          <Link key={o.id} to={`/orders/${o.id}`} className="card order-row">
            <div className="stack" style={{ gap: 2, flex: 1 }}>
              <strong>Order #{o.id}</strong>
              <span className="muted small">
                {dateTime(o.created_at)} · {o.order_type === 'DINE_IN' ? 'Dine in' : 'Takeaway'} · {o.items.length} item(s)
              </span>
            </div>
            <StatusBadge status={o.status} />
            <strong style={{ minWidth: 110, textAlign: 'right' }}>{money(o.total_amount)}</strong>
          </Link>
        ))}
      </div>
    </>
  );
}
