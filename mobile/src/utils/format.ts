export function formatINR(amount: number | null | undefined, showDecimals = false): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '₹0';
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: showDecimals || Math.round(abs * 100) % 100 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(abs);
  return num < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function formatDate(iso: string | Date | null | undefined, language: 'en' | 'mr' = 'en'): string {
  if (!iso) return '—';
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(language === 'mr' ? 'mr-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string | Date | null | undefined, language: 'en' | 'mr' = 'en'): string {
  if (!iso) return '—';
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(language === 'mr' ? 'mr-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '—';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return phone;
}

export function toIsoDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function generateIdempotencyKey(prefix = 'pay'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatPercentDelta(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

export function extractErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (typeof error === 'object' && error !== null) {
    const maybeAxios = error as {
      response?: {
        data?: {
          error?: { message?: string; details?: Array<{ message?: string }> };
        };
      };
      message?: string;
    };
    const apiErr = maybeAxios.response?.data?.error;
    if (apiErr?.details && Array.isArray(apiErr.details) && apiErr.details[0]?.message) {
      return apiErr.details[0].message;
    }
    if (apiErr?.message) return apiErr.message;
    if (maybeAxios.message) return maybeAxios.message;
  }
  return fallback;
}
