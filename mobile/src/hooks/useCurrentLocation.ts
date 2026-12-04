import {useCallback, useEffect, useState} from 'react';
import {PermissionsAndroid, Platform} from 'react-native';
import Geolocation from '@react-native-community/geolocation';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

const HYDERABAD_DEFAULT: Coordinates = {
  latitude: 17.385,
  longitude: 78.4867,
};

export function useCurrentLocation() {
  const [coords, setCoords] = useState<Coordinates>(HYDERABAD_DEFAULT);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchLocation = useCallback(async () => {
    setLoading(true);
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'AharaLoop Location Permission',
            message:
              'Allow location access to discover surplus food near you.',
            buttonPositive: 'Allow',
            buttonNegative: 'Not Now',
          },
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          setPermissionDenied(true);
          setLoading(false);
          return;
        }
      }

      setPermissionDenied(false);
      Geolocation.getCurrentPosition(
        position => {
          setCoords({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
          setLoading(false);
        },
        () => {
          setLoading(false);
        },
        {enableHighAccuracy: false, timeout: 8000, maximumAge: 60000},
      );
    } catch {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLocation();
  }, [fetchLocation]);

  return {
    coords,
    permissionDenied,
    loading,
    refreshLocation: fetchLocation,
  };
}

