# TailorBook — Database Design & ER Diagram

PostgreSQL schema managed with Prisma ORM (`backend/prisma/schema.prisma`).
Initial SQL migration: `backend/prisma/migrations/20261219000000_init/migration.sql`.

## Entity Relationship Diagram

```mermaid
erDiagram
    Shop ||--o{ User : has
    Shop ||--o{ Customer : owns
    Shop ||--o{ Measurement : owns
    Shop ||--o{ ServiceCatalog : defines
    Shop ||--o{ Order : tracks
    Shop ||--o{ Payment : records
    Shop ||--o{ PaymentAdjustment : tracks

    Customer ||--o{ Measurement : has_history
    Customer ||--o{ Order : places
    Customer ||--o{ Payment : makes

    Order ||--o{ OrderItem : contains
    Order ||--o{ Payment : receives
    Order ||--o{ PaymentAdjustment : adjusted_by
    Order ||--o{ OrderStatusHistory : tracks_status
    Order ||--o{ OrderAuditLog : logs_changes

    ServiceCatalog ||--o{ OrderItem : referenced_by
    Measurement ||--o{ OrderItem : snapped_into
    Payment ||--o| PaymentAdjustment : reversed_by

    User ||--o{ Measurement : creates
    User ||--o{ Order : creates
    User ||--o{ Payment : records
    User ||--o{ PaymentAdjustment : records
    User ||--o{ OrderStatusHistory : changes
    User ||--o{ OrderAuditLog : audits
```

## Key Design Decisions

1. **Multi-shop readiness**: Every domain record is scoped by `shopId` (foreign key to `shops`). Today one owner registers a shop automatically; future staff or multi-branch support requires no schema overhaul.
2. **Exact monetary precision**: All currency columns use `DECIMAL(10, 2)` and backend calculations operate in integer paise (`src/utils/money.ts`) to prevent floating-point drift.
3. **Immutable financial ledger**: `payments` are never overwritten or hard-deleted. Reversals mark `payments.status = 'REVERSED'` and insert a unique `payment_adjustments` row (`type = 'REVERSAL'`, `effect = 'DECREASE_COLLECTED'`, `paymentId` unique constraint).
4. **Idempotent payments**: `payments` carries a composite unique index on `(shopId, idempotencyKey)` to prevent duplicate charges from flaky mobile networks or accidental double-taps.
5. **Historical pricing & measurement snapshots**: `order_items` stores `serviceNameSnapshot`, `unitPrice`, `subtotal`, and `measurementSnapshot` (JSON) so changing a service's default price or editing later measurements never corrupts past orders.
6. **Atomic order numbering**: `shops.orderCounter` is atomically incremented inside the order creation transaction to produce unique sequential numbers (`TB-YYYY-0001`).

## Commands

```bash
cd backend
npm run prisma:generate        # Generate Prisma Client
npm run prisma:migrate:dev     # Create/apply local dev migration
npm run prisma:migrate:deploy  # Apply committed migrations (production)
npm run prisma:seed            # Run idempotent default services seed
```
