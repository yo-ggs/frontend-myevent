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
  // La carte expose animateToRegion (recentrage de la carte Explorer) ; le test peut le vérifier
  const MapView = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ animateToRegion: MapView.animateToRegion }));
    return React.createElement(View, props, props.children);
  });
  MapView.animateToRegion = jest.fn();
  return {
    __esModule: true,
    default: MapView,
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

// expo-audio (micro et sons de l'assistant IA) : module natif absent dans Jest.
// Faux enregistreur : record() / stop() ne font rien, et l'enregistrement est toujours file:///voix.m4a.
// Un test peut lire mockRecorder, simuler le volume du micro avec mockRecorderState({ metering, durationMillis })
// (require('expo-audio')), ou changer la permission.
jest.mock('expo-audio', () => {
  const React = require('react');
  const mockRecorder = {
    uri: 'file:///voix.m4a',
    isRecording: false,
    prepareToRecordAsync: jest.fn(async () => {}),
    record: jest.fn(),
    stop: jest.fn(async () => {}),
  };
  const mockPlayer = {
    isLoaded: true,
    volume: 1,
    play: jest.fn(),
    seekTo: jest.fn(async () => {}),
  };
  // La voix de l'IA (useAudioPlayer(null) : un fichier MP3 par phrase). Par défaut, chaque phrase
  // « finit » tout de suite (événement didJustFinish) : le micro se relance sans attendre.
  // Un test peut lire mockVoice.replace (ce qui a été lu) ou changer mockVoice.play.
  const voiceListeners = new Set();
  const mockVoiceFinished = () =>
    voiceListeners.forEach((listener) => listener({ didJustFinish: true }));
  const mockVoice = {
    volume: 1,
    replace: jest.fn(),
    play: jest.fn(mockVoiceFinished),
    pause: jest.fn(),
    addListener: jest.fn((_event, listener) => {
      voiceListeners.add(listener);
      return { remove: () => voiceListeners.delete(listener) };
    }),
  };
  // État de l'enregistreur partagé avec les écrans affichés (le hook se met à jour quand on le change)
  let state = { metering: -160, durationMillis: 0 };
  const listeners = new Set();
  return {
    mockRecorder,
    mockPlayer,
    mockVoice,
    mockVoiceFinished,
    mockRecorderState: (next) => {
      state = next;
      listeners.forEach((listener) => listener(next));
    },
    RecordingPresets: { HIGH_QUALITY: {} },
    useAudioRecorder: () => mockRecorder,
    useAudioRecorderState: () => {
      const [current, setCurrent] = React.useState(state);
      React.useEffect(() => {
        listeners.add(setCurrent);
        return () => listeners.delete(setCurrent);
      }, []);
      return current;
    },
    // Un son (ding, carillon) : mockPlayer ; sans fichier au départ, la voix de l'IA : mockVoice
    useAudioPlayer: (source) => (source ? mockPlayer : mockVoice),
    requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
    setAudioModeAsync: jest.fn(async () => {}),
  };
});

// expo-speech (voix de l'assistant IA) : on vérifie seulement ce qui serait dit
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(async () => {}) }));

// Bulles d'aide de la première utilisation (components/CoachMarks) : jamais affichées dans les tests
// des écrans, sinon elles recouvrent tout. Le vrai composant est testé dans test/CoachMarks.test.tsx.
jest.mock('./components/CoachMarks', () => ({
  __esModule: true,
  default: () => null,
  CoachTarget: ({ children }) => children,
}));
