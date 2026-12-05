import {apiClient} from '../client';
import {NGO} from '../../types/models';

export interface NGOCreatePayload {
  name: string;
  description?: string;
  registration_number: string;
  registration_type?: string;
  website_url?: string;
  contact_person: string;
  contact_email: string;
  contact_phone: string;
  address_line: string;
  city: string;
  state: string;
  postal_code: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface NGOUpdatePayload {
  name?: string;
  description?: string | null;
  contact_person?: string;
  contact_email?: string;
  contact_phone?: string;
  address_line?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  operational_status?: string;
  is_accepting_donations?: boolean;
}

export interface MembershipItem {
  id: number;
  ngo_id: number;
  volunteer_id: number;
  role: 'VOLUNTEER' | 'COORDINATOR';
  status: 'PENDING' | 'ACTIVE' | 'REJECTED' | 'INACTIVE';
  joined_at: string | null;
  created_at: string;
  updated_at: string;
}

export const ngosApi = {
  listVerified: async (city?: string, skip = 0, limit = 20): Promise<NGO[]> => {
    const {data} = await apiClient.get<NGO[]>('/ngos', {
      params: {city, skip, limit},
    });
    return data;
  },

  getMyNgos: async (): Promise<NGO[]> => {
    const {data} = await apiClient.get<NGO[]>('/ngos/me');
    return data;
  },

  register: async (payload: NGOCreatePayload): Promise<NGO> => {
    const {data} = await apiClient.post<NGO>('/ngos', payload);
    return data;
  },

  listMembers: async (ngoId: number): Promise<MembershipItem[]> => {
    const {data} = await apiClient.get<MembershipItem[]>(`/ngos/${ngoId}/members`);
    return data;
  },

  inviteVolunteer: async (
    ngoId: number,
    volunteer_id: number,
    role: 'VOLUNTEER' | 'COORDINATOR' = 'VOLUNTEER',
  ): Promise<MembershipItem> => {
    const {data} = await apiClient.post<MembershipItem>(`/ngos/${ngoId}/members`, {
      volunteer_id,
      role,
    });
    return data;
  },

  respondToMembership: async (
    ngoId: number,
    membershipId: number,
    status: 'ACTIVE' | 'REJECTED',
  ): Promise<MembershipItem> => {
    const {data} = await apiClient.patch<MembershipItem>(
      `/ngos/${ngoId}/members/${membershipId}`,
      {status},
    );
    return data;
  },

  update: async (ngoId: number, payload: NGOUpdatePayload): Promise<NGO> => {
    const {data} = await apiClient.patch<NGO>(`/ngos/${ngoId}`, payload);
    return data;
  },

  removeMember: async (ngoId: number, membershipId: number): Promise<void> => {
    await apiClient.delete(`/ngos/${ngoId}/members/${membershipId}`);
  },
};

