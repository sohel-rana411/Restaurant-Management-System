import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { TABLE_STATUSES, humanize } from '../../lib/format';
import { Alert, EmptyState, Field, Modal, Spinner, StatCard, StatusBadge } from '../../components/ui';
import Icon from '../../components/Icon';

export default function TablesAdminPage() {
  const [tables, setTables] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [modal, setModal] = useState(null); // null | 'new' | table
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      setTables(await api.tables());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn, message) => {
    setError('');
    setNotice('');
    try {
      await fn();
      if (message) setNotice(message);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const save = async (values) => {
    const payload = {
      table_number: values.table_number.trim(),
      seating_capacity: Number(values.seating_capacity),
    };
    if (values.id) await api.updateTable(values.id, payload);
    else await api.createTable(payload);
    setModal(null);
    setNotice(values.id ? 'Table updated' : 'Table added');
    await load();
  };

  if (!tables && !error) return <Spinner label="Loading tables…" />;

  const all = tables || [];
  const countOf = (status) => all.filter((t) => t.status === status).length;
  const visible = filter === 'ALL' ? all : all.filter((t) => t.status === filter);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Tables</h1>
          <p>Track which tables are free, reserved or occupied. Customers only see free tables.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
          <Icon name="plus" size={16} /> Add table
        </button>
      </div>

      <Alert>{error}</Alert>
      <Alert type="success">{notice}</Alert>

      <div className="stats-grid">
        <StatCard icon="table" label="All tables" value={all.length} />
        <StatCard icon="checkCircle" label="Available" value={countOf('AVAILABLE')} />
        <StatCard icon="clock" label="Reserved" value={countOf('RESERVED')} />
        <StatCard icon="coffee" label="Occupied" value={countOf('OCCUPIED')} />
      </div>

      <div className="chips" style={{ marginBottom: 18 }}>
        {['ALL', ...TABLE_STATUSES].map((s) => (
          <button key={s} type="button" className={`chip-btn${filter === s ? ' active' : ''}`} onClick={() => setFilter(s)}>
            {s === 'ALL' ? 'All' : humanize(s)}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState icon="table" title={all.length ? 'No tables in this status' : 'No tables yet'}>
          {all.length ? 'Choose another filter.' : 'Add your first table to enable dine-in orders.'}
        </EmptyState>
      ) : (
        <div className="cards-grid">
          {visible.map((t) => (
            <div className="card table-card" key={t.id}>
              <div className="row">
                <h3>Table {t.table_number}</h3>
                <span className="spacer" />
                <StatusBadge status={t.status} />
              </div>
              <span className="muted small">{t.seating_capacity} seats</span>
              <div className="row">
                <select
                  className="select select-sm"
                  style={{ maxWidth: 170 }}
                  aria-label={`Status for table ${t.table_number}`}
                  value={t.status}
                  onChange={(e) => run(() => api.updateTable(t.id, { status: e.target.value }), `Table ${t.table_number} set to ${humanize(e.target.value)}`)}
                >
                  {TABLE_STATUSES.map((s) => (
                    <option key={s} value={s}>{humanize(s)}</option>
                  ))}
                </select>
                <button type="button" className="btn btn-sm" onClick={() => setModal(t)}>Edit</button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    if (window.confirm(`Delete table ${t.table_number}?`)) run(() => api.deleteTable(t.id), 'Table deleted');
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <TableModal table={modal === 'new' ? null : modal} onSave={save} onClose={() => setModal(null)} />
      )}
    </>
  );
}

function TableModal({ table, onSave, onClose }) {
  const [form, setForm] = useState({
    id: table?.id,
    table_number: table?.table_number ?? '',
    seating_capacity: table?.seating_capacity ?? 4,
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
    <Modal title={form.id ? 'Edit table' : 'Add table'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Alert>{localError}</Alert>
        <div className="form-grid">
          <Field label="Table number">
            <input className="input" required placeholder="e.g. T-05" value={form.table_number} onChange={(e) => setForm({ ...form, table_number: e.target.value })} />
          </Field>
          <Field label="Seating capacity">
            <input className="input" type="number" min="1" required value={form.seating_capacity} onChange={(e) => setForm({ ...form, seating_capacity: e.target.value })} />
          </Field>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save table'}</button>
        </div>
      </form>
    </Modal>
  );
}
