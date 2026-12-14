import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { dateTime, money } from '../../lib/format';
import { dailySales, isToday } from '../../lib/reports';
import { Alert, EmptyState, Spinner, StatCard, StatusBadge } from '../../components/ui';
import BarChart from '../../components/BarChart';
import Icon from '../../components/Icon';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.dashboard(), api.categories(), api.orders(), api.payments()])
      .then(([dash, categories, orders, payments]) => setData({ dash, categories, orders, payments }))
      .catch((err) => setError(err.message));
  }, []);

  if (!data && !error) return <Spinner label="Loading dashboard…" />;
  if (!data) return <Alert>{error}</Alert>;

  const { dash, categories, orders, payments } = data;
  const todaysOrders = orders.filter((o) => isToday(o.created_at)).length;
  const weekSales = dailySales({ payments, days: 7 });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p>How the restaurant is doing right now.</p>
        </div>
        <Link to="/admin/reports" className="btn">
          <Icon name="trend" size={16} /> Sales report
        </Link>
      </div>

      <Alert>{error}</Alert>

      <div className="stats-grid">
        <StatCard icon="utensils" label="Total food items" value={dash.total_foods} />
        <StatCard icon="tag" label="Total categories" value={categories.length} />
        <StatCard icon="users" label="Total customers" value={dash.total_customers} />
        <StatCard icon="receipt" label="Total orders" value={dash.total_orders} />
        <StatCard icon="calendar" label="Today's orders" value={todaysOrders} />
        <StatCard icon="dollar" label="Total sales" value={money(dash.total_revenue)} />
        <StatCard icon="trend" label="Today's sales" value={money(dash.today_revenue)} />
        <StatCard icon="clock" label="Pending orders" value={dash.pending_orders} />
      </div>

      <div className="two-col">
        <section className="card">
          <div className="card-head">
            <h2>Sales, last 7 days</h2>
            <span className="muted small">Paid payments</span>
          </div>
          <BarChart data={weekSales} format={money} height={220} />
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Order status</h2>
          </div>
          <dl className="kv-list">
            <div className="kv-row"><dt><StatusBadge status="PENDING" /></dt><dd>{dash.pending_orders}</dd></div>
            <div className="kv-row"><dt><StatusBadge status="COMPLETED" /></dt><dd>{dash.completed_orders}</dd></div>
            <div className="kv-row"><dt><StatusBadge status="CANCELLED" /></dt><dd>{dash.cancelled_orders}</dd></div>
          </dl>
        </section>
      </div>

      <div className="section-head">
        <h2>Recent orders</h2>
      </div>

      {dash.recent_orders.length === 0 ? (
        <EmptyState icon="receipt" title="No orders yet">
          Orders placed by customers will appear here.
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th className="num">Total</th>
                <th>Status</th>
                <th>Placed</th>
              </tr>
            </thead>
            <tbody>
              {dash.recent_orders.map((o) => (
                <tr key={o.id}>
                  <td><Link to={`/orders/${o.id}`}><strong>#{o.id}</strong></Link></td>
                  <td>{o.customer}</td>
                  <td className="num">{money(o.total_amount)}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="small">{dateTime(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
