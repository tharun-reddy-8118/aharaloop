import {PermissionsAndroid, Platform} from 'react-native';
import Geolocation, {GeolocationOptions} from '@react-native-community/geolocation';
import {create} from 'zustand';

import {
  Coordinates,
  ReverseGeoPlace,
  reverseGeocodeCoords,
} from '../utils/geocoding';
import {getLastLocation, saveLastLocation} from '../utils/secureStorage';

export const DEFAULT_COORDS: Coordinates = {
  latitude: 17.385,
  longitude: 78.4867,
};

export type LocationSource = 'default' | 'gps' | 'manual';

interface LocationState {
  coords: Coordinates;
  source: LocationSource;
  place: ReverseGeoPlace | null;
  permissionDenied: boolean;
  neverAskAgain: boolean;
  gpsError: string | null;
  loading: boolean;
  pickerVisible: boolean;
  hasBootstrapped: boolean;
  openLocationPicker: () => void;
  closeLocationPicker: () => void;
  bootstrapLocation: () => Promise<void>;
  detectDeviceLocation: () => Promise<boolean>;
  setManualLocation: (
    coords: Coordinates,
    resolvedPlace?: ReverseGeoPlace | null,
  ) => Promise<void>;
}

interface PermissionResult {
  granted: boolean;
  hasFine: boolean;
  neverAskAgain: boolean;
}

async function ensureAndroidLocationPermission(): Promise<PermissionResult> {
  if (Platform.OS !== 'android') {
    return {granted: true, hasFine: true, neverAskAgain: false};
  }

  const fineAlready = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  );
  const coarseAlready = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  );
  if (fineAlready || coarseAlready) {
    return {
      granted: true,
      hasFine: fineAlready,
      neverAskAgain: false,
    };
  }

  const statuses = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  ]);
  const fineResult =
    statuses[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const coarseResult =
    statuses[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION];

  const hasFine = fineResult === PermissionsAndroid.RESULTS.GRANTED;
  const hasCoarse = coarseResult === PermissionsAndroid.RESULTS.GRANTED;
  const granted = hasFine || hasCoarse;
  const neverAskAgain =
    !granted &&
    fineResult === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN &&
    coarseResult === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;

  return {granted, hasFine, neverAskAgain};
}

function getCurrentPositionOnce(
  options: GeolocationOptions,
): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timeoutMs = (options.timeout ?? 6000) + 1000;
    const guardTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Location request timed out.'));
      }
    }, timeoutMs);

    Geolocation.getCurrentPosition(
      position => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(guardTimer);
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      err => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(guardTimer);
        reject(new Error(err?.message || 'Unable to read location.'));
      },
      options,
    );
  });
}

function watchSinglePosition(timeoutMs = 4500): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (typeof Geolocation.watchPosition !== 'function') {
      reject(new Error('Location watcher unavailable.'));
      return;
    }
    let settled = false;
    let watchId: number | null = null;
    const cleanup = () => {
      if (watchId !== null && typeof Geolocation.clearWatch === 'function') {
        Geolocation.clearWatch(watchId);
        watchId = null;
      }
    };
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('Device location timed out.'));
      }
    }, timeoutMs);

    watchId = Geolocation.watchPosition(
      position => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      err => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        cleanup();
        reject(new Error(err?.message || 'Device location unavailable.'));
      },
      {
        enableHighAccuracy: false,
        timeout: timeoutMs,
        maximumAge: 300_000,
        distanceFilter: 0,
      },
    );
  });
}

async function acquireBestDeviceCoordinates(
  hasFine: boolean,
): Promise<Coordinates> {
  const attempts: Array<{
    provider: 'playServices' | 'android';
    options: GeolocationOptions;
  }> = [
    {
      provider: 'playServices',
      options: {
        enableHighAccuracy: hasFine,
        timeout: 5500,
        maximumAge: 120_000,
      },
    },
    ...(hasFine
      ? [
          {
            provider: 'playServices' as const,
            options: {
              enableHighAccuracy: false,
              timeout: 4500,
              maximumAge: 300_000,
            },
          },
        ]
      : []),
    {
      provider: 'android',
      options: {
        enableHighAccuracy: false,
        timeout: 5000,
        maximumAge: 300_000,
      },
    },
    ...(hasFine
      ? [
          {
            provider: 'android' as const,
            options: {
              enableHighAccuracy: true,
              timeout: 5500,
              maximumAge: 300_000,
            },
          },
        ]
      : []),
  ];

  let lastError: Error | null = null;
  for (const attempt of attempts) {
    try {
      if (typeof Geolocation.setRNConfiguration === 'function') {
        Geolocation.setRNConfiguration({
          skipPermissionRequests: true,
          locationProvider: attempt.provider,
        });
      }
      return await getCurrentPositionOnce(attempt.options);
    } catch (err) {
      lastError = err as Error;
    }
  }

  return await watchSinglePosition(4500).catch(err => {
    throw lastError ?? err;
  });
}

