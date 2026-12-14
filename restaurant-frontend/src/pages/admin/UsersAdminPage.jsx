import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { humanize, normalizePhone } from '../../lib/format';
import { Alert, EmptyState, Field, Modal, Spinner } from '../../components/ui';
import Icon from '../../components/Icon';

const ROLE_FILTERS = [
  { id: 'ALL', label: 'Everyone' },
  { id: 'CUSTOMER', label: 'Customers' },
  { id: 'STAFF', label: 'Staff' },
  { id: 'ADMIN', label: 'Admins' },
];

const DELETE_BLOCKED = 'Could not delete this user because they have orders. Disable the account instead.';

const fullName = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ') || '—';
const joined = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

export default function UsersAdminPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState(null);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null); // null | 'new' | user
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      setUsers(await api.users());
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
      first_name: values.first_name.trim(),
      last_name: values.last_name.trim(),
      email: values.email.trim(),
      phone: normalizePhone(values.phone || ''),
    };
    // Admin accounts keep their role; only Staff and Customer can be chosen.
    if (values.role === 'STAFF' || values.role === 'CUSTOMER') payload.role = values.role;
    if (values.password) payload.password = values.password;

    if (values.id) await api.updateUser(values.id, payload);
    else await api.createUser(payload);

    setModal(null);
    setNotice(values.id ? 'User details updated' : 'User created');
    await load();
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (users || []).filter(
      (u) =>
        (roleFilter === 'ALL' || u.role === roleFilter) &&
        (!q || [u.first_name, u.last_name, u.email, u.phone].some((v) => (v || '').toLowerCase().includes(q)))
    );
  }, [users, roleFilter, search]);

  if (!users && !error) return <Spinner label="Loading people…" />;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Customers and staff</h1>
          <p>Manage customer information, staff accounts and access.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
          <Icon name="plus" size={16} /> Add person
        </button>
      </div>

      <Alert>{error}</Alert>
      <Alert type="success">{notice}</Alert>

      <div className="toolbar-row">
        <div className="chips">
          {ROLE_FILTERS.map((r) => (
            <button key={r.id} type="button" className={`chip-btn${roleFilter === r.id ? ' active' : ''}`} onClick={() => setRoleFilter(r.id)}>
              {r.label}
            </button>
          ))}
        </div>
        <label className="search-box">
          <Icon name="search" size={16} />
          <input type="search" placeholder="Search name, email or phone" aria-label="Search people" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon="users" title="No one matches this view">Change the filter or search term.</EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Contact</th>
                <th>Role</th>
                <th>Access</th>
                <th>Joined</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((u) => {
                const isMe = u.id === me?.id;
                const isAdmin = u.role === 'ADMIN';
                return (
                  <tr key={u.id}>
                    <td>
                      <strong>{fullName(u)}</strong>
                      {isMe && <span className="muted small"> (you)</span>}
                    </td>
                    <td>
                      <div>{u.email}</div>
                      <div className="muted small">{u.phone || 'No phone'}</div>
                    </td>
                    <td>
                      {isAdmin ? (
                        <span className="badge">Admin</span>
                      ) : (
                        <select
                          className="select select-sm"
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          disabled={isMe}
                          onChange={(e) => run(() => api.updateUser(u.id, { role: e.target.value }), 'Role updated')}
                        >
                          <option value="CUSTOMER">Customer</option>
                          <option value="STAFF">Staff</option>
                        </select>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`toggle ${u.is_active ? 'on' : ''}`}
                        disabled={isMe}
                        onClick={() => run(() => api.updateUser(u.id, { is_active: !u.is_active }), `${u.email} ${u.is_active ? 'disabled' : 'enabled'}`)}
                      >
                        {u.is_active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="small">{joined(u.date_joined)}</td>
                    <td className="actions-col">
                      <button type="button" className="btn btn-sm" onClick={() => setModal(u)}>Edit</button>{' '}
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={isMe || isAdmin}
                        onClick={() => {
                          if (window.confirm(`Delete ${u.email}? This cannot be undone.`)) {
                            run(() => api.deleteUser(u.id), 'User deleted', DELETE_BLOCKED);
                          }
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
        <UserModal user={modal === 'new' ? null : modal} onSave={save} onClose={() => setModal(null)} />
      )}
    </>
  );
}

function UserModal({ user, onSave, onClose }) {
  const isNew = !user;
  const [form, setForm] = useState({
    id: user?.id,
    first_name: user?.first_name ?? '',
    last_name: user?.last_name ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    role: user?.role ?? 'CUSTOMER',
    password: '',
  });
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState('');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLocalError('');
    if (isNew && form.password.length < 8) return setLocalError('Password must be at least 8 characters.');
    setSaving(true);
    try {
      await onSave(form);
    } catch (err) {
      setLocalError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal title={isNew ? 'Add person' : 'Edit details'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Alert>{localError}</Alert>
        <div className="form-grid">
          <Field label="First name">
            <input className="input" value={form.first_name} onChange={set('first_name')} />
          </Field>
          <Field label="Last name">
            <input className="input" value={form.last_name} onChange={set('last_name')} />
          </Field>
          <Field label="Email" className="full">
            <input className="input" type="email" required value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Phone" hint="Customers need a phone number to pay online">
            <input className="input" value={form.phone} onChange={set('phone')} placeholder="01XXXXXXXXX" />
          </Field>
          <Field label="Role">
            {form.role === 'ADMIN' ? (
              <input className="input" value="Admin" disabled readOnly />
            ) : (
              <select className="select" value={form.role} onChange={set('role')}>
                <option value="CUSTOMER">Customer</option>
                <option value="STAFF">Staff</option>
              </select>
            )}
          </Field>
          <Field
            label={isNew ? 'Password' : 'New password'}
            hint={isNew ? 'At least 8 characters' : 'Leave blank to keep the current password'}
            className="full"
          >
            <input className="input" type="password" autoComplete="new-password" required={isNew} minLength={isNew ? 8 : undefined} value={form.password} onChange={set('password')} />
          </Field>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create' : 'Save changes'}</button>
        </div>
      </form>
    </Modal>
  );
}
