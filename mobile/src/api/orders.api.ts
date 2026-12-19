import { apiClient } from './client';
import type {
  ApiResponse,
  OrderDetail,
  OrderStatus,
  OrderSummaryItem,
  PaginatedResponse,
  PaymentMethod,
  PaymentStatus,
} from '@/types';

export interface OrderItemPayload {
  serviceId?: string | null;
  serviceName?: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  notes?: string | null;
  measurementId?: string | null;
}

export const ordersApi = {
  async list(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    customerId?: string;
    overdueOnly?: boolean;
    sortBy?: 'orderDate' | 'expectedDeliveryDate' | 'totalAmount';
    sortDir?: 'asc' | 'desc';
  }): Promise<PaginatedResponse<OrderSummaryItem>> {
    const res = await apiClient.get<ApiResponse<PaginatedResponse<OrderSummaryItem>>>('/orders', {
      params,
    });
    return res.data.data;
  },

  async getById(id: string): Promise<OrderDetail> {
    const res = await apiClient.get<ApiResponse<OrderDetail>>(`/orders/${id}`);
    return res.data.data;
  },

  async create(payload: {
    customerId: string;
    expectedDeliveryDate: string;
    notes?: string | null;
    items: OrderItemPayload[];
    advancePayment?: {
      amount: number;
      method: PaymentMethod;
      referenceId?: string | null;
      notes?: string | null;
      idempotencyKey?: string;
    } | null;
  }): Promise<OrderDetail> {
    const res = await apiClient.post<ApiResponse<OrderDetail>>('/orders', payload);
    return res.data.data;
  },

  async update(
    id: string,
    payload: {
      expectedDeliveryDate?: string;
      notes?: string | null;
      items?: OrderItemPayload[];
      reason?: string;
    },
  ): Promise<OrderDetail> {
    const res = await apiClient.patch<ApiResponse<OrderDetail>>(`/orders/${id}`, payload);
    return res.data.data;
  },

  async updateStatus(
    id: string,
    payload: { status: OrderStatus; reason?: string | null },
  ): Promise<OrderDetail> {
    const res = await apiClient.patch<ApiResponse<OrderDetail>>(`/orders/${id}/status`, payload);
    return res.data.data;
  },
};
