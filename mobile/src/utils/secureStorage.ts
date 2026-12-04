import * as Keychain from 'react-native-keychain';

const TOKEN_SERVICE = 'com.aharaloop.auth.jwt';
const TOKEN_USERNAME = 'aharaloop_access_token';

export async function saveAccessToken(token: string): Promise<void> {
  await Keychain.setGenericPassword(TOKEN_USERNAME, token, {
    service: TOKEN_SERVICE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function getAccessToken(): Promise<string | null> {
  try {
    const creds = await Keychain.getGenericPassword({service: TOKEN_SERVICE});
    if (creds && creds.password) {
      return creds.password;
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearAccessToken(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({service: TOKEN_SERVICE});
  } catch {
    // Ignore errors if no credentials exist
  }
}

