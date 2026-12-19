import { apiClient } from './client';
import type {
  AdjustmentEffect,
  AdjustmentType,
  ApiResponse,
  PaginatedResponse,
  PaymentItem,
  PaymentMethod,
} from '@/types';

export const paymentsApi = {
  async list(params?: {
    page?: number;
    limit?: number;
    orderId?: string;
    customerId?: string;
  }): Promise<PaginatedResponse<PaymentItem>> {
    const res = await apiClient.get<ApiResponse<PaginatedResponse<PaymentItem>>>('/payments', {
      params,
    });
    return res.data.data;
  },

  async create(payload: {
    orderId: string;
    amount: number;
    method: PaymentMethod;
    referenceId?: string | null;
    notes?: string | null;
    idempotencyKey?: string;
  }): Promise<{
    duplicate: boolean;
    payment: PaymentItem;
    order: {
      id: string;
      orderNumber: string;
      totalAmount: number;
      paidAmount: number;
      balanceAmount: number;
      paymentStatus: string;
    };
  }> {
    const res = await apiClient.post('/payments', payload);
    return res.data.data;
  },

  async reverse(paymentId: string, payload: { reason: string; referenceId?: string | null }) {
    const res = await apiClient.post(`/payments/${paymentId}/reverse`, payload);
    return res.data.data;
  },

  async createAdjustment(payload: {
    orderId: string;
    type: Exclude<AdjustmentType, 'REVERSAL'>;
    effect: AdjustmentEffect;
    amount: number;
    reason: string;
    referenceId?: string | null;
  }) {
    const res = await apiClient.post('/payments/adjustments', payload);
    return res.data.data;
  },
};
