import {apiClient} from '../client';
import {Capability, UserProfile, UserRole} from '../../types/models';

export interface LoginPayload {
  email_or_phone: string;
  password: string;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  role?: UserRole;
  capabilities?: Capability[];
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}

export const authApi = {
  login: async (payload: LoginPayload): Promise<TokenResponse> => {
    const {data} = await apiClient.post<TokenResponse>('/auth/login', payload);
    return data;
  },

  register: async (payload: RegisterPayload): Promise<UserProfile> => {
    const {data} = await apiClient.post<UserProfile>('/auth/register', payload);
    return data;
  },

  me: async (): Promise<UserProfile> => {
    const {data} = await apiClient.get<UserProfile>('/auth/me');
    return data;
  },
};

