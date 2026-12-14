import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { humanize, money, normalizePhone, PHONE_PATTERN } from '../lib/format';
import { summarizeCustomerOrders } from '../lib/reports';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';
import { Alert, Field, Spinner, StatCard } from '../components/ui';

export default function ProfilePage() {
  const { user, logout, isCustomer, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!isCustomer) return;
    api.orders().then(setOrders).catch((err) => setError(err.message));
  }, [isCustomer]);

  useEffect(() => {
    if (user && !form) {
      setForm({ first_name: user.first_name || '', last_name: user.last_name || '', phone: user.phone || '' });
    }
  }, [user, form]);

  if (!user || !form) return <Spinner />;

  const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Your profile';
  const initials = ((user.first_name?.[0] || user.email?.[0] || '?') + (user.last_name?.[0] || '')).toUpperCase();
  const summary = orders ? summarizeCustomerOrders(orders) : null;

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const phone = normalizePhone(form.phone);
    if (phone && !PHONE_PATTERN.test(phone)) {
      setError('Enter a valid phone number, for example 01712345678.');
      return;
    }
    setSaving(true);
    try {
      await api.updateMe({ first_name: form.first_name.trim(), last_name: form.last_name.trim(), phone });
      await refreshUser();
      setNotice('Your details are saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My profile</h1>
          <p>Your account details and activity.</p>
        </div>
      </div>

      <div className="card profile-head">
        <span className="profile-avatar">{initials}</span>
        <div className="profile-id">
          <h2>{fullName}</h2>
          <p className="muted">{user.email}</p>
          <span className="badge">{humanize(user.role)}</span>
        </div>
        <span className="spacer" />
        <button type="button" className="btn" onClick={handleLogout}>
          <Icon name="logout" size={16} /> Log out
        </button>
      </div>

      <Alert>{error}</Alert>
      {notice && <Alert type="success">{notice}</Alert>}

      {isCustomer && (
        <div className="stats-grid stats-3">
          <StatCard icon="receipt" label="Total orders" value={summary?.total ?? '—'} />
          <StatCard icon="clock" label="In progress" value={summary?.active ?? '—'} />
          <StatCard icon="dollar" label="Total spent" value={summary ? money(summary.spent) : '—'} />
        </div>
      )}

      <div className="two-col">
        <section className="card">
          <div className="card-head">
            <h2>Personal details</h2>
          </div>
          <form className="stack" onSubmit={save}>
            <div className="form-grid">
              <Field label="First name">
                <input className="input" value={form.first_name} onChange={setField('first_name')} />
              </Field>
              <Field label="Last name">
                <input className="input" value={form.last_name} onChange={setField('last_name')} />
              </Field>
              <Field label="Phone" hint="Needed for online payment" className="full">
                <input className="input" value={form.phone} onChange={setField('phone')} placeholder="01XXXXXXXXX" />
              </Field>
            </div>
            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
          <dl className="kv-list" style={{ marginTop: 18 }}>
            <div className="kv-row"><dt>Email</dt><dd>{user.email}</dd></div>
            <div className="kv-row"><dt>Account type</dt><dd>{humanize(user.role)}</dd></div>
          </dl>
        </section>

        <section className="card stack">
          <div className="card-head">
            <h2>Quick links</h2>
          </div>
          {isCustomer ? (
            <>
              <Link to="/orders" className="quick-link"><Icon name="receipt" size={18} /> My orders <Icon name="chevron" size={14} /></Link>
              <Link to="/menu" className="quick-link"><Icon name="utensils" size={18} /> Browse the menu <Icon name="chevron" size={14} /></Link>
              <Link to="/cart" className="quick-link"><Icon name="cart" size={18} /> View my cart <Icon name="chevron" size={14} /></Link>
            </>
          ) : (
            <Link to="/admin/orders" className="quick-link"><Icon name="kitchen" size={18} /> Kitchen orders <Icon name="chevron" size={14} /></Link>
          )}
        </section>
      </div>
    </>
  );
}
