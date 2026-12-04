export type UserRole = 'DONOR' | 'RECIPIENT' | 'VOLUNTEER' | 'NGO_ADMIN' | 'ADMIN';

export type AccountStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';

export type Capability =
  | 'CAN_DONATE'
  | 'CAN_RESERVE'
  | 'CAN_VOLUNTEER'
  | 'CAN_MANAGE_NGO'
  | 'CAN_ADMINISTER_PLATFORM';

export interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  bio: string | null;
  profile_image_url: string | null;
  role: UserRole;
  capabilities?: Capability[];
  account_status: AccountStatus;
  is_email_verified: boolean;
  is_phone_verified: boolean;
}

export type FoodCategory =
  | 'COOKED_MEALS'
  | 'PACKAGED_FOOD'
  | 'FRUITS'
  | 'VEGETABLES'
  | 'BAKERY'
  | 'GROCERIES'
  | 'OTHER';

export type FoodListingStatus =
  | 'AVAILABLE'
  | 'RESERVED'
  | 'COLLECTED'
  | 'EXPIRED'
  | 'CANCELLED';

export type DistributionMode = 'DIRECT' | 'ASSISTED' | 'BOTH';
export type StorageType = 'AMBIENT' | 'REFRIGERATED' | 'FROZEN';

export interface FoodListing {
  id: number;
  donor_id: number;
  title: string;
  description: string | null;
  category: FoodCategory;
  quantity: number;
  quantity_unit: string;
  distribution_mode: DistributionMode;
  status: FoodListingStatus;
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
  food_safety_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface NearbyFoodListing extends FoodListing {
  remaining_quantity: number;
  distance_km: number;
}

export type ReservationStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'COLLECTED';

export interface FoodReservation {
  id: number;
  food_listing_id: number;
  quantity: number;
  status: ReservationStatus;
  recipient_message: string | null;
  rejection_reason: string | null;
  reserved_at: string;
  expires_at: string | null;
  collected_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DonorFoodReservation extends FoodReservation {
  listing_title: string;
  recipient_id: number;
}

export type HandoverType = 'DIRECT' | 'NGO_COLLECTION' | 'VOLUNTEER_DELIVERY';
export type HandoverStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export interface FoodHandover {
  id: number;
  food_listing_id: number;
  reservation_id: number | null;
  donation_id: number | null;
  handover_type: HandoverType;
  status: HandoverStatus;
  collector_id: number | null;
  handed_over_by_id: number;
  received_by_name: string | null;
  received_by_phone: string | null;
  handover_notes: string | null;
  proof_image_url: string | null;
  started_at: string | null;
  completed_at: string | null;
  failure_reason: string | null;
  created_at: string;
  updated_at: string;
}

export type NGOVerificationStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED';

export interface NGO {
  id: number;
  name: string;
  description: string | null;
  registration_number: string;
  registration_type: string | null;
  website_url: string | null;
  primary_admin_id: number;
  contact_person: string;
  contact_email: string;
  contact_phone: string;
  address_line: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  latitude: number;
  longitude: number;
  verification_status: NGOVerificationStatus;
  verified_at: string | null;
  operational_status: string;
  is_accepting_donations: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  notification_type: string;
  channel: string;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  delivery_status: string;
  is_read: boolean;
  read_at: string | null;
  sent_at: string | null;
  created_at: string;
}

