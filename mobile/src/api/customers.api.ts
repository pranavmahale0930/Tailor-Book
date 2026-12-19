import { apiClient } from './client';
import type {
  ApiResponse,
  CustomerDetail,
  CustomerListItem,
  PaginatedResponse,
} from '@/types';

export const customersApi = {
  async list(params?: {
    page?: number;
    limit?: number;
    search?: string;
    withBalanceOnly?: boolean;
  }): Promise<PaginatedResponse<CustomerListItem>> {
    const res = await apiClient.get<ApiResponse<PaginatedResponse<CustomerListItem>>>(
      '/customers',
      { params },
    );
    return res.data.data;
  },

  async checkPhone(
    phone: string,
    excludeId?: string,
  ): Promise<{ exists: boolean; customer: { id: string; name: string; phone: string } | null }> {
    const res = await apiClient.get<
      ApiResponse<{ exists: boolean; customer: { id: string; name: string; phone: string } | null }>
    >('/customers/check-phone', { params: { phone, excludeId } });
    return res.data.data;
  },

  async getById(id: string): Promise<CustomerDetail> {
    const res = await apiClient.get<ApiResponse<CustomerDetail>>(`/customers/${id}`);
    return res.data.data;
  },

  async create(payload: {
    name: string;
    phone: string;
    altPhone?: string | null;
    address?: string | null;
    notes?: string | null;
  }): Promise<CustomerListItem> {
    const res = await apiClient.post<ApiResponse<CustomerListItem>>('/customers', payload);
    return res.data.data;
  },

  async update(
    id: string,
    payload: {
      name?: string;
      phone?: string;
      altPhone?: string | null;
      address?: string | null;
      notes?: string | null;
    },
  ): Promise<CustomerListItem> {
    const res = await apiClient.patch<ApiResponse<CustomerListItem>>(`/customers/${id}`, payload);
    return res.data.data;
  },
};
