import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { methodLabel, money } from '../../lib/format';
import { RANGES, dailySales, methodBreakdown, summarizeSales, topItems } from '../../lib/reports';
import { Alert, EmptyState, Spinner, StatCard } from '../../components/ui';
import BarChart from '../../components/BarChart';

export default function ReportsPage() {
  const [orders, setOrders] = useState(null);
  const [payments, setPayments] = useState(null);
  const [days, setDays] = useState(30);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.orders(), api.payments()])
      .then(([o, p]) => {
        setOrders(o);
        setPayments(p);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (!orders || !payments) {
    return error ? <Alert>{error}</Alert> : <Spinner label="Crunching the numbers…" />;
  }

  const summary = summarizeSales({ orders, payments, days });
  const series = dailySales({ payments, days });
  const methods = methodBreakdown({ payments, days });
  const best = topItems({ orders, days });
  const rangeText = days ? `Last ${days} days` : 'Last 30 days (chart)';

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Sales report</h1>
          <p>Paid sales, order volume and best-selling dishes.</p>
        </div>
        <div className="chips">
          {RANGES.map((r) => (
            <button
              key={r.value}
              type="button"
              className={`chip-btn${days === r.value ? ' active' : ''}`}
              onClick={() => setDays(r.value)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <Alert>{error}</Alert>

      <div className="stats-grid">
        <StatCard icon="dollar" label="Paid sales" value={money(summary.totalSales)} />
        <StatCard icon="receipt" label="Orders" value={summary.orderCount} />
        <StatCard icon="trend" label="Average order" value={money(summary.averageOrder)} />
        <StatCard icon="ban" label="Cancelled orders" value={summary.cancelledCount} />
      </div>

      <div className="two-col">
        <section className="card">
          <div className="card-head">
            <h2>Daily sales</h2>
            <span className="muted small">{rangeText}</span>
          </div>
          <BarChart data={series} format={money} height={240} />
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Payment methods</h2>
          </div>
          {methods.length === 0 ? (
            <p className="muted">No paid payments in this period.</p>
          ) : (
            methods.map((m) => (
              <div className="share-row" key={m.method}>
                <div className="share-top">
                  <span>{methodLabel(m.method)}</span>
                  <strong>{money(m.amount)}</strong>
                </div>
                <div className="share-track">
                  <div className="share-bar" style={{ width: `${Math.round(m.share * 100)}%` }} />
                </div>
              </div>
            ))
          )}
        </section>
      </div>

      <section className="section-head">
        <h2>Best sellers</h2>
      </section>

      {best.length === 0 ? (
        <EmptyState icon="utensils" title="No sales in this period" />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Dish</th>
                <th className="num">Quantity sold</th>
                <th className="num">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {best.map((row, i) => (
                <tr key={row.name}>
                  <td className="muted">{i + 1}</td>
                  <td><strong>{row.name}</strong></td>
                  <td className="num">{row.quantity}</td>
                  <td className="num">{money(row.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="muted small" style={{ marginTop: 16 }}>
        Figures are calculated from your orders and payments. Cancelled orders are left out of sales and dish totals.
      </p>
    </>
  );
}
