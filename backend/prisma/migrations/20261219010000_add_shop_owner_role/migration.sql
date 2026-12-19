-- AlterEnum
-- Add SHOP_OWNER role in its own migration so PostgreSQL commits the new enum value
-- before subsequent migrations reference it as a column default (avoids SQLSTATE 55P04).
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SHOP_OWNER';
