import {Platform} from 'react-native';

// Set your Vercel HTTPS origin (without trailing slash) once deployed to test on a physical phone,
// e.g. 'https://aharaloop-api.vercel.app'
const DEPLOYED_BACKEND_URL: string | null =
  'https://backend-sand-one-34.vercel.app';

const LOCAL_MEDIA_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:8000'
    : 'http://localhost:8000';

const MEDIA_BASE_URL = DEPLOYED_BACKEND_URL ?? LOCAL_MEDIA_URL;

export function resolveMediaUrl(url: string): string {
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  return `${MEDIA_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

export const ENV = {
  APP_NAME: 'AharaLoop',
  API_BASE_URL: `${MEDIA_BASE_URL}/api/v1`,
  MEDIA_BASE_URL,
  MAP_STYLE_URL: 'https://tiles.openfreemap.org/styles/liberty',
  REQUEST_TIMEOUT_MS: 15000,
} as const;
