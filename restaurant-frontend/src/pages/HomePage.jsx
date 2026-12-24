import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { BRAND } from '../config/brand';
import { useAuth } from '../context/AuthContext';
import useAddToCart from '../hooks/useAddToCart';
import FoodCard from '../components/FoodCard';
import Icon from '../components/Icon';
import { LogoMark } from '../components/Logo';
import { Alert, EmptyState, Skeleton, Toast } from '../components/ui';

const FEATURES = [
  { icon: 'leaf', title: 'Fresh ingredients', text: 'Prepared daily from carefully chosen ingredients.' },
  { icon: 'bag', title: 'Takeaway or dine-in', text: 'Collect your order or enjoy it at a reserved table.' },
  { icon: 'lock', title: 'Secure payment', text: 'Pay by card or mobile banking through SSLCommerz.' },
];

const STEPS = [
  { icon: 'utensils', title: 'Choose your dishes', text: 'Browse the menu and add your favourites to the cart.' },
  { icon: 'card', title: 'Pay securely', text: 'Complete payment on the secure gateway page.' },
  { icon: 'receipt', title: 'Track your order', text: 'Follow every step until your food is ready.' },
];

export default function HomePage() {
  const { user } = useAuth();
  const { add, addingId, toast, error: addError, canAdd } = useAddToCart();
  const [foods, setFoods] = useState(null);
  const [categories, setCategories] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.foods(), api.categories()])
      .then(([foodList, categoryList]) => {
        setFoods(foodList);
        setCategories(categoryList.filter((c) => c.is_active));
      })
      .catch((err) => setError(err.message));
  }, []);

  const featured = (foods || []).filter((f) => f.is_available).slice(0, 4);

  return (
    <>
      <section className="home-hero">
        <div className="home-copy">
          <span className="eyebrow">Home-style cooking</span>
          <h1>z
            Taste of home, <em>served with love.</em>
          </h1>
          <p>{BRAND.description}</p>
          <div className="row">
            <Link to="/menu" className="btn btn-primary btn-lg">
              Explore the menu
              <Icon name="arrowRight" size={16} />
            </Link>
            {user ? (
              <Link to="/orders" className="btn btn-lg">Track my order</Link>
            ) : (
              <Link to="/register" className="btn btn-lg">Create an account</Link>
            )}
          </div>
        </div>

        <div className="home-visual" aria-hidden="true">
          <span className="visual-ring visual-ring-1" />
          <span className="visual-ring visual-ring-2" />
          <LogoMark size={150} />
          <span className="float-chip chip-a"><Icon name="leaf" size={16} /> Fresh daily</span>
          <span className="float-chip chip-b"><Icon name="flame" size={16} /> Hot and ready</span>
          <span className="float-chip chip-c"><Icon name="shield" size={16} /> Secure payment</span>
        </div>
      </section>

      <section className="section">
        <div className="section-title">
          <div>
            <h2>Browse by category</h2>
            <p>Find exactly what you are craving.</p>
          </div>
          <Link to="/menu" className="link-arrow">
            View all <Icon name="arrowRight" size={14} />
          </Link>
        </div>

        {!categories && !error ? (
          <div className="cat-grid">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="sk-cat" />)}
          </div>
        ) : categories?.length ? (
          <div className="cat-grid">
            {categories.map((c) => (
              <Link key={c.id} to={`/menu?category=${c.id}`} className="cat-card">
                <span className="cat-icon"><Icon name="tag" size={20} /></span>
                <span className="cat-name">{c.name}</span>
                {c.description && <span className="cat-desc">{c.description}</span>}
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState icon="tag" title="Categories coming soon" />
        )}
      </section>

      <section className="section">
        <div className="section-title">
          <div>
            <h2>Popular right now</h2>
            <p>Guest favourites that are available today.</p>
          </div>
          <Link to="/menu" className="link-arrow">
            Full menu <Icon name="arrowRight" size={14} />
          </Link>
        </div>

        <Alert>{error || addError}</Alert>

        {!foods && !error ? (
          <div className="food-grid">
            {Array.from({ length: 4 }).map((_, i) => (
              <div className="food-card skeleton-card" key={i}>
                <Skeleton className="sk-media" />
                <div className="food-body">
                  <Skeleton className="sk-line w-40" />
                  <Skeleton className="sk-line w-80" />
                </div>
              </div>
            ))}
          </div>
        ) : featured.length === 0 ? (
          <EmptyState title="No dishes available right now">
            Check back soon. Our kitchen is preparing new dishes.
          </EmptyState>
        ) : (
          <div className="food-grid">
            {featured.map((food) => (
              <FoodCard
                key={food.id}
                food={food}
                adding={addingId === food.id}
                onAdd={canAdd ? add : undefined}
              />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="features">
          {FEATURES.map((f) => (
            <div className="feature" key={f.title}>
              <span className="feature-icon"><Icon name={f.icon} size={20} /></span>
              <div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-title">
          <div>
            <h2>How ordering works</h2>
            <p>Three simple steps from menu to meal.</p>
          </div>
        </div>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li className="step-card" key={s.title}>
              <span className="step-num">{i + 1}</span>
              <Icon name={s.icon} size={22} />
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="cta-band">
        <div>
          <h2>Hungry already?</h2>
          <p>Your next meal is only a few taps away.</p>
        </div>
        <Link to="/menu" className="btn btn-light btn-lg">Order now</Link>
      </section>

      {toast && <Toast message={toast} />}
    </>
  );
}
