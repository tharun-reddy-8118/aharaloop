import axios from 'axios';

import {ENV} from '../config/env';
import {useAuthStore} from '../store/authStore';
import {normalizeApiError} from './interceptors';

export const apiClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: ENV.REQUEST_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(config => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  response => response,
  async error => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const store = useAuthStore.getState();
      if (store.token) {
        await store.clearSession();
      }
    }
    return Promise.reject(normalizeApiError(error));
  },
);

