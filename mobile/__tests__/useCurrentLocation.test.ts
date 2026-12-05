import {formatNominatimPlace} from '../src/hooks/useCurrentLocation';

describe('formatNominatimPlace', () => {
  it('formats suburb and city cleanly for Indian locations', () => {
    const result = formatNominatimPlace({
      display_name: 'Madhapur, Hyderabad, Telangana, 500081, India',
      address: {
        suburb: 'Madhapur',
        city: 'Hyderabad',
        state: 'Telangana',
        postcode: '500081',
      },
    });

    expect(result).toEqual({
      placeName: 'Madhapur, Hyderabad',
      cityName: 'Hyderabad',
      stateName: 'Telangana',
      postalCode: '500081',
      fullAddress: 'Madhapur, Hyderabad, Telangana, 500081',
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
    expect(result?.cityName).toBe('Warangal');
    expect(result?.fullAddress).toBe('Warangal, Telangana');
  });

  it('falls back to display_name prefix when structured address is empty', () => {
    const result = formatNominatimPlace({
      display_name: 'Jubilee Hills, Hyderabad, Telangana',
    });

    expect(result?.placeName).toBe('Jubilee Hills, Hyderabad');
  });

  it('returns null on empty payload', () => {
    expect(formatNominatimPlace({})).toBeNull();
  });
});
