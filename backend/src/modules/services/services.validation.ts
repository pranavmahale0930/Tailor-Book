import { z } from 'zod';

export const createServiceSchema = z.object({
  name: z.string().trim().min(2, 'Service name is required').max(100),
  nameMr: z.string().trim().max(100).optional().nullable(),
  category: z
    .enum(['BLOUSE', 'SAREE', 'KURTI', 'SUIT', 'ALTERATION', 'CUSTOM'])
    .default('CUSTOM'),
  defaultPrice: z.coerce
    .number()
    .finite()
    .min(0, 'Price cannot be negative')
    .max(1000000, 'Price is too high'),
  description: z.string().trim().max(300).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
});

export const updateServiceSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  nameMr: z.string().trim().max(100).optional().nullable(),
  category: z.enum(['BLOUSE', 'SAREE', 'KURTI', 'SUIT', 'ALTERATION', 'CUSTOM']).optional(),
  defaultPrice: z.coerce.number().finite().min(0).max(1000000).optional(),
  description: z.string().trim().max(300).optional().nullable(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
});

export const listServicesQuerySchema = z.object({
  includeInactive: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
});

export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
