import {apiClient} from '../client';

export interface FoodDonation {
  id: number;
  food_listing_id: number;
  ngo_id: number;
  requested_by_id: number;
  quantity: number;
  status: string;
  ngo_message: string | null;
  rejection_reason: string | null;
  accepted_at: string | null;
  collected_at: string | null;
  distributed_at: string | null;
  created_at: string;
  updated_at: string;
}

export const donationsApi = {
  create: async (payload: {
    food_listing_id: number;
    ngo_id: number;
    quantity: number;
    ngo_message?: string;
  }): Promise<FoodDonation> => {
    const {data} = await apiClient.post<FoodDonation>('/food-donations', payload);
    return data;
  },

  list: async (skip = 0, limit = 20): Promise<FoodDonation[]> => {
    const {data} = await apiClient.get<FoodDonation[]>('/food-donations', {
      params: {skip, limit},
    });
    return data;
  },

  accept: async (donationId: number): Promise<FoodDonation> => {
    const {data} = await apiClient.patch<FoodDonation>(
      `/food-donations/${donationId}/accept`,
    );
    return data;
  },
};

