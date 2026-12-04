import {apiClient} from '../client';

export interface FoodDistribution {
  id: number;
  donation_id: number;
  recipient_id: number;
  volunteer_id: number | null;
  quantity: number;
  status: string;
  recipient_notes: string | null;
  delivery_address: string | null;
  proof_image_url: string | null;
  delivered_at: string | null;
  failure_reason: string | null;
  created_at: string;
  updated_at: string;
}

export const distributionsApi = {
  list: async (skip = 0, limit = 20): Promise<FoodDistribution[]> => {
    const {data} = await apiClient.get<FoodDistribution[]>('/food-distributions', {
      params: {skip, limit},
    });
    return data;
  },

  create: async (payload: {
    donation_id: number;
    recipient_id: number;
    quantity: number;
    recipient_notes?: string;
    delivery_address?: string;
  }): Promise<FoodDistribution> => {
    const {data} = await apiClient.post<FoodDistribution>(
      '/food-distributions',
      payload,
    );
    return data;
  },

  assignVolunteer: async (
    distributionId: number,
    volunteer_id: number,
  ): Promise<FoodDistribution> => {
    const {data} = await apiClient.patch<FoodDistribution>(
      `/food-distributions/${distributionId}/assign`,
      {volunteer_id},
    );
    return data;
  },

  complete: async (distributionId: number): Promise<FoodDistribution> => {
    const {data} = await apiClient.patch<FoodDistribution>(
      `/food-distributions/${distributionId}/complete`,
      {},
    );
    return data;
  },
};

