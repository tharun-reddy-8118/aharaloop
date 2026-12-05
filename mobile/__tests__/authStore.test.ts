import * as Keychain from 'react-native-keychain';

import {useAuthStore} from '../src/store/authStore';
import {UserProfile} from '../src/types/models';

const sampleDonor: UserProfile = {
  id: 2,
  full_name: 'Varun Donor',
  email: 'varun@example.com',
  phone: '+919876543210',
  bio: null,
  profile_image_url: null,
  role: 'DONOR',
  account_status: 'ACTIVE',
  is_email_verified: true,
  is_phone_verified: true,
};

describe('useAuthStore', () => {
  beforeEach(async () => {
    await useAuthStore.getState().clearSession();
    jest.clearAllMocks();
  });

  it('persists token in Keychain and derives capabilities on setSession', async () => {
    await useAuthStore.getState().setSession('jwt-token-123', sampleDonor);

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(true);
    expect(state.token).toBe('jwt-token-123');
    expect(state.hasCapability('CAN_DONATE')).toBe(true);
    expect(state.hasCapability('CAN_RESERVE')).toBe(true);
    expect(state.hasCapability('CAN_ADMINISTER_PLATFORM')).toBe(false);
    expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(2);
  });

  it('clears token and capabilities on clearSession', async () => {
    await useAuthStore.getState().setSession('jwt-token-123', sampleDonor);
    await useAuthStore.getState().clearSession();

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.token).toBeNull();
    expect(state.user).toBeNull();
    expect(state.capabilities).toEqual([]);
    expect(Keychain.resetGenericPassword).toHaveBeenCalledTimes(2);
  });

  it('supports server multi-capabilities on a single account regardless of primary role', () => {
    const multiUser: UserProfile = {
      ...sampleDonor,
      role: 'RECIPIENT',
      capabilities: ['CAN_RESERVE', 'CAN_DONATE', 'CAN_VOLUNTEER'],
    };

    useAuthStore.getState().setUser(multiUser);
    const state = useAuthStore.getState();
    expect(state.hasCapability('CAN_RESERVE')).toBe(true);
    expect(state.hasCapability('CAN_DONATE')).toBe(true);
    expect(state.hasCapability('CAN_VOLUNTEER')).toBe(true);
  });
});

