import { apiClient } from './client';
import type { AnalyticsPeriod, ApiResponse, DashboardData, ReportData } from '@/types';

export const analyticsApi = {
  async getDashboard(): Promise<DashboardData> {
    const res = await apiClient.get<ApiResponse<DashboardData>>('/analytics/dashboard');
    return res.data.data;
  },

  async getReport(period: AnalyticsPeriod): Promise<ReportData> {
    const res = await apiClient.get<ApiResponse<ReportData>>('/analytics/reports', {
      params: { period },
    });
    return res.data.data;
  },

  async fetchCsv(type: 'orders' | 'payments' | 'customers'): Promise<string> {
    const res = await apiClient.get<string>(`/exports/${type}.csv`, {
      responseType: 'text',
    });
    return res.data;
  },
};
