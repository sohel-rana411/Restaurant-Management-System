import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, mediaUrl } from '../lib/api';
import { money } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import useAddToCart from '../hooks/useAddToCart';
import Icon from '../components/Icon';
import { Alert, Skeleton, Toast } from '../components/ui';

export default function FoodDetailPage() {
  const { id } = useParams();
  const { user, isCustomer } = useAuth();
  const { add, addingId, toast, error: addError, canAdd } = useAddToCart();

  const [food, setFood] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setQuantity(1);
    api
      .food(id)
      .then((data) => active && setFood(data))
      .catch((err) => {
        if (active) setError(err.status === 404 ? 'This dish could not be found or is unavailable.' : err.message);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="detail-grid">
        <Skeleton className="detail-media" />
        <div className="card detail-info">
          <Skeleton className="sk-line w-40" />
          <Skeleton className="sk-line w-80" />
          <Skeleton className="sk-line w-60" />
        </div>
      </div>
    );
  }

  if (error || !food) {
    return (
      <div className="stack">
        <Alert>{error || 'Dish not found.'}</Alert>
        <div>
          <Link to="/menu" className="btn"><Icon name="arrowLeft" size={16} /> Back to menu</Link>
        </div>
      </div>
    );
  }

  const image = mediaUrl(food.images?.[0]?.image);
  const total = Number(food.price) * quantity;

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/menu">Menu</Link>
        <Icon name="chevron" size={14} />
        <Link to={`/menu?category=${food.category}`}>{food.category_name}</Link>
        <Icon name="chevron" size={14} />
        <span>{food.name}</span>
      </nav>

      <Alert>{addError}</Alert>

      <div className="detail-grid">
        <div className="food-media detail-media">
          <div className="food-placeholder" aria-hidden="true">
            <Icon name="utensils" size={64} strokeWidth={1.4} />
          </div>
          {image && (
            <img
              src={
                image.startsWith("http")
                  ? image
                  : `${import.meta.env.VITE_MEDIA_URL}${image}`
              }
              alt="Food"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          )}
        </div>

        <div className="card detail-info">
          <span className="tag">{food.category_name}</span>
          <h1 className="detail-name">{food.name}</h1>
          <p className="detail-desc">{food.description || 'Freshly prepared to order.'}</p>

          <div className="detail-meta">
            <span className="price-xl">{money(food.price)}</span>
            <span className={`avail ${food.is_available ? 'avail-yes' : 'avail-no'}`}>
              {food.is_available ? 'Available' : 'Sold out'}
            </span>
          </div>

          {!canAdd && (
            <div className="note-box">
              <Icon name="user" size={16} />
              <span>Ordering is done from customer accounts.</span>
            </div>
          )}

          {canAdd && food.is_available && (
            <div className="detail-actions">
              <div className="qty qty-lg">
                <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
                  −
                </button>
                <span>{quantity}</span>
                <button type="button" aria-label="Increase quantity" disabled={quantity >= 20} onClick={() => setQuantity((q) => Math.min(20, q + 1))}>
                  +
                </button>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                disabled={addingId === food.id}
                onClick={() => add(food, quantity)}
              >
                <Icon name="cart" size={18} />
                {addingId === food.id ? 'Adding…' : `Add to cart · ${money(total)}`}
              </button>
            </div>
          )}

          {canAdd && !food.is_available && (
            <div className="note-box">
              <Icon name="alert" size={16} />
              <span>This dish is sold out right now. Please check back later.</span>
            </div>
          )}

          {!user && food.is_available && (
            <p className="small muted">You will be asked to log in before adding this dish to your cart.</p>
          )}
          {isCustomer && <Link to="/cart" className="link-arrow">Go to cart <Icon name="arrowRight" size={14} /></Link>}
        </div>
      </div>

      {toast && <Toast message={toast} />}
    </>
  );
}
