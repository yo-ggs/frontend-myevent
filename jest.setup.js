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

// Explosion de confettis (components/ui/Explosion) : dans les tests, on ne joue pas l'animation.
// Dès qu'elle s'affiche, elle se termine tout de suite (onFinish), pour que la suite du parcours continue.
// C'est un jest.fn : un test peut vérifier qu'elle a été affichée, avec ou sans fond (voir explosionShown dans les tests).
jest.mock('./components/ui/Explosion', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: jest.fn(({ visible, onFinish }) => {
      React.useEffect(() => {
        if (visible) onFinish();
      }, [visible]);
      return null;
    }),
  };
});

// expo-linking : sans Expo Go, createURL ne connaît pas l'adresse de l'app (pas de manifeste) et plante.
// Dans les tests, le lien a toujours la même forme : exp://test/--/<chemin>
jest.mock('expo-linking', () => ({
  createURL: (path) => `exp://test/--/${path.replace(/^\//, '')}`,
}));

// expo-audio (micro de l'assistant IA) : module natif absent dans Jest.
// Faux enregistreur : record() / stop() ne font rien, et l'enregistrement est toujours file:///voix.m4a.
// Un test peut lire mockRecorder (require('expo-audio').mockRecorder) ou changer la permission.
jest.mock('expo-audio', () => {
  const mockRecorder = {
    uri: 'file:///voix.m4a',
    prepareToRecordAsync: jest.fn(async () => {}),
    record: jest.fn(),
    stop: jest.fn(async () => {}),
  };
  return {
    mockRecorder,
    RecordingPresets: { HIGH_QUALITY: {} },
    useAudioRecorder: () => mockRecorder,
    requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
    setAudioModeAsync: jest.fn(async () => {}),
  };
});

// expo-speech (voix de l'assistant IA) : on vérifie seulement ce qui serait dit
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(async () => {}) }));
