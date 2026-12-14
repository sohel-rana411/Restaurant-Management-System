import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { dateTime, humanize, methodLabel, money } from '../../lib/format';
import { Alert, EmptyState, Spinner, StatCard, StatusBadge } from '../../components/ui';
import Icon from '../../components/Icon';

const FILTERS = ['ALL', 'PAID', 'PENDING', 'FAILED', 'CANCELLED'];

export default function PaymentsAdminPage() {
  const [payments, setPayments] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setPayments(await api.payments());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!payments && !error) return <Spinner label="Loading payments…" />;

  const all = payments || [];
  const collected = all.filter((p) => p.status === 'PAID').reduce((sum, p) => sum + Number(p.amount), 0);
  const countOf = (status) => all.filter((p) => p.status === status).length;

  const q = query.trim().toLowerCase();
  const visible = all.filter(
    (p) =>
      (filter === 'ALL' || p.status === filter) &&
      (!q || String(p.order_id).includes(q) || (p.transaction_id || '').toLowerCase().includes(q))
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Payments</h1>
          <p>Every payment attempt, with its gateway reference.</p>
        </div>
        <button type="button" className="btn" onClick={load}>
          <Icon name="refresh" size={16} /> Refresh
        </button>
      </div>

      <Alert>{error}</Alert>

      <div className="stats-grid stats-3">
        <StatCard icon="dollar" label="Collected" value={money(collected)} />
        <StatCard icon="checkCircle" label="Paid payments" value={countOf('PAID')} />
        <StatCard icon="clock" label="Pending" value={countOf('PENDING')} />
      </div>

      <div className="toolbar-row">
        <div className="chips">
          {FILTERS.map((f) => (
            <button key={f} type="button" className={`chip-btn${filter === f ? ' active' : ''}`} onClick={() => setFilter(f)}>
              {f === 'ALL' ? 'All' : humanize(f)}
            </button>
          ))}
        </div>
        <label className="search-box">
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder="Search order # or transaction ID"
            aria-label="Search payments"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon="wallet" title="No payments found">
          Payments appear here after customers pay for an order.
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Order</th>
                <th>Method</th>
                <th>Channel</th>
                <th className="num">Amount</th>
                <th>Status</th>
                <th>Transaction</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.id}>
                  <td className="small">{dateTime(p.created_at)}</td>
                  <td><Link to={`/orders/${p.order_id}`}><strong>#{p.order_id}</strong></Link></td>
                  <td>{methodLabel(p.method)}</td>
                  <td>{p.payment_channel || '—'}</td>
                  <td className="num">{money(p.amount)}</td>
                  <td>
                    <StatusBadge status={p.status} />
                    {p.refund_required && <span className="badge s-cancelled" style={{ marginLeft: 6 }}>Refund needed</span>}
                  </td>
                  <td className="mono">{p.transaction_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
