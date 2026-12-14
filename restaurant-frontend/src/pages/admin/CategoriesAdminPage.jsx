import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { dateTime } from '../../lib/format';
import { Alert, EmptyState, Field, Modal, Spinner } from '../../components/ui';
import Icon from '../../components/Icon';

export default function CategoriesAdminPage() {
  const [categories, setCategories] = useState(null);
  const [foods, setFoods] = useState([]);
  const [modal, setModal] = useState(null); // null | 'new' | category
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const [c, f] = await Promise.all([api.categories(), api.foods()]);
      setCategories(c);
      setFoods(f);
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

  const save = async (values) => {
    const payload = {
      name: values.name.trim(),
      description: values.description.trim(),
      is_active: values.is_active,
    };
    if (values.id) await api.updateCategory(values.id, payload);
    else await api.createCategory(payload);
    setModal(null);
    setNotice(values.id ? 'Category updated' : 'Category added');
    await load();
  };

  const toggle = (cat) =>
    run(
      () => api.updateCategory(cat.id, { is_active: !cat.is_active }),
      `${cat.name} is now ${cat.is_active ? 'hidden from customers' : 'visible to customers'}`
    );

  const remove = (cat) => {
    if (!window.confirm(`Delete the category "${cat.name}"?`)) return;
    run(
      () => api.deleteCategory(cat.id),
      'Category deleted',
      'Could not delete. This category still has dishes. Move or delete them first, or hide the category.'
    );
  };

  if (!categories && !error) return <Spinner label="Loading categories…" />;

  const dishCount = (id) => foods.filter((f) => f.category === id).length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Categories</h1>
          <p>Group dishes into sections such as Pizza, Burger and Drinks.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
          <Icon name="plus" size={16} /> New category
        </button>
      </div>

      <Alert>{error}</Alert>
      <Alert type="success">{notice}</Alert>

      {!categories?.length ? (
        <EmptyState icon="tag" title="No categories yet">
          Create your first category to start building the menu.
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th className="num">Dishes</th>
                <th>Visibility</th>
                <th>Updated</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.name}</strong>
                    <div className="muted small">{c.description || 'No description'}</div>
                  </td>
                  <td className="num">{dishCount(c.id)}</td>
                  <td>
                    <button type="button" className={`toggle ${c.is_active ? 'on' : ''}`} onClick={() => toggle(c)}>
                      {c.is_active ? 'Visible' : 'Hidden'}
                    </button>
                  </td>
                  <td className="small">{dateTime(c.updated_at)}</td>
                  <td className="actions-col">
                    <button type="button" className="btn btn-sm" onClick={() => setModal(c)}>Edit</button>{' '}
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(c)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <CategoryModal
          category={modal === 'new' ? null : modal}
          onSave={save}
          onClose={() => setModal(null)}
        />
      )}
    </>
  );
}

function CategoryModal({ category, onSave, onClose }) {
  const [form, setForm] = useState({
    id: category?.id,
    name: category?.name ?? '',
    description: category?.description ?? '',
    is_active: category?.is_active ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setLocalError('');
    try {
      await onSave(form);
    } catch (err) {
      setLocalError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal title={form.id ? 'Edit category' : 'New category'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Alert>{localError}</Alert>
        <Field label="Name">
          <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Description">
          <textarea className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <label className="check-row">
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
          Visible to customers
        </label>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save category'}</button>
        </div>
      </form>
    </Modal>
  );
}
