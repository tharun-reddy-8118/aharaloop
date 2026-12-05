import * as Keychain from 'react-native-keychain';

import {UserProfile} from '../types/models';

const TOKEN_SERVICE = 'com.aharaloop.auth.jwt';
const TOKEN_USERNAME = 'aharaloop_access_token';
const PROFILE_SERVICE = 'com.aharaloop.auth.profile';
const PROFILE_USERNAME = 'aharaloop_user_profile';
const LOCATION_SERVICE = 'com.aharaloop.location.last';
const LOCATION_USERNAME = 'aharaloop_saved_location';

export interface PersistedLocation {
  latitude: number;
  longitude: number;
  source: 'gps' | 'manual';
  place: {
    placeName: string;
    landmark: string | null;
    cityName: string;
    stateName: string;
    postalCode: string;
    fullAddress: string;
  } | null;
}

export async function saveAccessToken(token: string): Promise<void> {
  await Keychain.setGenericPassword(TOKEN_USERNAME, token, {
    service: TOKEN_SERVICE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function getAccessToken(): Promise<string | null> {
  try {
    const creds = await Keychain.getGenericPassword({service: TOKEN_SERVICE});
    if (creds && creds.password) {
      return creds.password;
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearAccessToken(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({service: TOKEN_SERVICE});
  } catch {
    // Ignore errors if no credentials exist
  }
}

export async function saveCachedUser(user: UserProfile): Promise<void> {
  try {
    await Keychain.setGenericPassword(
      PROFILE_USERNAME,
      JSON.stringify(user),
      {
        service: PROFILE_SERVICE,
        accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      },
    );
  } catch {
    // Cache persistence failures must not block sign-in
  }
}

export async function getCachedUser(): Promise<UserProfile | null> {
  try {
    const creds = await Keychain.getGenericPassword({service: PROFILE_SERVICE});
    if (creds && creds.password) {
      return JSON.parse(creds.password) as UserProfile;
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearCachedUser(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({service: PROFILE_SERVICE});
  } catch {
    // Ignore errors if no cached profile exists
  }
}

export async function saveLastLocation(
  location: PersistedLocation,
): Promise<void> {
  try {
    await Keychain.setGenericPassword(
      LOCATION_USERNAME,
      JSON.stringify(location),
      {
        service: LOCATION_SERVICE,
        accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      },
    );
  } catch {
    // Non-fatal if persistence fails
  }
}

export async function getLastLocation(): Promise<PersistedLocation | null> {
  try {
    const creds = await Keychain.getGenericPassword({service: LOCATION_SERVICE});
    if (creds && creds.password) {
      return JSON.parse(creds.password) as PersistedLocation;
    }
    return null;
  } catch {
    return null;
  }
}
