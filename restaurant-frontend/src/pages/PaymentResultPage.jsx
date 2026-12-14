import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { Alert, Spinner } from '../components/ui';
import Icon from '../components/Icon';

const CHECK_EVERY_MS = 2000;
const MAX_CHECKS = 8;

// Backend redirects here as /payment/success?order_id=... or /payment/failed?order_id=...
// (cancel and fail both go to /payment/failed).
export default function PaymentResultPage({ mode }) {
  const [params] = useSearchParams();
  const orderId = params.get('order_id');

  const [bill, setBill] = useState(null);
  const [error, setError] = useState('');
  const [state, setState] = useState(() => {
    if (mode !== 'success') return 'failed';
    return orderId ? 'checking' : 'pending';
  });

  useEffect(() => {
    if (mode !== 'success' || !orderId) return undefined;

    let cancelled = false;
    let attempts = 0;
    let timer;

    // The backend verifies the payment before redirecting, but the IPN can arrive a
    // little later, so check a few times before showing "still processing".
    const check = async () => {
      try {
        const data = await api.bill(orderId);
        if (cancelled) return;
        setBill(data);
        if (data.payments?.some((p) => p.status === 'PAID')) {
          setState('paid');
          return;
        }
        attempts += 1;
        if (attempts >= MAX_CHECKS) {
          setState('pending');
          return;
        }
        timer = setTimeout(check, CHECK_EVERY_MS);
      } catch (err) {
        if (cancelled) return;
        setError(err.status === 401 ? 'Please log in to view this order.' : err.message);
        setState('error');
      }
    };

    check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, orderId]);

  return (
    <div className="card result">
      {state === 'checking' && <Spinner label="Confirming your payment…" />}

      {state === 'paid' && (
        <>
          <span className="result-icon success"><Icon name="checkCircle" size={30} /></span>
          <h1>Payment successful</h1>
          <p>Thank you. Order #{orderId} is confirmed.</p>
          <div className="summary-row summary-total result-amount">
            <span>Amount paid</span>
            <span>{money(bill?.total_amount)}</span>
          </div>
          <div className="result-actions">
            <Link className="btn btn-primary" to={`/orders/${orderId}`}>View order</Link>
            <Link className="btn" to="/menu">Back to menu</Link>
          </div>
        </>
      )}

      {state === 'failed' && (
        <>
          <span className="result-icon failed"><Icon name="xCircle" size={30} /></span>
          <h1>Payment not completed</h1>
          <p>The payment was cancelled or declined. Your order is still saved, so you can try again.</p>
          <div className="result-actions">
            {orderId ? (
              <Link className="btn btn-primary" to={`/orders/${orderId}`}>Pay again</Link>
            ) : (
              <Link className="btn btn-primary" to="/orders">My orders</Link>
            )}
            <Link className="btn" to="/menu">Back to menu</Link>
          </div>
        </>
      )}

      {state === 'pending' && (
        <>
          <span className="result-icon pending"><Icon name="clock" size={30} /></span>
          <h1>Still processing</h1>
          <p>We are waiting for the gateway to confirm the payment. Check My orders in a minute.</p>
          <div className="result-actions">
            <Link className="btn btn-primary" to="/orders">My orders</Link>
          </div>
        </>
      )}

      {state === 'error' && (
        <>
          <Alert>{error}</Alert>
          <div className="result-actions">
            <Link className="btn btn-primary" to="/login">Log in</Link>
          </div>
        </>
      )}
    </div>
  );
}
