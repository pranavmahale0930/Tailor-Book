import { z } from 'zod';
import { normalizePhone } from '../../utils/money';
import { paginationSchema } from '../../utils/pagination';

const phoneSchema = z
  .string()
  .trim()
  .min(8, 'Enter a valid mobile number')
  .max(16, 'Enter a valid mobile number')
  .transform(normalizePhone)
  .refine((val) => val.length >= 10 && val.length <= 15, 'Enter a valid 10-digit mobile number');

const optionalPhoneSchema = z
  .string()
  .trim()
  .max(16)
  .optional()
  .nullable()
  .transform((val) => {
    if (!val) return null;
    const normalized = normalizePhone(val);
    return normalized || null;
  })
  .refine(
    (val) => val === null || (val.length >= 10 && val.length <= 15),
    'Enter a valid alternate mobile number',
  );

export const createCustomerSchema = z.object({
  name: z.string().trim().min(2, 'Customer name is required').max(120),
  phone: phoneSchema,
  altPhone: optionalPhoneSchema,
  address: z.string().trim().max(300).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const updateCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: phoneSchema.optional(),
  altPhone: optionalPhoneSchema,
  address: z.string().trim().max(300).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const listCustomersQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
  withBalanceOnly: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
});

export const checkPhoneQuerySchema = z.object({
  phone: z.string().trim().min(1),
  excludeId: z.string().trim().optional(),
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
