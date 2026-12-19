import { z } from 'zod';
import { paginationSchema } from '../../utils/pagination';

export const orderItemInputSchema = z.object({
  id: z.string().uuid().optional(),
  serviceId: z.string().uuid().optional().nullable(),
  serviceName: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(300).optional().nullable(),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(500),
  unitPrice: z.coerce
    .number()
    .finite()
    .min(0, 'Unit price cannot be negative')
    .max(1000000, 'Unit price is too high')
    .optional(),
  notes: z.string().trim().max(500).optional().nullable(),
  measurementId: z.string().uuid().optional().nullable(),
});

export const createOrderSchema = z.object({
  customerId: z.string().uuid('Select a customer'),
  expectedDeliveryDate: z.string().min(1, 'Select expected delivery date'),
  orderDate: z.string().optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
  items: z.array(orderItemInputSchema).min(1, 'Add at least one service item').max(50),
  advancePayment: z
    .object({
      amount: z.coerce.number().finite().positive('Advance amount must be greater than 0'),
      method: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER']).default('CASH'),
      referenceId: z.string().trim().max(120).optional().nullable(),
      notes: z.string().trim().max(300).optional().nullable(),
      idempotencyKey: z.string().trim().max(120).optional(),
    })
    .optional()
    .nullable(),
});

export const updateOrderSchema = z.object({
  expectedDeliveryDate: z.string().optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
  items: z.array(orderItemInputSchema).min(1, 'Order must have at least one item').max(50).optional(),
  reason: z.string().trim().max(300).optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['PENDING', 'IN_PROGRESS', 'READY', 'DELIVERED', 'CANCELLED']),
  reason: z.string().trim().max(300).optional().nullable(),
});

export const listOrdersQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
  status: z.enum(['PENDING', 'IN_PROGRESS', 'READY', 'DELIVERED', 'CANCELLED']).optional(),
  paymentStatus: z
    .enum(['UNPAID', 'PARTIALLY_PAID', 'PAID', 'REFUNDED_ADJUSTED'])
    .optional(),
  customerId: z.string().uuid().optional(),
  overdueOnly: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  sortBy: z.enum(['orderDate', 'expectedDeliveryDate', 'totalAmount']).optional(),
  sortDir: z.enum(['asc', 'desc']).optional(),
});

export type OrderItemInput = z.infer<typeof orderItemInputSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
