import {apiClient} from '../client';

export interface FoodFeedbackItem {
  id: number;
  handover_id: number;
  food_listing_id: number;
  recipient_id: number;
  rating: number;
  comments: string | null;
  created_at: string;
}

export const feedbackApi = {
  create: async (payload: {
    handover_id: number;
    rating: number;
    comments?: string;
  }): Promise<FoodFeedbackItem> => {
    const {data} = await apiClient.post<FoodFeedbackItem>('/food-feedback', payload);
    return data;
  },

  getMyFeedback: async (): Promise<FoodFeedbackItem[]> => {
    const {data} = await apiClient.get<FoodFeedbackItem[]>('/food-feedback/my');
    return data;
  },

  getListingFeedback: async (listingId: number): Promise<FoodFeedbackItem[]> => {
    const {data} = await apiClient.get<FoodFeedbackItem[]>(
      `/food-feedback/listing/${listingId}`,
    );
    return data;
  },
};

