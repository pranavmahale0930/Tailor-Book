import { z } from 'zod';
import { paginationSchema } from '../../utils/pagination';

export const createPaymentSchema = z.object({
  orderId: z.string().uuid('Select an order'),
  amount: z.coerce
    .number()
    .finite()
    .positive('Amount must be greater than 0')
    .max(10000000, 'Amount is too large'),
  method: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER']),
  paidAt: z.string().optional(),
  referenceId: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().min(6).max(120).optional(),
  allowOverpayment: z.boolean().optional().default(false),
});

export const reversePaymentSchema = z.object({
  reason: z.string().trim().min(3, 'Provide a reason for reversal').max(300),
  referenceId: z.string().trim().max(120).optional().nullable(),
});

export const createAdjustmentSchema = z.object({
  orderId: z.string().uuid('Select an order'),
  type: z.enum(['REFUND', 'ADJUSTMENT']),
  effect: z.enum(['DECREASE_COLLECTED', 'INCREASE_COLLECTED']),
  amount: z.coerce
    .number()
    .finite()
    .positive('Adjustment amount must be greater than 0')
    .max(10000000, 'Amount is too large'),
  reason: z.string().trim().min(3, 'Provide a reason for this adjustment').max(300),
  referenceId: z.string().trim().max(120).optional().nullable(),
  adjustedAt: z.string().optional(),
});

export const listPaymentsQuerySchema = paginationSchema.extend({
  orderId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  method: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER']).optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type ReversePaymentInput = z.infer<typeof reversePaymentSchema>;
export type CreateAdjustmentInput = z.infer<typeof createAdjustmentSchema>;
