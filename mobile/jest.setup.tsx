// Native modules have no JS fallback in Jest: use the library mock and a View-based map.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

jest.mock('react-native-maps', () => {
  const { forwardRef } = require('react');
  const { View } = require('react-native');
  const MapView = forwardRef((props: object, _ref: unknown) => <View {...props} />);
  return { __esModule: true, default: MapView, Polyline: (props: object) => <View {...props} /> };
});