let activeDetectPromise: Promise<boolean> | null = null;

export const useLocationStore = create<LocationState>((set, get) => ({
  coords: DEFAULT_COORDS,
  source: 'default',
  place: null,
  permissionDenied: false,
  neverAskAgain: false,
  gpsError: null,
  loading: false,
  pickerVisible: false,
  hasBootstrapped: false,

  openLocationPicker: () => set({pickerVisible: true}),
  closeLocationPicker: () => set({pickerVisible: false}),

  bootstrapLocation: async () => {
    if (get().hasBootstrapped) {
      return;
    }
    set({hasBootstrapped: true});

    const saved = await getLastLocation();
    if (saved) {
      set({
        coords: {latitude: saved.latitude, longitude: saved.longitude},
        source: saved.source,
        place: saved.place,
        gpsError: null,
      });
      if (!saved.place) {
        const resolved = await reverseGeocodeCoords(
          saved.latitude,
          saved.longitude,
        );
        if (resolved) {
          set({place: resolved});
        }
      }
      if (saved.source === 'manual') {
        return;
      }
    }

    await get().detectDeviceLocation();
  },

  detectDeviceLocation: async () => {
    if (activeDetectPromise) {
      return activeDetectPromise;
    }

    activeDetectPromise = (async () => {
      set({loading: true, gpsError: null});
      try {
        const perm = await ensureAndroidLocationPermission();
        if (!perm.granted) {
          set({
            permissionDenied: true,
            neverAskAgain: perm.neverAskAgain,
            gpsError:
              'Location permission denied. Enable GPS or search/pin your location below.',
            loading: false,
          });
          return false;
        }

        set({permissionDenied: false, neverAskAgain: false});
        const nextCoords = await acquireBestDeviceCoordinates(perm.hasFine);
        set({
          coords: nextCoords,
          source: 'gps',
          gpsError: null,
          loading: false,
        });

        const resolvedPlace = await reverseGeocodeCoords(
          nextCoords.latitude,
          nextCoords.longitude,
        );
        // Only apply resolved place if user didn't switch to manual while geocoding
        if (get().source === 'gps') {
          if (resolvedPlace) {
            set({place: resolvedPlace});
          }
          saveLastLocation({
            latitude: nextCoords.latitude,
            longitude: nextCoords.longitude,
            source: 'gps',
            place: resolvedPlace ?? get().place,
          });
        }
        return true;
      } catch (err) {
        const message =
          (err as Error)?.message ||
          'Unable to detect device GPS automatically. Turn on Location or search/pin your location below.';
        set({
          gpsError: message,
          loading: false,
        });
        return false;
      } finally {
        activeDetectPromise = null;
      }
    })();

    return activeDetectPromise;
  },

  setManualLocation: async (nextCoords, resolvedPlace) => {
    set({
      coords: nextCoords,
      source: 'manual',
      gpsError: null,
      loading: false,
      pickerVisible: false,
    });

    if (resolvedPlace) {
      set({place: resolvedPlace});
      saveLastLocation({
        latitude: nextCoords.latitude,
        longitude: nextCoords.longitude,
        source: 'manual',
        place: resolvedPlace,
      });
      return;
    }

    const fetchedPlace = await reverseGeocodeCoords(
      nextCoords.latitude,
      nextCoords.longitude,
    );
    if (
      get().coords.latitude === nextCoords.latitude &&
      get().coords.longitude === nextCoords.longitude
    ) {
      set({place: fetchedPlace});
      saveLastLocation({
        latitude: nextCoords.latitude,
        longitude: nextCoords.longitude,
        source: 'manual',
        place: fetchedPlace,
      });
    }
  },
}));

