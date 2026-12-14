import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ORDER_FLOW, dateTime, humanize, money } from '../lib/format';
import { Alert, Spinner, StatusBadge } from '../components/ui';
import Icon from '../components/Icon';
import { BRAND } from '../config/brand';

export default function OrderDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { isCustomer, isStaffOrAdmin } = useAuth();

  const [order, setOrder] = useState(null);
  const [bill, setBill] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [o, b] = await Promise.all([api.order(id), api.bill(id)]);
      setOrder(o);
      setBill(b);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!order && !error) return <Spinner />;
  if (!order) return <Alert>{error}</Alert>;

  const isPaid = bill?.payments?.some((p) => p.status === 'PAID');
  const canPay = isCustomer && order.status === 'PENDING' && !isPaid;
  const canCancel = isCustomer && order.status === 'PENDING';
  const stepIndex = ORDER_FLOW.indexOf(order.status);

  const recordCounter = async (method) => {
    const label = method === 'CASH' ? 'cash' : 'card';
    if (!window.confirm(`Record a ${label} payment of ${money(order.total_amount)} for order #${order.id}?`)) return;
    setBusy(true);
    setError('');
    try {
      await api.counterPayment(order.id, method);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const pay = async () => {
    setBusy(true);
    setError('');
    try {
      const { gateway_url } = await api.createPayment(order.id);
      window.location.assign(gateway_url);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!window.confirm('Cancel this order? Its table (if any) will be released.')) return;
    setBusy(true);
    setError('');
    try {
      await api.cancelOrder(order.id);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <Link to={isCustomer ? '/orders' : '/admin/orders'} className="muted small">← Back</Link>
          <h1 style={{ marginTop: 6 }}>Order #{order.id}</h1>
          <p className="muted small">
            Placed {dateTime(order.created_at)} · {order.order_type === 'DINE_IN' ? 'Dine in' : 'Takeaway'}
            {order.customer_email ? ` · ${order.customer_email}` : ''}
          </p>
        </div>
        <div className="row no-print">
          <button type="button" className="btn" onClick={() => window.print()}>
            <Icon name="printer" size={16} /> Print bill
          </button>
          <StatusBadge status={order.status} />
        </div>
      </div>

      <div className="print-only">
        <strong>{BRAND.name}</strong> · Bill for order #{order.id}
      </div>
      <Alert>{error}</Alert>
      {notice && <Alert type="warn">{notice}</Alert>}

      {order.status === 'CANCELLED' ? (
        <Alert type="error">This order was cancelled.</Alert>
      ) : (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="timeline">
            {ORDER_FLOW.map((step, i) => (
              <div key={step} className={`step ${i <= stepIndex ? 'done' : ''} ${i === stepIndex ? 'current' : ''}`}>
                {humanize(step)}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="two-col">
        <section className="card">
          <h3>Items</h3>
          {(bill?.items || []).map((item, i) => (
            <div className="summary-row" key={i}>
              <span>{item.quantity} × {item.food_name}</span>
              <span>{money(item.total)}</span>
            </div>
          ))}
          {order.notes && <p className="muted small" style={{ marginTop: 10 }}>Note: {order.notes}</p>}
          <div className="summary-row summary-total">
            <span>Total</span>
            <span>{money(order.total_amount)}</span>
          </div>
        </section>

        <section className="card stack">
          <h3>Payment</h3>
          {bill?.payments?.length ? (
            bill.payments.map((p) => (
              <div className="summary-row" key={p.id}>
                <span className="small">
                  {dateTime(p.created_at)}
                  <br />
                  <span className="muted">{p.transaction_id}</span>
                </span>
                <StatusBadge status={p.status} />
                {p.refund_required && <span className="badge s-cancelled">Refund needed</span>}
              </div>
            ))
          ) : (
            <p className="muted">No payment attempt yet.</p>
          )}

          {isStaffOrAdmin && !isPaid && order.status !== 'CANCELLED' && (
            <div className="stack">
              <span className="small muted">Taken at the counter?</span>
              <div className="row">
                <button type="button" className="btn btn-sm" disabled={busy} onClick={() => recordCounter('CASH')}>
                  <Icon name="wallet" size={14} /> Cash received
                </button>
                <button type="button" className="btn btn-sm" disabled={busy} onClick={() => recordCounter('CARD')}>
                  <Icon name="card" size={14} /> Card machine
                </button>
              </div>
            </div>
          )}
          {canPay && (
            <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={pay}>
              Pay {money(order.total_amount)} now
            </button>
          )}
          {canCancel && (
            <button type="button" className="btn btn-danger btn-block" disabled={busy} onClick={cancel}>
              Cancel order
            </button>
          )}
        </section>
      </div>
    </>
  );
}
