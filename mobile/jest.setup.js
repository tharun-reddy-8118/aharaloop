jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly',
  },
  setGenericPassword: jest.fn(async () => true),
  getGenericPassword: jest.fn(async () => false),
  resetGenericPassword: jest.fn(async () => true),
}));

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const {View} = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop) => (props: Record<string, unknown>) =>
        React.createElement(View, {...props, testID: `icon-${String(prop)}`}),
    },
  );
});

jest.mock('@maplibre/maplibre-react-native', () => {
  const React = require('react');
  const {View} = require('react-native');
  const MockMap = (props: Record<string, unknown>) =>
    React.createElement(View, {...props, testID: 'mock-maplibre-map'});
  const MockCamera = (props: Record<string, unknown>) =>
    React.createElement(View, {...props, testID: 'mock-maplibre-camera'});
  const MockAnnotation = (props: Record<string, unknown>) =>
    React.createElement(View, {...props, testID: 'mock-maplibre-annotation'});
  return {
    Map: MockMap,
    Camera: MockCamera,
    ViewAnnotation: MockAnnotation,
    Callout: MockAnnotation,
  };
});

jest.mock('@react-native-community/geolocation', () => ({
  getCurrentPosition: jest.fn(),
}));

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(async () => ({assets: []})),
}));
