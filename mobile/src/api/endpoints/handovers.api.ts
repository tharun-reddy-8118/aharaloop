import {apiClient} from '../client';
import {FoodHandover, HandoverType} from '../../types/models';

export interface HandoverCreatePayload {
  reservation_id?: number;
  donation_id?: number;
  handover_type?: HandoverType;
  collector_id?: number;
  handover_notes?: string;
}

export interface HandoverVerifyPayload {
  received_by_name?: string;
  received_by_phone?: string;
  handover_notes?: string;
  proof_image_url?: string;
}

export const handoversApi = {
  initiate: async (payload: HandoverCreatePayload): Promise<FoodHandover> => {
    const {data} = await apiClient.post<FoodHandover>('/food-handovers', payload);
    return data;
  },

  getMyHandovers: async (skip = 0, limit = 20): Promise<FoodHandover[]> => {
    const {data} = await apiClient.get<FoodHandover[]>('/food-handovers/my', {
      params: {skip, limit},
    });
    return data;
  },

  verify: async (
    handoverId: number,
    payload: HandoverVerifyPayload,
  ): Promise<FoodHandover> => {
    const {data} = await apiClient.patch<FoodHandover>(
      `/food-handovers/${handoverId}/verify`,
      payload,
    );
    return data;
  },

  complete: async (
    handoverId: number,
    handover_notes?: string,
  ): Promise<FoodHandover> => {
    const {data} = await apiClient.patch<FoodHandover>(
      `/food-handovers/${handoverId}/complete`,
      handover_notes ? {handover_notes} : {},
    );
    return data;
  },
};

