import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Alert, Brand, Field } from '../components/ui';
import { PHONE_PATTERN, normalizePhone } from '../lib/format';

const EMPTY = { first_name: '', last_name: '', email: '', phone: '', password: '', password2: '' };

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');

    const phone = normalizePhone(form.phone);
    if (!PHONE_PATTERN.test(phone)) return setError('Enter a valid phone number, e.g. 01712345678.');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (form.password !== form.password2) return setError('Passwords do not match.');

    setSubmitting(true);
    try {
      // Phone is required here because online payment needs it (payments/views.py).
      await register({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        phone,
        password: form.password,
        password2: form.password2,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrap" style={{ maxWidth: 520 }}>
      <div className="auth-brand"><Brand /></div>
      <div className="card">
        <h1>Create your account</h1>
        <p className="muted" style={{ marginBottom: 18 }}>It takes less than a minute.</p>
        <Alert>{error}</Alert>
        <form className="stack" onSubmit={submit}>
          <div className="form-grid">
            <Field label="First name">
              <input className="input" name="first_name" value={form.first_name} onChange={update} required />
            </Field>
            <Field label="Last name">
              <input className="input" name="last_name" value={form.last_name} onChange={update} />
            </Field>
          </div>
          <Field label="Email">
            <input className="input" type="email" name="email" value={form.email} onChange={update} required />
          </Field>
          <Field label="Phone" hint="Used for payment. Format: 01XXXXXXXXX or +8801XXXXXXXXX">
            <input className="input" name="phone" value={form.phone} onChange={update} required />
          </Field>
          <div className="form-grid">
            <Field label="Password" hint="At least 8 characters">
              <input className="input" type="password" name="password" value={form.password} onChange={update} required autoComplete="new-password" />
            </Field>
            <Field label="Confirm password">
              <input className="input" type="password" name="password2" value={form.password2} onChange={update} required autoComplete="new-password" />
            </Field>
          </div>
          <button className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Sign up'}
          </button>
        </form>
        <p className="muted small" style={{ marginTop: 16 }}>
          Already have an account? <Link to="/login" style={{ color: 'var(--brand-600)', fontWeight: 600 }}>Log in</Link>
        </p>
      </div>
    </div>
  );
}
