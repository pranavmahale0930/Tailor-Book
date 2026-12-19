import { apiClient } from './client';
import type { ApiResponse, GarmentType, MeasurementRecord, MeasurementUnit } from '@/types';

export const measurementsApi = {
  async list(params?: {
    customerId?: string;
    garmentType?: GarmentType;
  }): Promise<MeasurementRecord[]> {
    const res = await apiClient.get<ApiResponse<MeasurementRecord[]>>('/measurements', { params });
    return res.data.data;
  },

  async create(payload: {
    customerId: string;
    garmentType: GarmentType;
    customGarmentName?: string | null;
    label?: string | null;
    unit: MeasurementUnit;
    values: Record<string, number | string>;
    notes?: string | null;
  }): Promise<MeasurementRecord> {
    const res = await apiClient.post<ApiResponse<MeasurementRecord>>('/measurements', payload);
    return res.data.data;
  },

  async update(
    id: string,
    payload: {
      customGarmentName?: string | null;
      label?: string | null;
      unit?: MeasurementUnit;
      values?: Record<string, number | string>;
      notes?: string | null;
    },
  ): Promise<MeasurementRecord> {
    const res = await apiClient.patch<ApiResponse<MeasurementRecord>>(
      `/measurements/${id}`,
      payload,
    );
    return res.data.data;
  },
};
