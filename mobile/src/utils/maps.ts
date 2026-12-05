import {Linking, Platform} from 'react-native';

import {showFeedbackDialog} from '../components/common/FeedbackDialog';

export async function openDirectionsInMaps(
  latitude: number,
  longitude: number,
  label: string,
): Promise<void> {
  const encodedLabel = encodeURIComponent(label);
  const nativeUrl =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?daddr=${latitude},${longitude}&q=${encodedLabel}`
      : `geo:${latitude},${longitude}?q=${latitude},${longitude}(${encodedLabel})`;
  const webFallbackUrl = `https://www.openstreetmap.org/directions?to=${latitude}%2C${longitude}`;

  try {
    const supported = await Linking.canOpenURL(nativeUrl);
    await Linking.openURL(supported ? nativeUrl : webFallbackUrl);
  } catch {
    try {
      await Linking.openURL(webFallbackUrl);
    } catch {
      showFeedbackDialog({
        tone: 'danger',
        title: 'Maps Unavailable',
        message: 'Could not open a maps application on this device.',
        confirmLabel: 'OK',
      });
    }
  }
}
