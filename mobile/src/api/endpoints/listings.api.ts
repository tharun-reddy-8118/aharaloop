import {apiClient} from '../client';
import {
  DistributionMode,
  FoodCategory,
  FoodListing,
  NearbyFoodListing,
  StorageType,
} from '../../types/models';

export interface NearbyQueryParams {
  latitude: number;
  longitude: number;
  radius_km?: number;
  category?: FoodCategory;
  distribution_mode?: DistributionMode;
  is_vegetarian?: boolean;
  page?: number;
  page_size?: number;
}

export interface NearbyDiscoveryResponse {
  items: NearbyFoodListing[];
  total: number;
  page: number;
  page_size: number;
}

export interface FoodListingCreatePayload {
  title: string;
  description?: string | null;
  category: FoodCategory;
  quantity: number;
  quantity_unit: string;
  distribution_mode: DistributionMode;
  pickup_address: string;
  latitude: number;
  longitude: number;
  prepared_at: string;
  available_from: string;
  available_until: string;
  expires_at: string;
  storage_type: StorageType;
  allergen_info: string[];
  is_vegetarian: boolean;
}

export interface FoodListingImage {
  id: number;
  food_listing_id: number;
  image_url: string;
  display_order: number;
  is_primary: boolean;
  created_at: string;
}

export const listingsApi = {
  discoverNearby: async (
    params: NearbyQueryParams,
  ): Promise<NearbyDiscoveryResponse> => {
    const {data} = await apiClient.get<NearbyDiscoveryResponse>(
      '/food-discovery/nearby',
      {params},
    );
    return data;
  },

  browseAvailable: async (skip = 0, limit = 20): Promise<FoodListing[]> => {
    const {data} = await apiClient.get<FoodListing[]>('/food-listings', {
      params: {skip, limit},
    });
    return data;
  },

  getMyListings: async (skip = 0, limit = 20): Promise<FoodListing[]> => {
    const {data} = await apiClient.get<FoodListing[]>('/food-listings/my', {
      params: {skip, limit},
    });
    return data;
  },

  getById: async (listingId: number): Promise<FoodListing> => {
    const {data} = await apiClient.get<FoodListing>(`/food-listings/${listingId}`);
    return data;
  },

  create: async (payload: FoodListingCreatePayload): Promise<FoodListing> => {
    const {data} = await apiClient.post<FoodListing>('/food-listings', payload);
    return data;
  },

  cancel: async (listingId: number): Promise<FoodListing> => {
    const {data} = await apiClient.patch<FoodListing>(
      `/food-listings/${listingId}/cancel`,
    );
    return data;
  },

  getImages: async (listingId: number): Promise<FoodListingImage[]> => {
    const {data} = await apiClient.get<FoodListingImage[]>(
      `/food-listings/${listingId}/images`,
    );
    return data;
  },

  uploadImages: async (
    listingId: number,
    files: Array<{uri: string; type: string; name: string}>,
  ): Promise<FoodListingImage[]> => {
    const formData = new FormData();
    files.forEach(file => {
      formData.append('files', file as unknown as Blob);
    });
    const {data} = await apiClient.post<FoodListingImage[]>(
      `/food-listings/${listingId}/images`,
      formData,
      {
        headers: {'Content-Type': 'multipart/form-data'},
      },
    );
    return data;
  },
};

