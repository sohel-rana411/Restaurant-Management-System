export const money = (value) =>
  `৳${Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const dateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

export const humanize = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

// Steps shown on the order progress bar.
export const ORDER_FLOW = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'];

// Mirrors UpdateOrderStatusView.allowed_transitions in orders/views.py
export const NEXT_ORDER_STATUSES = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY'],
  READY: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export const TABLE_STATUSES = ['AVAILABLE', 'RESERVED', 'OCCUPIED'];

// Same rule as accounts.User.phone validator
export const PHONE_PATTERN = /^\+?[0-9]{7,15}$/;
export const normalizePhone = (value) => value.replace(/[\s-]/g, '');

export const methodLabel = (method) =>
  ({ SSLCOMMERZ: 'Online (SSLCommerz)', CASH: 'Cash', CARD: 'Card', MOBILE_BANKING: 'Mobile banking' }[method]) ||
  humanize(method);
