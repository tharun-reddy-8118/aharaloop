export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface ReverseGeoPlace {
  placeName: string;
  landmark: string | null;
  cityName: string;
  stateName: string;
  postalCode: string;
  fullAddress: string;
}

export interface LocationSearchResult {
  id: string;
  coords: Coordinates;
  place: ReverseGeoPlace;
}

interface NominatimAddress {
  house_number?: string;
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  residential?: string;
  village?: string;
  town?: string;
  city_district?: string;
  city?: string;
  state_district?: string;
  county?: string;
  state?: string;
  postcode?: string;
  country?: string;
  amenity?: string;
  shop?: string;
  tourism?: string;
  leisure?: string;
  building?: string;
  healthcare?: string;
  historic?: string;
  office?: string;
  public_building?: string;
  railway?: string;
  aeroway?: string;
}

export interface NominatimResponse {
  place_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
}

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    osm_id?: number;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    locality?: string;
    city?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country?: string;
  };
}

interface BigDataCloudResponse {
  locality?: string;
  city?: string;
  principalSubdivision?: string;
  postcode?: string;
  localityInfo?: {
    informative?: Array<{name?: string; description?: string; order?: number}>;
  };
}

const reverseCache = new Map<string, ReverseGeoPlace>();

const HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'AharaLoopMobile/1.0 (https://aharaloop.org)',
};

function cleanStr(val?: string | null): string {
  return (val ?? '').trim();
}

function isDistinctName(
  candidate: string,
  excludeList: string[],
): boolean {
  if (!candidate || /^\d+$/.test(candidate)) {
    return false;
  }
  const lower = candidate.toLowerCase();
  return !excludeList.some(item => item && item.toLowerCase() === lower);
}

export function formatNominatimPlace(
  data: NominatimResponse,
): ReverseGeoPlace | null {
  const addr = data?.address;
  const rawDisplay = cleanStr(data?.display_name);
  if (!addr && !rawDisplay) {
    return null;
  }

  const locality =
    cleanStr(addr?.neighbourhood) ||
    cleanStr(addr?.suburb) ||
    cleanStr(addr?.quarter) ||
    cleanStr(addr?.residential) ||
    cleanStr(addr?.village) ||
    cleanStr(addr?.city_district) ||
    cleanStr(addr?.road);

  const cityName =
    cleanStr(addr?.city) ||
    cleanStr(addr?.town) ||
    cleanStr(addr?.state_district) ||
    cleanStr(addr?.county) ||
    cleanStr(addr?.village);

  const stateName = cleanStr(addr?.state);
  const postalCode = cleanStr(addr?.postcode);
  const country = cleanStr(addr?.country);

  const rawPoiCandidates = [
    cleanStr(data?.name),
    cleanStr(addr?.amenity),
    cleanStr(addr?.shop),
    cleanStr(addr?.tourism),
    cleanStr(addr?.leisure),
    cleanStr(addr?.healthcare),
    cleanStr(addr?.historic),
    cleanStr(addr?.public_building),
    cleanStr(addr?.building),
    cleanStr(addr?.office),
    cleanStr(addr?.railway),
    cleanStr(addr?.aeroway),
    cleanStr(addr?.road),
    locality,
  ];

  const landmark =
    rawPoiCandidates.find(c =>
      isDistinctName(c, [cityName, stateName, country]),
    ) ?? null;

  let placeName = '';
  if (locality && cityName && locality.toLowerCase() !== cityName.toLowerCase()) {
    placeName = `${locality}, ${cityName}`;
  } else {
    placeName = locality || cityName || stateName;
  }

  if (!placeName && rawDisplay) {
    placeName = rawDisplay
      .split(',')
      .map(part => part.trim())
      .filter(Boolean)
      .slice(0, 2)
      .join(', ');
  }

  if (!placeName) {
    return null;
  }

  const roadPart = [cleanStr(addr?.house_number), cleanStr(addr?.road)]
    .filter(Boolean)
    .join(' ')
    .trim();

  const addressParts: string[] = [];
  for (const part of [
    landmark && !landmark.toLowerCase().includes(roadPart.toLowerCase())
      ? landmark
      : '',
    roadPart,
    locality,
    cityName,
    stateName,
    postalCode,
  ]) {
    if (
      part &&
      !addressParts.some(existing => existing.toLowerCase() === part.toLowerCase())
    ) {
      addressParts.push(part);
    }
  }

  const fullAddress =
    addressParts.join(', ') ||
    (rawDisplay
      ? rawDisplay
          .split(',')
          .map(p => p.trim())
          .filter(Boolean)
          .slice(0, 4)
          .join(', ')
      : placeName);

  return {
    placeName,
    landmark,
    cityName: cityName || locality,
    stateName,
    postalCode,
    fullAddress,
  };
}

