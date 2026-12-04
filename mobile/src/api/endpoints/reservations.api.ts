import {apiClient} from '../client';
import {
  DonorFoodReservation,
  FoodReservation,
  ReservationStatus,
} from '../../types/models';

export interface ReservationCreatePayload {
  food_listing_id: number;
  quantity: number;
  recipient_message?: string | null;
}

export interface DonorReservationListResponse {
  items: DonorFoodReservation[];
  total: number;
  skip: number;
  limit: number;
}

export const reservationsApi = {
  create: async (payload: ReservationCreatePayload): Promise<FoodReservation> => {
    const {data} = await apiClient.post<FoodReservation>('/food-reservations', payload);
    return data;
  },

  getMyReservations: async (skip = 0, limit = 20): Promise<FoodReservation[]> => {
    const {data} = await apiClient.get<FoodReservation[]>('/food-reservations/my', {
      params: {skip, limit},
    });
    return data;
  },

  getById: async (reservationId: number): Promise<FoodReservation> => {
    const {data} = await apiClient.get<FoodReservation>(
      `/food-reservations/${reservationId}`,
    );
    return data;
  },

  cancel: async (reservationId: number): Promise<FoodReservation> => {
    const {data} = await apiClient.patch<FoodReservation>(
      `/food-reservations/${reservationId}/cancel`,
    );
    return data;
  },

  getDonorReservations: async (
    status?: ReservationStatus,
    skip = 0,
    limit = 20,
  ): Promise<DonorReservationListResponse> => {
    const {data} = await apiClient.get<DonorReservationListResponse>(
      '/food-reservations/donor',
      {params: {status, skip, limit}},
    );
    return data;
  },

  confirm: async (reservationId: number): Promise<FoodReservation> => {
    const {data} = await apiClient.patch<FoodReservation>(
      `/food-reservations/${reservationId}/confirm`,
    );
    return data;
  },

  reject: async (
    reservationId: number,
    rejection_reason: string,
  ): Promise<FoodReservation> => {
    const {data} = await apiClient.patch<FoodReservation>(
      `/food-reservations/${reservationId}/reject`,
      {rejection_reason},
    );
    return data;
  },
};

