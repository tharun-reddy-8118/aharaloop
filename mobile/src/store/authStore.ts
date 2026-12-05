import {create} from 'zustand';

import {Capability, UserProfile, UserRole} from '../types/models';
import {
  clearAccessToken,
  clearCachedUser,
  getAccessToken,
  saveAccessToken,
  saveCachedUser,
} from '../utils/secureStorage';

const ROLE_TO_CAPABILITIES: Record<UserRole, Capability[]> = {
  DONOR: ['CAN_DONATE', 'CAN_RESERVE'],
  RECIPIENT: ['CAN_RESERVE'],
  VOLUNTEER: ['CAN_VOLUNTEER', 'CAN_RESERVE'],
  NGO_ADMIN: ['CAN_MANAGE_NGO', 'CAN_RESERVE'],
  ADMIN: [
    'CAN_DONATE',
    'CAN_RESERVE',
    'CAN_VOLUNTEER',
    'CAN_MANAGE_NGO',
    'CAN_ADMINISTER_PLATFORM',
  ],
};

export function resolveCapabilities(user: UserProfile): Capability[] {
  if (user.capabilities && user.capabilities.length > 0) {
    return user.capabilities;
  }
  return ROLE_TO_CAPABILITIES[user.role] ?? [];
}

interface AuthState {
  token: string | null;
  user: UserProfile | null;
  capabilities: Capability[];
  isBootstrapping: boolean;
  isAuthenticated: boolean;
  setSession: (token: string, user: UserProfile) => Promise<void>;
  setUser: (user: UserProfile) => void;
  setBootstrapping: (value: boolean) => void;
  restoreToken: () => Promise<string | null>;
  clearSession: () => Promise<void>;
  hasCapability: (capability: Capability) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  capabilities: [],
  isBootstrapping: true,
  isAuthenticated: false,

  setSession: async (token, user) => {
    await saveAccessToken(token);
    await saveCachedUser(user);
    set({
      token,
      user,
      capabilities: resolveCapabilities(user),
      isAuthenticated: true,
    });
  },

  setUser: user => {
    void saveCachedUser(user);
    set({
      user,
      capabilities: resolveCapabilities(user),
      isAuthenticated: true,
    });
  },

  setBootstrapping: value => set({isBootstrapping: value}),

  restoreToken: async () => {
    const token = await getAccessToken();
    set({token});
    return token;
  },

  clearSession: async () => {
    await clearAccessToken();
    await clearCachedUser();
    set({
      token: null,
      user: null,
      capabilities: [],
      isAuthenticated: false,
      isBootstrapping: false,
    });
  },

  hasCapability: capability => get().capabilities.includes(capability),
}));
