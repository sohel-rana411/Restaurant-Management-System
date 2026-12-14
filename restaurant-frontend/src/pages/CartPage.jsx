import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { money } from '../lib/format';
import { Alert, EmptyState, Spinner } from '../components/ui';

export default function CartPage() {
  const { items, total, itemCount, refresh, updateQuantity, removeItem } = useCart();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [busyItem, setBusyItem] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    refresh()
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [refresh]);

  const runOnItem = async (itemId, action) => {
    setBusyItem(itemId);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyItem(null);
    }
  };

  if (loading) return <Spinner label="Loading your cart…" />;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Your cart</h1>
          <p className="muted">{itemCount} item(s)</p>
        </div>
      </div>
      <Alert>{error}</Alert>

      {items.length === 0 ? (
        <EmptyState icon="cart" title="Your cart is empty">
          <Link className="btn btn-primary" to="/menu">Browse the menu</Link>
        </EmptyState>
      ) : (
        <div className="two-col">
          <div className="card">
            {items.map((item) => (
              <div className="cart-item" key={item.id}>
                <div className="stack" style={{ gap: 2, flex: 1, minWidth: 140 }}>
                  <strong>{item.food_name}</strong>
                  <span className="muted small">{money(item.food_price)} each</span>
                </div>
                <div className="qty">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={busyItem === item.id || item.quantity <= 1}
                    onClick={() => runOnItem(item.id, () => updateQuantity(item.id, item.quantity - 1))}
                  >
                    −
                  </button>
                  <span>{item.quantity}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={busyItem === item.id}
                    onClick={() => runOnItem(item.id, () => updateQuantity(item.id, item.quantity + 1))}
                  >
                    +
                  </button>
                </div>
                <strong style={{ minWidth: 90, textAlign: 'right' }}>{money(item.total_price)}</strong>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={busyItem === item.id}
                  onClick={() => runOnItem(item.id, () => removeItem(item.id))}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <aside className="card stack">
            <h3>Summary</h3>
            <div className="summary-row">
              <span>Items</span>
              <span>{itemCount}</span>
            </div>
            <div className="summary-row summary-total">
              <span>Total</span>
              <span>{money(total)}</span>
            </div>
            <button type="button" className="btn btn-primary btn-block" onClick={() => navigate('/checkout')}>
              Checkout
            </button>
          </aside>
        </div>
      )}
    </>
  );
}
