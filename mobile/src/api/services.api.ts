import { apiClient } from './client';
import type { ApiResponse, ServiceItem } from '@/types';

export const servicesApi = {
  async list(params?: {
    includeInactive?: boolean;
    search?: string;
    category?: string;
  }): Promise<ServiceItem[]> {
    const res = await apiClient.get<ApiResponse<ServiceItem[]>>('/services', { params });
    return res.data.data;
  },

  async create(payload: {
    name: string;
    nameMr?: string | null;
    category: string;
    defaultPrice: number;
    description?: string | null;
  }): Promise<ServiceItem> {
    const res = await apiClient.post<ApiResponse<ServiceItem>>('/services', payload);
    return res.data.data;
  },

  async update(
    id: string,
    payload: {
      name?: string;
      nameMr?: string | null;
      category?: string;
      defaultPrice?: number;
      description?: string | null;
      isActive?: boolean;
    },
  ): Promise<ServiceItem> {
    const res = await apiClient.patch<ApiResponse<ServiceItem>>(`/services/${id}`, payload);
    return res.data.data;
  },
};
