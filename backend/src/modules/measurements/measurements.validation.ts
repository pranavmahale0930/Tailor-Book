import { z } from 'zod';

const numericField = z
  .union([z.number(), z.string()])
  .optional()
  .nullable()
  .transform((val) => {
    if (val === undefined || val === null || val === '') return undefined;
    const num = Number(val);
    return Number.isFinite(num) ? num : NaN;
  })
  .refine((val) => val === undefined || (val > 0 && val <= 300), 'Enter a valid measurement value');

export const BLOUSE_FIELDS = [
  'length',
  'chest',
  'upperChest',
  'waist',
  'shoulder',
  'frontNeckDepth',
  'backNeckDepth',
  'sleeveLength',
  'armhole',
  'sleeveRound',
  'dotPoint',
  'crossBack',
] as const;

export const KURTI_FIELDS = [
  'length',
  'chest',
  'waist',
  'hip',
  'shoulder',
  'frontNeckDepth',
  'backNeckDepth',
  'sleeveLength',
  'armhole',
  'sleeveRound',
  'slitOpen',
  'bottomRound',
] as const;

export const SUIT_FIELDS = [
  'topLength',
  'chest',
  'waist',
  'hip',
  'shoulder',
  'frontNeckDepth',
  'backNeckDepth',
  'sleeveLength',
  'armhole',
  'sleeveRound',
  'bottomLength',
  'bottomWaist',
  'thigh',
  'knee',
  'ankleRound',
  'dupattaLength',
] as const;

export const measurementValuesSchema = z
  .record(z.string().min(1).max(60), z.union([z.number(), z.string(), z.null()]))
  .refine((record) => Object.keys(record).length > 0, 'Enter at least one measurement');

export const createMeasurementSchema = z
  .object({
    customerId: z.string().uuid('Invalid customer ID'),
    garmentType: z.enum(['BLOUSE', 'KURTI', 'SUIT', 'CUSTOM']),
    customGarmentName: z.string().trim().max(100).optional().nullable(),
    label: z.string().trim().max(100).optional().nullable(),
    unit: z.enum(['INCH', 'CM']).default('INCH'),
    values: measurementValuesSchema,
    notes: z.string().trim().max(500).optional().nullable(),
    measuredAt: z.string().datetime().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.garmentType === 'CUSTOM' && !data.customGarmentName?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customGarmentName'],
        message: 'Custom garment name is required',
      });
    }

    const allowedKeys =
      data.garmentType === 'BLOUSE'
        ? new Set<string>(BLOUSE_FIELDS)
        : data.garmentType === 'KURTI'
          ? new Set<string>(KURTI_FIELDS)
          : data.garmentType === 'SUIT'
            ? new Set<string>(SUIT_FIELDS)
            : null;

    let validCount = 0;
    for (const [key, raw] of Object.entries(data.values)) {
      if (raw === null || raw === '') continue;
      if (allowedKeys && !allowedKeys.has(key) && key !== 'styleNote') {
        continue;
      }
      if (data.garmentType === 'CUSTOM') {
        const parsed = numericField.safeParse(raw);
        if (parsed.success && parsed.data !== undefined) {
          validCount += 1;
        } else if (typeof raw === 'string' && raw.trim().length > 0) {
          validCount += 1;
        }
      } else {
        const parsed = numericField.safeParse(raw);
        if (!parsed.success) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['values', key],
            message: `Invalid numeric measurement for ${key}`,
          });
        } else if (parsed.data !== undefined) {
          validCount += 1;
        }
      }
    }

    if (validCount === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['values'],
        message: 'Enter at least one measurement value',
      });
    }
  });

export const updateMeasurementSchema = z.object({
  customGarmentName: z.string().trim().max(100).optional().nullable(),
  label: z.string().trim().max(100).optional().nullable(),
  unit: z.enum(['INCH', 'CM']).optional(),
  values: measurementValuesSchema.optional(),
  notes: z.string().trim().max(500).optional().nullable(),
  measuredAt: z.string().datetime().optional(),
});

export const listMeasurementsQuerySchema = z.object({
  customerId: z.string().uuid().optional(),
  garmentType: z.enum(['BLOUSE', 'KURTI', 'SUIT', 'CUSTOM']).optional(),
});

export function cleanMeasurementValues(
  garmentType: 'BLOUSE' | 'KURTI' | 'SUIT' | 'CUSTOM',
  values: Record<string, number | string | null>,
): Record<string, number | string> {
  const cleaned: Record<string, number | string> = {};
  const allowed =
    garmentType === 'BLOUSE'
      ? new Set<string>(BLOUSE_FIELDS)
      : garmentType === 'KURTI'
        ? new Set<string>(KURTI_FIELDS)
        : garmentType === 'SUIT'
          ? new Set<string>(SUIT_FIELDS)
          : null;

  for (const [rawKey, rawVal] of Object.entries(values)) {
    const key = rawKey.trim();
    if (!key || rawVal === null || rawVal === '') continue;
    if (allowed && !allowed.has(key) && key !== 'styleNote') continue;
    if (key === 'styleNote') {
      if (typeof rawVal === 'string' && rawVal.trim()) {
        cleaned[key] = rawVal.trim();
      }
      continue;
    }
    const num = Number(rawVal);
    if (Number.isFinite(num) && num > 0 && num <= 300) {
      cleaned[key] = Number(num.toFixed(2));
    } else if (garmentType === 'CUSTOM' && typeof rawVal === 'string' && rawVal.trim()) {
      cleaned[key] = rawVal.trim();
    }
  }
  return cleaned;
}

export type CreateMeasurementInput = z.infer<typeof createMeasurementSchema>;
export type UpdateMeasurementInput = z.infer<typeof updateMeasurementSchema>;
