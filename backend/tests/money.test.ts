import {
  computePaymentStatus,
  fromPaise,
  normalizePhone,
  paiseToNumber,
  toPaise,
} from '../src/utils/money';

describe('Money & Phone Utilities (unit)', () => {
  test('exact paise arithmetic avoids floating point drift', () => {
    const a = toPaise(0.1);
    const b = toPaise(0.2);
    expect(paiseToNumber(a + b)).toBe(0.3);
    expect(fromPaise(60000).toFixed(2)).toBe('600.00');
  });

  test('normalizes Indian phone formats consistently', () => {
    expect(normalizePhone('+91 98765 43210')).toBe('9876543210');
    expect(normalizePhone('09876543210')).toBe('9876543210');
    expect(normalizePhone('98765-43210')).toBe('9876543210');
  });

  test('computes independent payment status accurately', () => {
    expect(computePaymentStatus(60000, 0, false)).toBe('UNPAID');
    expect(computePaymentStatus(60000, 30000, false)).toBe('PARTIALLY_PAID');
    expect(computePaymentStatus(60000, 60000, false)).toBe('PAID');
    expect(computePaymentStatus(60000, 0, true)).toBe('REFUNDED_ADJUSTED');
    expect(computePaymentStatus(60000, 30000, true)).toBe('REFUNDED_ADJUSTED');
    expect(computePaymentStatus(60000, 60000, true)).toBe('PAID');
  });
});
