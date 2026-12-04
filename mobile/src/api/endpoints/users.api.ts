import {apiClient} from '../client';
import {Capability, UserProfile} from '../../types/models';

export interface UserProfileUpdatePayload {
  full_name?: string;
  bio?: string | null;
  profile_image_url?: string | null;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

export const usersApi = {
  getMe: async (): Promise<UserProfile> => {
    const {data} = await apiClient.get<UserProfile>('/users/me');
    return data;
  },

  updateMe: async (payload: UserProfileUpdatePayload): Promise<UserProfile> => {
    const {data} = await apiClient.patch<UserProfile>('/users/me', payload);
    return data;
  },

  updateCapabilities: async (capabilities: Capability[]): Promise<UserProfile> => {
    const {data} = await apiClient.patch<UserProfile>('/users/me/capabilities', {
      capabilities,
    });
    return data;
  },

  changePassword: async (payload: ChangePasswordPayload): Promise<{detail: string}> => {
    const {data} = await apiClient.patch<{detail: string}>('/users/me/password', payload);
    return data;
  },

  deactivateMe: async (): Promise<{detail: string}> => {
    const {data} = await apiClient.delete<{detail: string}>('/users/me');
    return data;
  },
};

