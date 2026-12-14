# Restaurant Frontend (React + Vite)

Customer app, staff kitchen view and admin panel for the Django backend in `backend/`.

## Run it

```bash
cd restaurant-frontend
npm install
npm run dev
```

Open http://localhost:5173

Requirements: Node.js 18+ and the Django backend running on `http://127.0.0.1:8000`.

## Payments (SSLCommerz)

SSLCommerz calls the backend back after payment, so the backend must be reachable from the internet.

1. Start ngrok: `ngrok http 8000`
2. Put the ngrok URL in `restaurant-frontend/.env`:
   `API_PROXY_TARGET=https://your-name.ngrok-free.app`
3. Restart `npm run dev`.

The backend builds the callback URLs from the host of each request, so the request has to arrive through ngrok. The proxy below makes that happen automatically. (The `BACKEND_URL` value in `backend/.env` is not read by the Django code yet.)

The Vite dev server forwards `/api` to the backend, so the browser never talks to ngrok directly. This avoids CORS and the ngrok browser warning page.

Payment flow: menu → cart → checkout → `POST /orders/place/` → `POST /payments/create/` → SSLCommerz page → backend verifies → redirect to `/payment/success` or `/payment/failed`.

## Roles

| Role     | Can use                                                        |
|----------|----------------------------------------------------------------|
| Customer | Menu, cart, checkout, own orders, pay, cancel pending orders   |
| Staff    | Kitchen view: move orders through PENDING → COMPLETED          |
| Admin    | Everything above, plus dashboard, menu, tables and users       |

## Production build

```bash
npm run build
```

For a separately hosted frontend, set `VITE_API_URL` to the full API URL (for example `https://api.example.com/api`) and make sure that origin is listed in the backend `CORS_ALLOWED_ORIGINS`.

## Food photos

Uploaded photos are saved by the backend in `backend/media/foods/`. Django only serves that folder when `DEBUG=True`, and the backend currently hard-codes `DEBUG = False`. So the dev server (`vite-media.js`) reads the photos from `MEDIA_ROOT` directly and serves them under `/media/`. If you run the backend on another machine, the request falls through to the backend through the `/media` proxy instead.

Long-term fix (backend, not applied here): make `DEBUG` come from the environment, for example `DEBUG = os.getenv("DEBUG") == "True"`, so Django serves `/media/` during development.

## Brand, logo and footer

- Name, tagline, contact details and opening hours: `src/config/brand.js`
- Logo mark and wordmark: `src/components/Logo.jsx` (browser tab icon: `public/favicon.svg`)
- Footer: `src/components/Footer.jsx`

## Pages

| Area | Pages |
|------|-------|
| Customer | Home, Menu (with category filter), Dish details, Cart, Checkout (order type, table, payment method), My orders, Order details (print bill), Profile |
| Admin | Dashboard, Sales report, Orders, Payments, Tables, Categories, Food items, Customers and staff |
| Staff | Orders (kitchen view) |

