import {useEffect} from 'react';

import {
  DEFAULT_COORDS,
  useLocationStore,
} from '../store/locationStore';
import {
  Coordinates,
  LocationSearchResult,
  NominatimResponse,
  ReverseGeoPlace,
  formatNominatimPlace,
  reverseGeocodeCoords,
  searchPlaces,
} from '../utils/geocoding';

export type {
  Coordinates,
  LocationSearchResult,
  NominatimResponse,
  ReverseGeoPlace,
};
export {
  DEFAULT_COORDS,
  formatNominatimPlace,
  reverseGeocodeCoords,
  searchPlaces,
};

export function useCurrentLocation() {
  const coords = useLocationStore(s => s.coords);
  const source = useLocationStore(s => s.source);
  const place = useLocationStore(s => s.place);
  const permissionDenied = useLocationStore(s => s.permissionDenied);
  const neverAskAgain = useLocationStore(s => s.neverAskAgain);
  const gpsError = useLocationStore(s => s.gpsError);
  const loading = useLocationStore(s => s.loading);
  const bootstrapLocation = useLocationStore(s => s.bootstrapLocation);
  const detectDeviceLocation = useLocationStore(s => s.detectDeviceLocation);
  const setManualLocation = useLocationStore(s => s.setManualLocation);
  const openLocationPicker = useLocationStore(s => s.openLocationPicker);

  useEffect(() => {
    bootstrapLocation();
  }, [bootstrapLocation]);

  return {
    coords,
    source,
    hasGpsFix: source !== 'default',
    permissionDenied,
    neverAskAgain,
    gpsError,
    loading,
    refreshLocation: detectDeviceLocation,
    setManualLocation,
    openLocationPicker,
    landmark: place?.landmark ?? null,
    placeName: place?.placeName ?? null,
    cityName: place?.cityName ?? null,
    stateName: place?.stateName ?? null,
    postalCode: place?.postalCode ?? null,
    fullAddress: place?.fullAddress ?? null,
  };
}
