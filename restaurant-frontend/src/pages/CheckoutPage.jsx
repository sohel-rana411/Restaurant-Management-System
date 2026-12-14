import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { money, normalizePhone, PHONE_PATTERN } from '../lib/format';
import { Alert, EmptyState, Field, Spinner } from '../components/ui';
import Icon from '../components/Icon';

const PAYMENT_METHODS = [
  { id: 'CARD', label: 'Card', icon: 'card', note: 'Visa, Mastercard and more, paid online' },
  { id: 'MOBILE', label: 'Mobile banking', icon: 'wallet', note: 'bKash, Nagad, Rocket, paid online' },
  { id: 'CASH', label: 'Cash', icon: 'wallet', note: 'Pay at the counter when you collect' },
];

export default function CheckoutPage() {
  const { user, refreshUser } = useAuth();
  const { items, total, refresh } = useCart();
  const navigate = useNavigate();

  const [orderType, setOrderType] = useState('TAKEAWAY');
  const [paymentMethod, setPaymentMethod] = useState('CARD');
  // Which online methods the backend's active gateway supports (Stripe: card only).
  const [onlineMethods, setOnlineMethods] = useState(['CARD', 'MOBILE_BANKING']);
  const [tables, setTables] = useState([]);
  const [tableId, setTableId] = useState(null);
  const [notes, setNotes] = useState('');
  const [phoneDraft, setPhoneDraft] = useState('');
  // Set once the order is saved. If the payment page then fails to open, the same order is retried.
  const [pendingOrder, setPendingOrder] = useState(null);
  const [loadingTables, setLoadingTables] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    refresh().catch(() => {});
    api
      .tables()
      .then(setTables)
      .catch((err) => setError(err.message))
      .finally(() => setLoadingTables(false));
  }, [refresh]);

  useEffect(() => {
    api.paymentGateway().then((info) => setOnlineMethods(info.online_methods)).catch(() => {});
  }, []);

  const freeTables = useMemo(() => tables.filter((t) => t.status === 'AVAILABLE'), [tables]);
  const online = paymentMethod !== 'CASH';
  const hasPhone = Boolean(user?.phone);
  const locked = Boolean(pendingOrder);

  const summaryRows = pendingOrder
    ? pendingOrder.items.map((i) => ({ id: i.id, label: `${i.quantity} × ${i.food_name}`, amount: i.get_cost }))
    : items.map((i) => ({ id: i.id, label: `${i.quantity} × ${i.food_name}`, amount: i.total_price }));
  const grandTotal = pendingOrder ? pendingOrder.total_amount : total;

  const savePhone = async (e) => {
    e.preventDefault();
    setError('');
    const phone = normalizePhone(phoneDraft);
    if (!PHONE_PATTERN.test(phone)) {
      setError('Enter a valid phone number, for example 01712345678.');
      return;
    }
    try {
      await api.updateMe({ phone });
      await refreshUser();
      setPhoneDraft('');
    } catch (err) {
      setError(err.message);
    }
  };

  // 1. Save the order (only once). 2. Cash: wait at the counter. 3. Online: open the SSLCommerz page.
  // If step 3 fails, stay here with the reason and let the customer retry the same order.
  const submit = async () => {
    setError('');
    let order = pendingOrder;

    if (!order) {
      if (!items.length) return setError('Your cart is empty.');
      if (orderType === 'DINE_IN' && !tableId) return setError('Please choose a table for dine-in.');
      if (online && !hasPhone) return setError('Add your phone number first. Online payment needs it.');

      setSubmitting(true);
      const payload = { order_type: orderType, notes: notes.trim() };
      if (orderType === 'DINE_IN') payload.table = tableId;
      try {
        ({ order } = await api.placeOrder(payload));
      } catch (err) {
        setError(err.message);
        setSubmitting(false);
        return;
      }
      setPendingOrder(order);
      refresh().catch(() => {});
    } else {
      setSubmitting(true);
    }

    if (!online) {
      navigate(`/orders/${order.id}`, {
        state: { notice: `Order #${order.id} is saved. Please pay at the counter, and our staff will confirm it.` },
      });
      return;
    }

    try {
      const { gateway_url } = await api.createPayment(order.id);
      window.location.assign(gateway_url);
    } catch (err) {
      setSubmitting(false);
      setError(
        `Order #${order.id} is saved, but the payment page could not open: ${err.message} ` +
          'Press "Try payment again" to retry.'
      );
    }
  };

  if (loadingTables) return <Spinner label="Preparing checkout…" />;
  if (!items.length && !submitting && !pendingOrder) {
    return (
      <EmptyState icon="cart" title="Nothing to check out">
        <Link className="btn btn-primary" to="/menu">Go to menu</Link>
      </EmptyState>
    );
  }

  const buttonLabel = submitting
    ? 'Please wait…'
    : pendingOrder
      ? online
        ? 'Try payment again'
        : 'Confirm cash at counter'
      : online
        ? `Pay ${money(grandTotal)} securely`
        : `Place order · pay ${money(grandTotal)} at counter`;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Checkout</h1>
          <p>
            {locked
              ? `Order #${pendingOrder.id} is saved. Only the payment is left.`
              : 'Choose how you would like to receive your order and how you will pay.'}
          </p>
        </div>
      </div>

      <Alert>{error}</Alert>

      <div className="two-col">
        <div className="stack">
          <section className="card stack">
            <h3>Order type</h3>
            <div className="seg">
              <button type="button" disabled={locked} className={`seg-btn ${orderType === 'TAKEAWAY' ? 'active' : ''}`} onClick={() => setOrderType('TAKEAWAY')}>
                <Icon name="bag" size={18} /> Takeaway
              </button>
              <button type="button" disabled={locked} className={`seg-btn ${orderType === 'DINE_IN' ? 'active' : ''}`} onClick={() => setOrderType('DINE_IN')}>
                <Icon name="table" size={18} /> Dine in
              </button>
            </div>
          </section>

          {orderType === 'DINE_IN' && (
            <section className="card stack">
              <h3>Choose a table</h3>
              {freeTables.length === 0 ? (
                <p className="muted">No tables are free right now. Please choose takeaway instead.</p>
              ) : (
                <div className="table-grid">
                  {freeTables.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      disabled={locked}
                      className={`table-option ${tableId === t.id ? 'selected' : ''}`}
                      onClick={() => setTableId(t.id)}
                    >
                      <strong>Table {t.table_number}</strong>
                      <span>{t.seating_capacity} seats</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="card stack">
            <h3>Payment method</h3>
            <div className="method-grid">
              {PAYMENT_METHODS.filter(
                (m) => m.id === 'CASH' || onlineMethods.includes(m.id === 'MOBILE' ? 'MOBILE_BANKING' : m.id)
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`method-card${paymentMethod === m.id ? ' active' : ''}`}
                  onClick={() => setPaymentMethod(m.id)}
                >
                  <span className="method-title"><Icon name={m.icon} size={18} />{m.label}</span>
                  <span className="method-sub">{m.note}</span>
                </button>
              ))}
            </div>
            <p className="muted small">
              {online
                ? onlineMethods.includes('MOBILE_BANKING')
                ? "You will complete the payment on SSLCommerz's secure page, where you can pick your card or mobile wallet."
                : "You will complete the payment on Stripe's secure page, where you can pay by card."
                : 'Your order is saved now. Pay our staff at the counter when you collect it.'}
            </p>
          </section>

          {online && !hasPhone && (
            <Alert type="warn">
              <div>
                Online payment needs a phone number on your account.
                <form className="row phone-form" onSubmit={savePhone}>
                  <input
                    className="input"
                    placeholder="01XXXXXXXXX"
                    aria-label="Phone number"
                    value={phoneDraft}
                    onChange={(e) => setPhoneDraft(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn btn-sm">Save phone</button>
                </form>
              </div>
            </Alert>
          )}

          <section className="card">
            <Field label="Notes for the kitchen (optional)">
              <textarea
                className="textarea"
                disabled={locked}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. less spicy, no onions"
              />
            </Field>
          </section>
        </div>

        <aside className="card stack">
          <h3>Bill summary</h3>
          {summaryRows.map((row) => (
            <div className="summary-row" key={row.id}>
              <span>{row.label}</span>
              <span>{money(row.amount)}</span>
            </div>
          ))}
          <div className="summary-row summary-total">
            <span>Total</span>
            <span>{money(grandTotal)}</span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={submitting || (!locked && online && !hasPhone)}
            onClick={submit}
          >
            {buttonLabel}
          </button>
        </aside>
      </div>
    </>
  );
}
