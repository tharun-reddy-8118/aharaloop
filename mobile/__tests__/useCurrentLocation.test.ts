import Geolocation from '@react-native-community/geolocation';
import {PermissionsAndroid} from 'react-native';

import {formatNominatimPlace} from '../src/hooks/useCurrentLocation';
import {DEFAULT_COORDS, useLocationStore} from '../src/store/locationStore';

describe('formatNominatimPlace', () => {
  it('formats suburb, landmark and city cleanly for Indian locations', () => {
    const result = formatNominatimPlace({
      name: 'Inorbit Mall',
      display_name: 'Inorbit Mall, Madhapur, Hyderabad, Telangana, 500081, India',
      address: {
        amenity: 'Inorbit Mall',
        road: 'Mindspace Road',
        suburb: 'Madhapur',
        city: 'Hyderabad',
        state: 'Telangana',
        postcode: '500081',
      },
    });

    expect(result).toEqual({
      placeName: 'Madhapur, Hyderabad',
      landmark: 'Inorbit Mall',
      cityName: 'Hyderabad',
      stateName: 'Telangana',
      postalCode: '500081',
      fullAddress: 'Inorbit Mall, Mindspace Road, Madhapur, Hyderabad, Telangana, 500081',
    });
  });

  it('deduplicates when locality equals city', () => {
    const result = formatNominatimPlace({
      address: {
        village: 'Warangal',
        town: 'Warangal',
        state: 'Telangana',
      },
    });

    expect(result?.placeName).toBe('Warangal');
    expect(result?.landmark).toBeNull();
    expect(result?.cityName).toBe('Warangal');
    expect(result?.fullAddress).toBe('Warangal, Telangana');
  });

  it('uses road name as nearby landmark when no POI is returned', () => {
    const result = formatNominatimPlace({
      address: {
        road: 'MG Road',
        suburb: 'Secunderabad',
        city: 'Hyderabad',
        state: 'Telangana',
      },
    });

    expect(result?.placeName).toBe('Secunderabad, Hyderabad');
    expect(result?.landmark).toBe('MG Road');
  });

  it('falls back to display_name prefix when structured address is empty', () => {
    const result = formatNominatimPlace({
      display_name: 'Jubilee Hills, Hyderabad, Telangana',
    });

    expect(result?.placeName).toBe('Jubilee Hills, Hyderabad');
    expect(result?.landmark).toBeNull();
  });

  it('returns null on empty payload', () => {
    expect(formatNominatimPlace({})).toBeNull();
  });
});

describe('useLocationStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useLocationStore.setState({
      coords: DEFAULT_COORDS,
      source: 'default',
      place: null,
      permissionDenied: false,
      neverAskAgain: false,
      gpsError: null,
      loading: false,
      pickerVisible: false,
      hasBootstrapped: false,
    });
  });

  it('falls back to low-accuracy network location if high-accuracy GPS fails', async () => {
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
    const mockGetCurrent = Geolocation.getCurrentPosition as jest.Mock;
    mockGetCurrent
      .mockImplementationOnce((_success, error) => {
        error?.({code: 3, message: 'Timeout'});
      })
      .mockImplementationOnce(success => {
        success({
          coords: {latitude: 17.4486, longitude: 78.3908, accuracy: 80},
          timestamp: Date.now(),
        });
      });

    const ok = await useLocationStore.getState().detectDeviceLocation();
    expect(ok).toBe(true);
    expect(useLocationStore.getState().source).toBe('gps');
    expect(useLocationStore.getState().coords).toEqual({
      latitude: 17.4486,
      longitude: 78.3908,
    });
  });

  it('supports manual pinned location and closes picker', async () => {
    useLocationStore.setState({pickerVisible: true});
    await useLocationStore.getState().setManualLocation(
      {latitude: 17.4126, longitude: 78.4398},
      {
        placeName: 'Banjara Hills, Hyderabad',
        landmark: 'KBR National Park',
        cityName: 'Hyderabad',
        stateName: 'Telangana',
        postalCode: '500034',
        fullAddress: 'KBR National Park, Banjara Hills, Hyderabad',
      },
    );

    const state = useLocationStore.getState();
    expect(state.source).toBe('manual');
    expect(state.pickerVisible).toBe(false);
    expect(state.place?.landmark).toBe('KBR National Park');
  });
});
