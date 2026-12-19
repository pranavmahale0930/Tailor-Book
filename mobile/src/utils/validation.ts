export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidPhone(raw: string): boolean {
  const normalized = normalizePhone(raw);
  return normalized.length >= 10 && normalized.length <= 15;
}

export function parsePositiveNumber(raw: string): number | null {
  const num = Number(raw.trim());
  if (!Number.isFinite(num) || num <= 0) return null;
  return Number(num.toFixed(2));
}

export function parseNonNegativeNumber(raw: string): number | null {
  const num = Number(raw.trim());
  if (!Number.isFinite(num) || num < 0) return null;
  return Number(num.toFixed(2));
}