function formatPhotonFeature(feature: PhotonFeature): ReverseGeoPlace | null {
  const p = feature?.properties;
  if (!p) {
    return null;
  }
  const locality = cleanStr(p.district) || cleanStr(p.locality) || cleanStr(p.street);
  const cityName = cleanStr(p.city) || cleanStr(p.county) || cleanStr(p.locality);
  const stateName = cleanStr(p.state);
  const postalCode = cleanStr(p.postcode);
  const name = cleanStr(p.name);
  const streetPart = [cleanStr(p.housenumber), cleanStr(p.street)]
    .filter(Boolean)
    .join(' ');

  const landmark =
    [name, streetPart, locality].find(c =>
      isDistinctName(c, [cityName, stateName, cleanStr(p.country)]),
    ) ?? null;

  let placeName = '';
  if (locality && cityName && locality.toLowerCase() !== cityName.toLowerCase()) {
    placeName = `${locality}, ${cityName}`;
  } else {
    placeName = name || locality || cityName || stateName;
  }
  if (!placeName) {
    return null;
  }

  const parts: string[] = [];
  for (const part of [name, streetPart, locality, cityName, stateName, postalCode]) {
    if (
      part &&
      !parts.some(existing => existing.toLowerCase() === part.toLowerCase())
    ) {
      parts.push(part);
    }
  }

  return {
    placeName,
    landmark,
    cityName: cityName || locality || placeName,
    stateName,
    postalCode,
    fullAddress: parts.join(', '),
  };
}

function formatBigDataCloud(data: BigDataCloudResponse): ReverseGeoPlace | null {
  const locality = cleanStr(data.locality);
  const cityName = cleanStr(data.city) || locality;
  const stateName = cleanStr(data.principalSubdivision);
  const postalCode = cleanStr(data.postcode);
  const informative = (data.localityInfo?.informative ?? [])
    .map(item => cleanStr(item.name))
    .filter(name => isDistinctName(name, [cityName, stateName]));

  const landmark =
    informative.find(name => name.toLowerCase() !== locality.toLowerCase()) ||
    locality ||
    null;

  let placeName = '';
  if (locality && cityName && locality.toLowerCase() !== cityName.toLowerCase()) {
    placeName = `${locality}, ${cityName}`;
  } else {
    placeName = locality || cityName || stateName;
  }
  if (!placeName) {
    return null;
  }

  const parts: string[] = [];
  for (const part of [locality, cityName, stateName, postalCode]) {
    if (
      part &&
      !parts.some(existing => existing.toLowerCase() === part.toLowerCase())
    ) {
      parts.push(part);
    }
  }

  return {
    placeName,
    landmark,
    cityName: cityName || placeName,
    stateName,
    postalCode,
    fullAddress: parts.join(', '),
  };
}

