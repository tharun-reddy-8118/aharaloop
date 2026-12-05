import {apiClient} from '../client';
import {MembershipItem} from './ngos.api';

export interface VolunteerProfile {
  id: number;
  user_id: number;
  bio: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  skills: string[];
  preferred_activities: string[];
  latitude: number | null;
  longitude: number | null;
  preferred_travel_distance_km: number;
  verification_status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
  availability: 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';
  is_active: boolean;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface VolunteerCreatePayload {
  bio?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  skills?: string[];
  preferred_activities?: string[];
  latitude?: number;
  longitude?: number;
  preferred_travel_distance_km?: number;
  availability?: 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';
}

export const volunteersApi = {
  register: async (payload: VolunteerCreatePayload): Promise<VolunteerProfile> => {
    const {data} = await apiClient.post<VolunteerProfile>('/volunteers', payload);
    return data;
  },

  getMe: async (): Promise<VolunteerProfile> => {
    const {data} = await apiClient.get<VolunteerProfile>('/volunteers/me');
    return data;
  },

  updateMe: async (
    payload: Partial<VolunteerCreatePayload> & {is_active?: boolean},
  ): Promise<VolunteerProfile> => {
    const {data} = await apiClient.patch<VolunteerProfile>('/volunteers/me', payload);
    return data;
  },

  getMyMemberships: async (): Promise<MembershipItem[]> => {
    const {data} = await apiClient.get<MembershipItem[]>(
      '/volunteers/me/memberships',
    );
    return data;
  },

  listVolunteers: async (skip = 0, limit = 30): Promise<VolunteerProfile[]> => {
    const {data} = await apiClient.get<VolunteerProfile[]>('/volunteers', {
      params: {skip, limit},
    });
    return data;
  },
};

