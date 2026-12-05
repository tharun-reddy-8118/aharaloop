import {useCallback, useEffect, useRef, useState} from 'react';
import {PermissionsAndroid, Platform} from 'react-native';
import Geolocation from '@react-native-community/geolocation';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface ReverseGeoPlace {
  placeName: string;
  cityName: string;
  stateName: string;
  postalCode: string;
  fullAddress: string;
}

export const DEFAULT_COORDS: Coordinates = {
  latitude: 17.385,
  longitude: 78.4867,
};

interface NominatimAddress {
  house_number?: string;
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  residential?: string;
  village?: string;
  town?: string;
  city_district?: string;
  city?: string;
  state_district?: string;
  county?: string;
  state?: string;
  postcode?: string;
}

interface NominatimResponse {
  display_name?: string;
  address?: NominatimAddress;
}

const geocodeCache = new Map<string, ReverseGeoPlace>();

export function formatNominatimPlace(data: NominatimResponse): ReverseGeoPlace | null {
  const addr = data?.address;
  if (!addr && !data?.display_name) {
    return null;
  }
  const locality = (
    addr?.neighbourhood ||
    addr?.suburb ||
    addr?.residential ||
    addr?.village ||
    addr?.city_district ||
    addr?.road ||
    ''
  ).trim();
  const cityName = (
    addr?.city ||
    addr?.town ||
    addr?.state_district ||
    addr?.county ||
    addr?.village ||
    ''
  ).trim();
  const stateName = (addr?.state || '').trim();
  const postalCode = (addr?.postcode || '').trim();

  let placeName = '';
  if (locality && cityName && locality.toLowerCase() !== cityName.toLowerCase()) {
    placeName = `${locality}, ${cityName}`;
  } else {
    placeName = locality || cityName || stateName;
  }

  if (!placeName && data?.display_name) {
    const firstParts = data.display_name
      .split(',')
      .map(part => part.trim())
      .filter(Boolean)
      .slice(0, 2);
    placeName = firstParts.join(', ');
  }

  if (!placeName) {
    return null;
  }

  const roadPart = [addr?.house_number, addr?.road]
    .filter(Boolean)
    .join(' ')
    .trim();
  const addressParts: string[] = [];
  for (const part of [roadPart, locality, cityName, stateName, postalCode]) {
    if (
      part &&
      !addressParts.some(existing => existing.toLowerCase() === part.toLowerCase())
    ) {
      addressParts.push(part);
    }
  }

  const fullAddress =
    addressParts.join(', ') ||
    (data.display_name
      ? data.display_name
          .split(',')
          .map(p => p.trim())
          .filter(Boolean)
          .slice(0, 4)
          .join(', ')
      : placeName);

  return {
    placeName,
    cityName: cityName || locality,
    stateName,
    postalCode,
    fullAddress,
  };
}

async function reverseGeocodeCoords(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<ReverseGeoPlace | null> {
  if (typeof fetch !== 'function') {
    return null;
  }
  const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat.toFixed(6),
    )}&lon=${encodeURIComponent(lon.toFixed(6))}&zoom=16&addressdetails=1`;

    const response = await fetch(url, {
      signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'AharaLoopMobile/1.0 (https://aharaloop.org)',
      },
    });
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as NominatimResponse;
    const formatted = formatNominatimPlace(payload);
    if (formatted) {
      geocodeCache.set(cacheKey, formatted);
    }
    return formatted;
  } catch {
    return null;
  }
}

export function useCurrentLocation() {
  const [coords, setCoords] = useState<Coordinates>(DEFAULT_COORDS);
  const [hasGpsFix, setHasGpsFix] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [geoPlace, setGeoPlace] = useState<ReverseGeoPlace | null>(null);
  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const refreshLocation = useCallback(async () => {
    if (!mountedRef.current) {
      return;
    }
    setLoading(true);
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'AharaLoop Location Access',
            message:
              'AharaLoop uses your present location to show your neighbourhood and nearby surplus food.',
            buttonPositive: 'Allow',
            buttonNegative: 'Not Now',
          },
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          if (mountedRef.current) {
            setPermissionDenied(true);
            setLoading(false);
          }
          return;
        }
      }

      if (mountedRef.current) {
        setPermissionDenied(false);
      }

      Geolocation.getCurrentPosition(
        async position => {
          const nextCoords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          const cacheKey = `${nextCoords.latitude.toFixed(3)},${nextCoords.longitude.toFixed(3)}`;
          const cachedGeo = geocodeCache.get(cacheKey) ?? null;

          if (mountedRef.current) {
            setCoords(nextCoords);
            setHasGpsFix(true);
            if (cachedGeo) {
              setGeoPlace(cachedGeo);
            }
            setLoading(false);
          }

          if (!cachedGeo && mountedRef.current) {
            abortRef.current?.abort();
            const controller = new AbortController();
            abortRef.current = controller;
            const resolved = await reverseGeocodeCoords(
              nextCoords.latitude,
              nextCoords.longitude,
              controller.signal,
            );
            if (mountedRef.current && resolved) {
              setGeoPlace(resolved);
            }
          }
        },
        () => {
          if (mountedRef.current) {
            setLoading(false);
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 60000,
        },
      );
    } catch {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    refreshLocation();
  }, [refreshLocation]);

  return {
    coords,
    hasGpsFix,
    permissionDenied,
    loading,
    refreshLocation,
    placeName: geoPlace?.placeName ?? null,
    cityName: geoPlace?.cityName ?? null,
    stateName: geoPlace?.stateName ?? null,
    postalCode: geoPlace?.postalCode ?? null,
    fullAddress: geoPlace?.fullAddress ?? null,
  };
}
