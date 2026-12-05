import {useEffect} from 'react';

import {authApi} from '../../../api/endpoints/auth.api';
import {ApiError} from '../../../api/interceptors';
import {useAuthStore} from '../../../store/authStore';

export function useAuthBootstrap() {
  const {restoreToken, setUser, clearSession, setBootstrapping} = useAuthStore();

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      try {
        const token = await restoreToken();
        if (!token) {
          return;
        }
        const profile = await authApi.me();
        if (!mounted) {
          return;
        }
        if (
          profile.account_status === 'SUSPENDED' ||
          profile.account_status === 'DEACTIVATED'
        ) {
          await clearSession();
          return;
        }
        setUser(profile);
      } catch (err) {
        const apiErr = err as Partial<ApiError> | undefined;
        if (mounted && (apiErr?.status === 401 || apiErr?.status === 403)) {
          await clearSession();
        }
      } finally {
        if (mounted) {
          setBootstrapping(false);
        }
      }
    };

    bootstrap();

    return () => {
      mounted = false;
    };
  }, [clearSession, restoreToken, setBootstrapping, setUser]);
}

