import Icon from './Icon';
import Logo from './Logo';
import { humanize } from '../lib/format';

export function BrandMark({ size = 34 }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size }}>
      <Icon name="utensils" size={Math.round(size * 0.5)} strokeWidth={2.2} />
    </span>
  );
}

export function Brand() {
  return <Logo />;
}

export function Spinner({ label }) {
  return (
    <div className="state" role="status">
      <span className="spinner" />
      {label && <span>{label}</span>}
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

const ALERT_ICON = { error: 'xCircle', success: 'checkCircle', warn: 'alert', info: 'alert' };

export function Alert({ type = 'error', children }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${type}`} role="alert">
      <Icon name={ALERT_ICON[type] || 'alert'} size={18} />
      <div>{children}</div>
    </div>
  );
}

export function StatusBadge({ status }) {
  if (!status) return null;
  return <span className={`badge s-${String(status).toLowerCase()}`}>{humanize(status)}</span>;
}

export function Field({ label, hint, className = '', children }) {
  return (
    <div className={`field ${className}`.trim()}>
      {label && <label>{label}</label>}
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function EmptyState({ icon = 'utensils', title, children }) {
  return (
    <div className="card empty">
      <div className="empty-icon">
        <Icon name={icon} size={24} />
      </div>
      <h3>{title}</h3>
      {children && <div className="empty-body">{children}</div>}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toast({ message }) {
  return (
    <div className="toast" role="status">
      <Icon name="checkCircle" size={18} />
      <span>{message}</span>
    </div>
  );
}

export function StatCard({ icon, label, value }) {
  return (
    <div className="stat">
      <div className="stat-head">
        <span className="stat-icon"><Icon name={icon} size={18} /></span>
        <span className="stat-label">{label}</span>
      </div>
      <div className="stat-value">{value}</div>
    </div>
  );
}
