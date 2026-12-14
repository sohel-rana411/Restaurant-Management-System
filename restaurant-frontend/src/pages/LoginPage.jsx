import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Alert, Brand, Field } from '../components/ui';

const homeFor = (role) => ({ ADMIN: '/admin', STAFF: '/admin/orders' }[role] || '/');

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const me = await login(form.email.trim(), form.password);
      navigate(location.state?.from || homeFor(me.role), { replace: true });
    } catch (err) {
      setError(err.status === 401 ? 'Wrong email or password.' : err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-brand"><Brand /></div>
      <div className="card">
        <h1>Welcome back</h1>
        <p className="muted" style={{ marginBottom: 18 }}>Log in to order, pay and track your food.</p>
        <Alert>{error}</Alert>
        <form className="stack" onSubmit={submit}>
          <Field label="Email">
            <input className="input" type="email" name="email" value={form.email} onChange={update} required autoComplete="email" />
          </Field>
          <Field label="Password">
            <input className="input" type="password" name="password" value={form.password} onChange={update} required autoComplete="current-password" />
          </Field>
          <button className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Logging in…' : 'Log in'}
          </button>
        </form>
        <p className="muted small" style={{ marginTop: 16 }}>
          New here? <Link to="/register" style={{ color: 'var(--brand-600)', fontWeight: 600 }}>Create an account</Link>
        </p>
      </div>
    </div>
  );
}
