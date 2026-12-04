import axios, {AxiosError} from 'axios';

export interface ApiError {
  status: number;
  message: string;
  isNetworkError: boolean;
}

export function normalizeApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{detail?: string | Array<{msg?: string}>}>;
    if (!axiosErr.response) {
      return {
        status: 0,
        message: 'Network error. Please check your internet connection.',
        isNetworkError: true,
      };
    }

    const detail = axiosErr.response.data?.detail;
    let message = 'Something went wrong. Please try again.';
    if (typeof detail === 'string') {
      message = detail;
    } else if (Array.isArray(detail) && detail.length > 0 && detail[0]?.msg) {
      message = detail[0].msg;
    }

    return {
      status: axiosErr.response.status,
      message,
      isNetworkError: false,
    };
  }

  return {
    status: 0,
    message: 'An unexpected error occurred.',
    isNetworkError: false,
  };
}