export async function reverseGeocodeCoords(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<ReverseGeoPlace | null> {
  if (typeof fetch !== 'function') {
    return null;
  }
  const cacheKey = `${lat.toFixed(4)},${lon.toFixed(4)}`;
  const cached = reverseCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  // 1. Primary: OpenStreetMap Nominatim zoom=18 for landmark/building level
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat.toFixed(6),
    )}&lon=${encodeURIComponent(lon.toFixed(6))}&zoom=18&addressdetails=1`;
    const response = await fetch(url, {signal, headers: HEADERS});
    if (response.ok) {
      const payload = (await response.json()) as NominatimResponse;
      const formatted = formatNominatimPlace(payload);
      if (formatted) {
        reverseCache.set(cacheKey, formatted);
        return formatted;
      }
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      return null;
    }
  }

  // 2. Fallback: Komoot Photon reverse geocoding
  try {
    const url = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(
      lat.toFixed(6),
    )}&lon=${encodeURIComponent(lon.toFixed(6))}&limit=1`;
    const response = await fetch(url, {signal, headers: {Accept: 'application/json'}});
    if (response.ok) {
      const payload = (await response.json()) as {features?: PhotonFeature[]};
      const feature = payload.features?.[0];
      if (feature) {
        const formatted = formatPhotonFeature(feature);
        if (formatted) {
          reverseCache.set(cacheKey, formatted);
          return formatted;
        }
      }
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      return null;
    }
  }

  // 3. Fallback: BigDataCloud client reverse geocode (zero API key required)
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      lat.toFixed(6),
    )}&longitude=${encodeURIComponent(lon.toFixed(6))}&localityLanguage=en`;
    const response = await fetch(url, {signal, headers: {Accept: 'application/json'}});
    if (response.ok) {
      const payload = (await response.json()) as BigDataCloudResponse;
      const formatted = formatBigDataCloud(payload);
      if (formatted) {
        reverseCache.set(cacheKey, formatted);
        return formatted;
      }
    }
  } catch {
    // Offline fallback returns null
  }

  return null;
}

export async function searchPlaces(
  query: string,
  biasCoords?: Coordinates,
  signal?: AbortSignal,
): Promise<LocationSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed || typeof fetch !== 'function') {
    return [];
  }

  // 1. Primary: Nominatim search with subtle viewbox bias near current coordinates
  try {
    const biasParams = biasCoords
      ? `&viewbox=${(biasCoords.longitude - 0.5).toFixed(4)},${(
          biasCoords.latitude + 0.5
        ).toFixed(4)},${(biasCoords.longitude + 0.5).toFixed(4)},${(
          biasCoords.latitude - 0.5
        ).toFixed(4)}&bounded=0`
      : '';
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
      trimmed,
    )}&addressdetails=1&limit=6${biasParams}`;
    const response = await fetch(url, {signal, headers: HEADERS});
    if (response.ok) {
      const rows = (await response.json()) as NominatimResponse[];
      const mapped: LocationSearchResult[] = [];
      for (const row of rows) {
        const lat = Number(row.lat);
        const lon = Number(row.lon);
        const formatted = formatNominatimPlace(row);
        if (Number.isFinite(lat) && Number.isFinite(lon) && formatted) {
          mapped.push({
            id: String(row.place_id ?? `${lat}-${lon}`),
            coords: {latitude: lat, longitude: lon},
            place: formatted,
          });
        }
      }
      if (mapped.length > 0) {
        return mapped;
      }
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      return [];
    }
  }

  // 2. Fallback: Komoot Photon search
  try {
    const bias = biasCoords
      ? `&lat=${biasCoords.latitude.toFixed(4)}&lon=${biasCoords.longitude.toFixed(4)}`
      : '';
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      trimmed,
    )}&limit=6${bias}`;
    const response = await fetch(url, {signal, headers: {Accept: 'application/json'}});
    if (response.ok) {
      const payload = (await response.json()) as {features?: PhotonFeature[]};
      const mapped: LocationSearchResult[] = [];
      (payload.features ?? []).forEach((feat, index) => {
        const pair = feat.geometry?.coordinates;
        const formatted = formatPhotonFeature(feat);
        if (pair && pair.length >= 2 && formatted) {
          mapped.push({
            id: String(feat.properties?.osm_id ?? `photon-${index}`),
            coords: {latitude: pair[1], longitude: pair[0]},
            place: formatted,
          });
        }
      });
      return mapped;
    }
  } catch {
    // Ignore search failure gracefully
  }

  return [];
}

