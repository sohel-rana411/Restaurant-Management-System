import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import useAddToCart from '../hooks/useAddToCart';
import FoodCard from '../components/FoodCard';
import Icon from '../components/Icon';
import { Alert, EmptyState, Skeleton, Toast } from '../components/ui';

export default function MenuPage() {
  const [params, setParams] = useSearchParams();
  const activeCategory = params.get('category') || 'all';
  const { add, addingId, toast, error: addError, canAdd } = useAddToCart();

  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([api.foods(), api.categories()])
      .then(([foodList, categoryList]) => {
        setFoods(foodList);
        setCategories(categoryList.filter((c) => c.is_active));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const selectCategory = (id) => setParams(id === 'all' ? {} : { category: id }, { replace: true });

  const visibleFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return foods.filter(
      (f) =>
        (activeCategory === 'all' || String(f.category) === activeCategory) &&
        (!q || f.name.toLowerCase().includes(q))
    );
  }, [foods, activeCategory, search]);

  const activeName = categories.find((c) => String(c.id) === activeCategory)?.name;

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">Our menu</span>
          <h1>{activeName || 'Everything on the menu'}</h1>
          <p>
            {loading
              ? 'Loading dishes…'
              : `${visibleFoods.length} dish${visibleFoods.length === 1 ? '' : 'es'} available`}
          </p>
        </div>
      </div>

      <Alert>{error || addError}</Alert>

      <div className="menu-toolbar">
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            className={`tab${activeCategory === 'all' ? ' active' : ''}`}
            onClick={() => selectCategory('all')}
          >
            All dishes
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={activeCategory === String(c.id)}
              className={`tab${activeCategory === String(c.id) ? ' active' : ''}`}
              onClick={() => selectCategory(String(c.id))}
            >
              {c.name}
            </button>
          ))}
        </div>

        <label className="search-box">
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder="Search dishes"
            aria-label="Search dishes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      {loading ? (
        <div className="food-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div className="food-card skeleton-card" key={i}>
              <Skeleton className="sk-media" />
              <div className="food-body">
                <Skeleton className="sk-line w-40" />
                <Skeleton className="sk-line w-80" />
                <Skeleton className="sk-line w-60" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleFoods.length === 0 ? (
        <EmptyState title="No dishes match your search">
          Try another category or a different keyword.
        </EmptyState>
      ) : (
        <div className="food-grid">
          {visibleFoods.map((food) => (
            <FoodCard
              key={food.id}
              food={food}
              adding={addingId === food.id}
              onAdd={canAdd ? add : undefined}
            />
          ))}
        </div>
      )}

      {toast && <Toast message={toast} />}
    </>
  );
}
