import {apiClient} from '../client';
import {NotificationItem} from '../../types/models';

export const notificationsApi = {
  list: async (
    unread_only = false,
    skip = 0,
    limit = 20,
  ): Promise<NotificationItem[]> => {
    const {data} = await apiClient.get<NotificationItem[]>('/notifications', {
      params: {unread_only, skip, limit},
    });
    return data;
  },

  getUnreadCount: async (): Promise<{unread_count: number}> => {
    const {data} = await apiClient.get<{unread_count: number}>(
      '/notifications/unread-count',
    );
    return data;
  },

  markAsRead: async (notificationId: number): Promise<NotificationItem> => {
    const {data} = await apiClient.patch<NotificationItem>(
      `/notifications/${notificationId}/read`,
    );
    return data;
  },

  markAllAsRead: async (): Promise<{updated_count: number}> => {
    const {data} = await apiClient.patch<{updated_count: number}>(
      '/notifications/read-all',
    );
    return data;
  },

  delete: async (notificationId: number): Promise<{detail: string}> => {
    const {data} = await apiClient.delete<{detail: string}>(
      `/notifications/${notificationId}`,
    );
    return data;
  },
};

