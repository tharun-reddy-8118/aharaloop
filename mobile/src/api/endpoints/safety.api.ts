import {apiClient} from '../client';

export interface FoodQualityReportItem {
  id: number;
  food_listing_id: number;
  handover_id: number | null;
  reported_by_id: number;
  issue_type: string;
  description: string;
  status: string;
  resolution_notes: string | null;
  created_at: string;
}

export const safetyApi = {
  createQualityReport: async (payload: {
    food_listing_id: number;
    handover_id?: number;
    issue_type:
      | 'SPOILED'
      | 'EXPIRED'
      | 'CONTAMINATED'
      | 'DAMAGED_PACKAGING'
      | 'INCORRECT_LABEL'
      | 'ALLERGEN_CONCERN'
      | 'OTHER';
    description: string;
  }): Promise<FoodQualityReportItem> => {
    const {data} = await apiClient.post<FoodQualityReportItem>(
      '/food-quality/reports',
      payload,
    );
    return data;
  },
};

