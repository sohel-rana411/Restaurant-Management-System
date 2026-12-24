import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, mediaUrl } from '../../lib/api';
import { money } from '../../lib/format';
import { Alert, EmptyState, Field, Modal, Spinner } from '../../components/ui';
import Icon from '../../components/Icon';

const DELETE_BLOCKED =
  'Could not delete. This dish is part of existing orders or carts. Turn it off instead.';

export default function MenuAdminPage() {
  const [foods, setFoods] = useState(null);
  const [categories, setCategories] = useState([]);
  const [modal, setModal] = useState(null); // null | 'new' | food
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const [f, c] = await Promise.all([api.foods(), api.categories()]);
      setFoods(f);
      setCategories(c);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn, message, serverErrorText) => {
    setError('');
    setNotice('');
    try {
      await fn();
      if (message) setNotice(message);
      await load();
    } catch (err) {
      setError(err.status >= 500 && serverErrorText ? serverErrorText : err.message);
    }
  };

  // Dish errors throw. A failed photo upload is returned, so the modal can explain it
  // while the dish itself stays saved.
  const saveFood = async (values, imageFile) => {
    setError('');
    setNotice('');
    const payload = {
      name: values.name.trim(),
      description: values.description.trim(),
      category: Number(values.category),
      price: Number(values.price).toFixed(2),
      is_available: values.is_available,
    };
    const food = values.id ? await api.updateFood(values.id, payload) : await api.createFood(payload);

    let photoError = '';
    if (imageFile) {
      try {
        await api.uploadFoodImage(food.id, imageFile);
      } catch (err) {
        photoError = err.message;
      }
    }

    await load();
    if (!photoError) {
      setNotice(values.id ? 'Dish updated' : 'Dish added');
      setModal(null);
    }
    return { food, photoError };
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (foods || []).filter(
      (f) =>
        (categoryFilter === 'all' || String(f.category) === categoryFilter) &&
        (!q || f.name.toLowerCase().includes(q))
    );
  }, [foods, categoryFilter, search]);

  if (!foods && !error) return <Spinner label="Loading food items…" />;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Food items</h1>
          <p>Add dishes, set prices and choose what customers can order.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
          <Icon name="plus" size={16} /> Add dish
        </button>
      </div>

      <Alert>{error}</Alert>
      <Alert type="success">{notice}</Alert>

      <div className="toolbar-row">
        <div className="chips">
          <button type="button" className={`chip-btn${categoryFilter === 'all' ? ' active' : ''}`} onClick={() => setCategoryFilter('all')}>
            All
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`chip-btn${categoryFilter === String(c.id) ? ' active' : ''}`}
              onClick={() => setCategoryFilter(String(c.id))}
            >
              {c.name}
            </button>
          ))}
        </div>
        <label className="search-box">
          <Icon name="search" size={16} />
          <input type="search" placeholder="Search food items" aria-label="Search food items" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon="utensils" title={foods?.length ? 'No matching dishes' : 'No food items yet'}>
          {foods?.length ? 'Try another category or search term.' : 'Add your first dish to start taking orders.'}
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Dish</th>
                <th>Category</th>
                <th className="num">Price</th>
                <th>Availability</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((f) => {
                const image = mediaUrl(f.images?.[0]?.image);
                return (
                  <tr key={f.id}>
                    <td>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <div className="thumb">
                          <Icon name="utensils" size={20} />
                          {image && (
                            <img
                              src={
                                image.startsWith("http")
                                  ? image
                                  : `${import.meta.env.VITE_MEDIA_URL}${image}`
                              }
                              alt="Food"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          )}
                        </div>
                        <strong>{f.name}</strong>
                      </div>
                    </td>
                    <td>{f.category_name}</td>
                    <td className="num">{money(f.price)}</td>
                    <td>
                      <button type="button" className={`toggle ${f.is_available ? 'on' : ''}`} onClick={() => run(() => api.updateFood(f.id, { is_available: !f.is_available }), `${f.name} is now ${f.is_available ? 'off the menu' : 'available'}`)}>
                        {f.is_available ? 'Available' : 'Off'}
                      </button>
                    </td>
                    <td className="actions-col">
                      <button type="button" className="btn btn-sm" onClick={() => setModal(f)}>Edit</button>{' '}
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          if (window.confirm(`Delete "${f.name}"?`)) run(() => api.deleteFood(f.id), 'Dish deleted', DELETE_BLOCKED);
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <FoodModal
          food={modal === 'new' ? null : modal}
          categories={categories}
          onSave={saveFood}
          onClose={() => setModal(null)}
        />
      )}
    </>
  );
}

function FoodModal({ food, categories, onSave, onClose }) {
  const [form, setForm] = useState({
    id: food?.id,
    name: food?.name ?? '',
    description: food?.description ?? '',
    category: food?.category ?? categories.find((c) => c.is_active)?.id ?? '',
    price: food?.price ?? '',
    is_available: food?.is_available ?? true,
  });
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0); // remounts the file input to clear it
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState('');

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setLocalError('');
    if (!form.category) return setLocalError('Create an active category first.');
    setSaving(true);
    try {
      const { food: saved, photoError } = await onSave(form, file);
      if (photoError) {
        // Dish is saved: switch to edit mode so Save again does not create a duplicate.
        setForm((f) => ({ ...f, id: saved.id }));
        setFile(null);
        setFileKey((k) => k + 1);
        setLocalError(`Dish saved, but the photo upload failed: ${photoError}. Pick the photo again and press Save.`);
        setSaving(false);
      }
    } catch (err) {
      setLocalError(err.message);
      setSaving(false);
    }
  };

  const selectable = categories.filter((c) => c.is_active || c.id === form.category);

  return (
    <Modal title={form.id ? 'Edit food item' : 'Add food item'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Alert>{localError}</Alert>
        <div className="form-grid">
          <Field label="Name">
            <input className="input" required value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Price (৳)">
            <input className="input" type="number" min="0" step="0.01" required value={form.price} onChange={set('price')} />
          </Field>
          <Field label="Category">
            <select className="select" value={form.category} onChange={set('category')} required>
              {selectable.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Photo" hint="Adds a new photo to this dish">
            <input key={fileKey} className="input" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </Field>
          <Field label="Description" className="full">
            <textarea className="textarea" value={form.description} onChange={set('description')} />
          </Field>
          <label className="check-row full">
            <input type="checkbox" checked={form.is_available} onChange={set('is_available')} />
            Available for customers to order
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save food item'}</button>
        </div>
      </form>
    </Modal>
  );
}
