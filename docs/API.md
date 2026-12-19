# TailorBook — REST API Reference

Base URL:
- Local: `http://localhost:4000/api`
- Android Emulator: `http://10.0.2.2:4000/api`
- Production: `https://<your-render-service>.onrender.com/api`

All protected endpoints require header:
`Authorization: Bearer <jwt_token>`

Response envelope:
```json
{ "success": true, "data": { ... } }
```
Error envelope:
```json
{ "success": false, "error": { "code": "CODE", "message": "Human readable message", "details": {} } }
```

## Health
- `GET /api/health` — Returns API status and live PostgreSQL connectivity (`200` when connected, `503` when disconnected).

## Auth (`/api/auth`)
- `POST /register` — Create shop + owner account and auto-seed 8 default tailoring services.
- `POST /login` — Authenticate with mobile number and password; returns JWT + user + shop.
- `GET /me` *(auth)* — Current user and shop profile.
- `PATCH /profile` *(auth)* — Update owner name, language (`EN`/`MR`), shop name, phone, address.
- `POST /change-password` *(auth)* — Verify current password and set new password.

## Customers (`/api/customers`, auth required)
- `GET /` — Paginated list with search (`name`, `phone`, `altPhone`), `withBalanceOnly` filter, and computed financial summaries.
- `GET /check-phone?phone=&excludeId=` — Real-time duplicate mobile number check.
- `GET /:id` — Full customer overview: summary, orders, payments, measurements.
- `POST /` — Create customer (`409` if duplicate phone in shop).
- `PATCH /:id` — Update customer details.

## Measurements (`/api/measurements`, auth required)
- `GET /?customerId=&garmentType=` — Dated measurement history.
- `GET /:id` — Single measurement record with recent order item usages.
- `POST /` — Create garment-specific measurement (`BLOUSE`, `KURTI`, `SUIT`, `CUSTOM`) in `INCH` or `CM`.
- `PATCH /:id` — Update measurement record.

## Service Catalog (`/api/services`, auth required)
- `GET /?includeInactive=&search=&category=` — List shop services.
- `POST /` — Create new service.
- `PATCH /:id` — Edit name, Marathi name, category, default price, or `isActive`. Existing order items retain their snapshotted prices.

## Orders (`/api/orders`, auth required)
- `GET /?page=&limit=&search=&status=&paymentStatus=&customerId=&overdueOnly=&fromDate=&toDate=&sortBy=&sortDir=` — Paginated orders list.
- `GET /:id` — Full order detail: items (with measurement snapshots), payments, adjustments, status history, audit logs, allowed next statuses.
- `POST /` — Create multi-item order with optional advance payment inside a single DB transaction. Totals are always computed server-side.
- `PATCH /:id` — Update expected delivery date, notes, or items; recalculates totals and balances without altering recorded payments; logs audit entry.
- `PATCH /:id/status` — Validated state transition (`PENDING` → `IN_PROGRESS` / `READY` / `CANCELLED`, `IN_PROGRESS` → `READY` / `PENDING` / `CANCELLED`, `READY` → `DELIVERED` / `IN_PROGRESS` / `CANCELLED`).

## Payments (`/api/payments`, auth required)
- `GET /?page=&limit=&orderId=&customerId=&method=&fromDate=&toDate=` — Paginated payment ledger.
- `POST /` — Record full or partial payment (`CASH`, `UPI`, `BANK_TRANSFER`, `OTHER`) with optional `idempotencyKey`. Rejects overpayment by default.
- `POST /:id/reverse` — Reverses a payment with mandatory `reason`; keeps original record intact with `status = REVERSED` and creates immutable `PaymentAdjustment`. Prevents double reversal.
- `POST /adjustments` — Record a `REFUND` or `ADJUSTMENT` (`DECREASE_COLLECTED` / `INCREASE_COLLECTED`) with mandatory `reason`.

## Analytics (`/api/analytics`, auth required)
- `GET /dashboard` — Today's collections, monthly collections, total outstanding, active/ready/overdue counts, total customers, recent orders & payments.
- `GET /reports?period=today|week|month|year|custom&fromDate=&toDate=` — Full financial report separating order value, net collected, outstanding balance, and delivered value; includes period comparisons, method breakdown, service-wise revenue, popular services, and customer pending balances.

## Exports (`/api/exports`, auth required)
- `GET /orders.csv` — Downloadable CSV of all orders.
- `GET /payments.csv` — Downloadable CSV of all payments and reversal reasons.
- `GET /customers.csv` — Downloadable CSV of customers with financial totals.
