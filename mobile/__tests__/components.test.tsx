import React from 'react';
import {fireEvent, render} from '@testing-library/react-native';

import {FoodCard} from '../src/components/cards/FoodCard';
import {HandoverCard} from '../src/components/cards/HandoverCard';
import {ReservationCard} from '../src/components/cards/ReservationCard';
import {
  BannerCarousel,
  FeedbackProvider,
  PrimaryButton,
  StatusBadge,
  useFeedbackDialog,
} from '../src/components/common';
import {
  DonorFoodReservation,
  FoodHandover,
  NearbyFoodListing,
} from '../src/types/models';

const sampleListing: NearbyFoodListing = {
  id: 1,
  donor_id: 2,
  title: 'Fresh Veg Biryani',
  description: 'Packed hygienically',
  category: 'COOKED_MEALS',
  quantity: 10,
  remaining_quantity: 6,
  quantity_unit: 'servings',
  distribution_mode: 'BOTH',
  status: 'AVAILABLE',
  pickup_address: 'Madhapur, Hyderabad',
  latitude: 17.4483,
  longitude: 78.3915,
  distance_km: 1.4,
  prepared_at: '2026-12-04T10:00:00Z',
  available_from: '2026-12-04T10:30:00Z',
  available_until: '2026-12-04T16:30:00Z',
  expires_at: '2026-12-04T18:30:00Z',
  storage_type: 'AMBIENT',
  allergen_info: [],
  is_vegetarian: true,
  food_safety_verified: true,
  created_at: '2026-12-04T10:00:00Z',
  updated_at: '2026-12-04T10:00:00Z',
};

const sampleReservation: DonorFoodReservation = {
  id: 5,
  food_listing_id: 1,
  listing_title: 'Fresh Veg Biryani',
  recipient_id: 3,
  quantity: 3,
  status: 'PENDING',
  recipient_message: 'Picking up shortly',
  rejection_reason: null,
  reserved_at: '2026-12-04T11:00:00Z',
  expires_at: null,
  collected_at: null,
  created_at: '2026-12-04T11:00:00Z',
  updated_at: '2026-12-04T11:00:00Z',
};

const sampleHandover: FoodHandover = {
  id: 9,
  food_listing_id: 1,
  reservation_id: 5,
  donation_id: null,
  handover_type: 'DIRECT',
  status: 'PENDING',
  collector_id: 3,
  handed_over_by_id: 2,
  received_by_name: null,
  received_by_phone: null,
  handover_notes: null,
  proof_image_url: null,
  started_at: null,
  completed_at: null,
  failure_reason: null,
  created_at: '2026-12-04T11:30:00Z',
  updated_at: '2026-12-04T11:30:00Z',
};

describe('AharaLoop UI components', () => {
  it('renders PrimaryButton and fires onPress', async () => {
    const onPress = jest.fn();
    const {getByText} = await render(
      <PrimaryButton title="Reserve" onPress={onPress} />,
    );
    fireEvent.press(getByText('Reserve'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders StatusBadge formatted label', async () => {
    const {getByText} = await render(<StatusBadge label="UNDER_REVIEW" />);
    expect(getByText('UNDER REVIEW')).toBeTruthy();
  });

  it('renders FoodCard with distance and remaining quantity', async () => {
    const onPress = jest.fn();
    const {getByText} = await render(
      <FoodCard listing={sampleListing} onPress={onPress} />,
    );
    expect(getByText('Fresh Veg Biryani')).toBeTruthy();
    expect(getByText('1.4 km away')).toBeTruthy();
    expect(getByText(/6 SERVINGS LEFT/i)).toBeTruthy();
    fireEvent.press(getByText('Fresh Veg Biryani'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders ReservationCard with listing title, timeline, and quantity', async () => {
    const {getByText} = await render(
      <ReservationCard
        reservation={sampleReservation}
        pickupAddress="Madhapur, Hyderabad"
      />,
    );
    expect(getByText('Fresh Veg Biryani')).toBeTruthy();
    expect(getByText('Madhapur, Hyderabad')).toBeTruthy();
    expect(getByText('Requested')).toBeTruthy();
    expect(getByText('3 servings')).toBeTruthy();
  });

  it('renders HandoverCard and triggers verify callback', async () => {
    const onVerify = jest.fn();
    const {getByText} = await render(
      <HandoverCard
        handover={sampleHandover}
        listingTitle="Community Dal & Rice"
        onVerify={onVerify}
      />,
    );
    expect(getByText('Community Dal & Rice')).toBeTruthy();
    fireEvent.press(getByText('Verify Handover'));
    expect(onVerify).toHaveBeenCalledWith(9);
  });

  it('renders BannerCarousel slides without auto-play leak', async () => {
    const {getByText} = await render(
      <BannerCarousel
        autoPlayMs={0}
        slides={[
          {
            id: 's1',
            badge: 'COMMUNITY CARE',
            title: 'Share Surplus',
            subtitle: 'Zero waste locally.',
            ctaLabel: 'Explore',
            backgroundColor: '#16834A',
            accentColor: '#0E4728',
            icon: <></>,
          },
        ]}
      />,
    );
    expect(getByText('Share Surplus')).toBeTruthy();
  });

  it('renders custom FeedbackDialog confirmation and triggers confirm callback', async () => {
    const onDone = jest.fn();
    const Trigger: React.FC = () => {
      const {showDialog} = useFeedbackDialog();
      return (
        <PrimaryButton
          title="Open Custom Confirmation"
          onPress={() =>
            showDialog({
              tone: 'success',
              badgeLabel: 'Reservation Requested',
              title: 'Pickup Claim Submitted!',
              message: 'Track pickup handover in Activity.',
              confirmLabel: 'View My Pickups',
              onConfirm: onDone,
            })
          }
        />
      );
    };

    const {getByText, queryByText} = await render(
      <FeedbackProvider>
        <Trigger />
      </FeedbackProvider>,
    );

    await fireEvent.press(getByText('Open Custom Confirmation'));
    expect(getByText('Reservation Requested')).toBeTruthy();
    expect(getByText('Pickup Claim Submitted!')).toBeTruthy();
    await fireEvent.press(getByText('View My Pickups'));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(queryByText('Pickup Claim Submitted!')).toBeNull();
  });
});
