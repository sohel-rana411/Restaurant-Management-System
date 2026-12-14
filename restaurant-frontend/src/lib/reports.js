// Pure helpers that turn raw orders/payments into report figures.
// days = 7 | 30 for a window, 0 for all time.
const DAY_MS = 24 * 60 * 60 * 1000;

export const RANGES = [
  { label: '7 days', value: 7 },
  { label: '30 days', value: 30 },
  { label: 'All time', value: 0 },
];

export const dayKey = (value) => {
  const d = new Date(value);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

export const isToday = (value) => dayKey(value) === dayKey(new Date());

export const inRange = (value, days) => {
  if (!days) return true;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setTime(start.getTime() - (days - 1) * DAY_MS);
  return new Date(value) >= start;
};

const sumAmounts = (rows) => rows.reduce((total, row) => total + Number(row.amount), 0);

export function summarizeSales({ orders, payments, days }) {
  const paid = payments.filter((p) => p.status === 'PAID' && inRange(p.created_at, days));
  const periodOrders = orders.filter((o) => inRange(o.created_at, days));
  const totalSales = sumAmounts(paid);

  return {
    totalSales,
    paidCount: paid.length,
    orderCount: periodOrders.filter((o) => o.status !== 'CANCELLED').length,
    cancelledCount: periodOrders.filter((o) => o.status === 'CANCELLED').length,
    averageOrder: paid.length ? totalSales / paid.length : 0,
  };
}

// One bucket per day in the window (30 days for "all time"), oldest first.
export function dailySales({ payments, days }) {
  const span = days || 30;
  const buckets = new Map();
  for (let i = span - 1; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * DAY_MS);
    buckets.set(dayKey(d), {
      label: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      value: 0,
    });
  }
  payments.forEach((p) => {
    const bucket = p.status === 'PAID' ? buckets.get(dayKey(p.created_at)) : undefined;
    if (bucket) bucket.value += Number(p.amount);
  });
  return [...buckets.values()];
}

export function methodBreakdown({ payments, days }) {
  const totals = new Map();
  payments
    .filter((p) => p.status === 'PAID' && inRange(p.created_at, days))
    .forEach((p) => totals.set(p.method, (totals.get(p.method) || 0) + Number(p.amount)));

  const grand = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([method, amount]) => ({ method, amount, share: grand ? amount / grand : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export function topItems({ orders, days, limit = 10 }) {
  const map = new Map();
  orders
    .filter((o) => o.status !== 'CANCELLED' && inRange(o.created_at, days))
    .forEach((o) => {
      o.items.forEach((item) => {
        const row = map.get(item.food_name) || { name: item.food_name, quantity: 0, revenue: 0 };
        row.quantity += item.quantity;
        row.revenue += Number(item.get_cost ?? (item.unit_price || 0) * item.quantity);
        map.set(item.food_name, row);
      });
    });

  return [...map.values()]
    .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
    .slice(0, limit);
}

export function summarizeCustomerOrders(orders) {
  const ACTIVE = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY'];
  const completed = orders.filter((o) => o.status === 'COMPLETED');
  return {
    total: orders.length,
    active: orders.filter((o) => ACTIVE.includes(o.status)).length,
    completed: completed.length,
    spent: completed.reduce((sum, o) => sum + Number(o.total_amount), 0),
  };
}
