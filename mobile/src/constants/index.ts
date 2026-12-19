import type { GarmentType, OrderStatus, PaymentMethod, PaymentStatus } from '@/types';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://10.0.2.2:4000/api';

export const SECURE_STORE_KEYS = {
  ACCESS_TOKEN: 'tailorbook_access_token',
  REFRESH_TOKEN: 'tailorbook_refresh_token',
  LEGACY_AUTH_TOKEN: 'tailorbook_auth_token',
  LANGUAGE: 'tailorbook_language',
} as const;

export const ORDER_STATUSES: OrderStatus[] = [
  'PENDING',
  'IN_PROGRESS',
  'READY',
  'DELIVERED',
  'CANCELLED',
];

export const PAYMENT_STATUSES: PaymentStatus[] = [
  'UNPAID',
  'PARTIALLY_PAID',
  'PAID',
  'REFUNDED_ADJUSTED',
];

export const PAYMENT_METHODS: PaymentMethod[] = ['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER'];

export const GARMENT_TYPES: GarmentType[] = ['BLOUSE', 'KURTI', 'SUIT', 'CUSTOM'];

export const SERVICE_CATEGORIES = [
  'BLOUSE',
  'SAREE',
  'KURTI',
  'SUIT',
  'ALTERATION',
  'CUSTOM',
] as const;

export const MEASUREMENT_FIELDS: Record<Exclude<GarmentType, 'CUSTOM'>, string[]> = {
  BLOUSE: [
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
  ],
  KURTI: [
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
  ],
  SUIT: [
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
  ],
};
