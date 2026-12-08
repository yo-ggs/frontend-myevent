jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// SafeAreaView (utilisé par <Screen />) a besoin d'un provider : on utilise le mock fourni par la librairie
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// react-native-maps (carte de l'onboarding) utilise un module natif absent dans Jest :
// on remplace la carte et ses marqueurs par de simples <View>
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Mock = (props) => React.createElement(View, props, props.children);
  return {
    __esModule: true,
    default: Mock,
    Marker: Mock,
    Callout: Mock,
    Circle: Mock,
    PROVIDER_GOOGLE: 'google',
  };
});

// Adresse du backend pour les tests (le .env n'est pas lu par Jest)
process.env.EXPO_PUBLIC_BACKEND_URL = 'http://backend.test';
