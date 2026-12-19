import { z } from 'zod';
import { normalizePhone } from '../../utils/money';

const phoneSchema = z
  .string()
  .trim()
  .min(8, 'Enter a valid mobile number')
  .max(16, 'Enter a valid mobile number')
  .transform(normalizePhone)
  .refine((val) => val.length >= 10 && val.length <= 15, 'Enter a valid 10-digit mobile number');

export const registerSchema = z.object({
  ownerName: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  shopName: z.string().trim().min(2, 'Shop name must be at least 2 characters').max(120),
  phone: phoneSchema,
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  language: z.enum(['EN', 'MR']).optional().default('EN'),
  shopAddress: z.string().trim().max(300).optional(),
  email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
});

export const loginSchema = z.object({
  phone: phoneSchema,
  password: z.string().min(1, 'Password is required').max(100),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(20, 'Invalid refresh token').max(512),
});

export const logoutSchema = z.object({
  refreshToken: z.string().trim().max(512).optional(),
});

export const updateProfileSchema = z.object({
  ownerName: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email('Invalid email address').optional().or(z.literal('')).nullable(),
  language: z.enum(['EN', 'MR']).optional(),
  shopName: z.string().trim().min(2).max(120).optional(),
  shopPhone: z.string().trim().max(20).optional().nullable(),
  shopAddress: z.string().trim().max(300).optional().nullable(),
  currency: z.enum(['INR']).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
