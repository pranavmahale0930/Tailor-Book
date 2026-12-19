import { apiClient } from './client';
import type { ApiResponse, AuthSession, Language, Shop, User } from '@/types';

export const authApi = {
  async register(payload: {
    ownerName: string;
    shopName: string;
    phone: string;
    password: string;
    language?: Language;
    shopAddress?: string;
  }): Promise<AuthSession> {
    const res = await apiClient.post<ApiResponse<AuthSession>>('/auth/register', payload);
    return res.data.data;
  },

  async login(payload: { phone: string; password: string }): Promise<AuthSession> {
    const res = await apiClient.post<ApiResponse<AuthSession>>('/auth/login', payload);
    return res.data.data;
  },

  async refresh(refreshToken: string): Promise<AuthSession> {
    const res = await apiClient.post<ApiResponse<AuthSession>>('/auth/refresh', {
      refreshToken,
    });
    return res.data.data;
  },

  async logout(refreshToken?: string | null): Promise<{ loggedOut: boolean }> {
    const res = await apiClient.post<ApiResponse<{ loggedOut: boolean }>>('/auth/logout', {
      ...(refreshToken ? { refreshToken } : {}),
    });
    return res.data.data;
  },

  async me(): Promise<{ user: User; shop: Shop }> {
    const res = await apiClient.get<ApiResponse<{ user: User; shop: Shop }>>('/auth/me');
    return res.data.data;
  },

  async updateProfile(payload: {
    ownerName?: string;
    email?: string | null;
    language?: Language;
    shopName?: string;
    shopPhone?: string | null;
    shopAddress?: string | null;
  }): Promise<{ user: User; shop: Shop }> {
    const res = await apiClient.patch<ApiResponse<{ user: User; shop: Shop }>>(
      '/auth/profile',
      payload,
    );
    return res.data.data;
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ updated: boolean; revokedSessions?: number }> {
    const res = await apiClient.post<
      ApiResponse<{ updated: boolean; revokedSessions?: number }>
    >('/auth/change-password', payload);
    return res.data.data;
  },
};
