import { Prisma } from '@prisma/client';

/**
 * Exact monetary helpers using integer paise arithmetic to avoid floating-point errors.
 */
export function toPaise(value: number | string | Prisma.Decimal): number {
  const num = value instanceof Prisma.Decimal ? value.toNumber() : Number(value);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid monetary value: ${String(value)}`);
  }
  return Math.round(num * 100);
}

export function fromPaise(paise: number): Prisma.Decimal {
  return new Prisma.Decimal((paise / 100).toFixed(2));
}

export function paiseToNumber(paise: number): number {
  return Number((paise / 100).toFixed(2));
}

export function decimalToNumber(value: Prisma.Decimal | number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const num = value instanceof Prisma.Decimal ? value.toNumber() : Number(value);
  return Number.isFinite(num) ? Number(num.toFixed(2)) : 0;
}

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  // Normalize Indian +91 / 0-prefixed 10-digit numbers cleanly while supporting international formats
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export type ComputedPaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'REFUNDED_ADJUSTED';

export function computePaymentStatus(
  totalPaise: number,
  netPaidPaise: number,
  hasRefundOrReversal: boolean,
): ComputedPaymentStatus {
  if (netPaidPaise <= 0 && hasRefundOrReversal) {
    return 'REFUNDED_ADJUSTED';
  }
  if (netPaidPaise <= 0) {
    return 'UNPAID';
  }
  if (hasRefundOrReversal && netPaidPaise < totalPaise) {
    return 'REFUNDED_ADJUSTED';
  }
  if (totalPaise >= 0 && netPaidPaise >= totalPaise) {
    return 'PAID';
  }
  return 'PARTIALLY_PAID';
}
