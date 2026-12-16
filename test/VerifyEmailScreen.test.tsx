import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import app from '../reducers/app';
import Explosion from '../components/ui/Explosion';
import VerifyEmailScreen from '../screens/auth/VerifyEmailScreen';

// Fausse navigation : l'écran reçoit l'e-mail en paramètre
const mockReset = jest.fn();
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn(), reset: mockReset }),
  useRoute: () => ({ params: { email: 'sam@test.fr' } }),
}));

// L'explosion est remplacée par un faux dans jest.setup.js : elle se termine tout de suite.
const explosionProps = () =>
  (Explosion as jest.Mock).mock.calls.map(([props]) => props).find((props) => props.visible);

// Simule GET /users/me : le compte est validé ou pas encore
const mockBackend = (isVerified: boolean) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ result: true, user: { isVerified } }),
  } as Response);

// pendingInviteToken : lien d'invitation ouvert avant l'inscription (écran Join)
const renderScreen = async (pendingInviteToken: string | null = null) => {
  const store = configureStore({
    reducer: { user, app },
    preloadedState: {
      app: { value: { onboardingDone: true, pendingInviteToken } },
      user: {
        value: {
          token: 'abc',
          email: 'sam@test.fr',
          photos: [],
          profile: { id: 'u1', firstname: 'Sam', lastname: 'Laurent', email: 'sam@test.fr' },
        },
      },
    },
  });
  await render(
    <Provider store={store}>
      <VerifyEmailScreen />
    </Provider>,
  );
};

beforeEach(() => jest.useFakeTimers());

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  mockReset.mockClear();
  (Explosion as jest.Mock).mockClear();
});

test('e-mail validé → confettis avec « Bienvenue Sam », puis l’Accueil', async () => {
  mockBackend(true);
  await renderScreen();

  // La vérification se fait toutes les 3 secondes
  await act(() => jest.advanceTimersByTimeAsync(3000));

  expect(explosionProps()).toMatchObject({
    withBackground: true,
    title: 'Bienvenue Sam',
    message: "Prêt pour ton premier event ? C'est parti !",
  });
  expect(mockReset).toHaveBeenCalledWith({
    index: 0,
    routes: [{ name: 'TabNavigator', params: { screen: 'Home' } }],
  });
});

test('e-mail pas encore validé → pas de confettis, on reste sur l’écran', async () => {
  mockBackend(false);
  await renderScreen();

  await act(() => jest.advanceTimersByTimeAsync(3000));

  expect(explosionProps()).toBeUndefined();
  expect(mockReset).not.toHaveBeenCalled();
});

test("lien d'invitation en attente → après les confettis, ouvre Join par-dessus l'Accueil", async () => {
  mockBackend(true);
  await renderScreen('tok123');

  await act(() => jest.advanceTimersByTimeAsync(3000));

  expect(mockReset).toHaveBeenCalledWith({
    index: 1,
    routes: [{ name: 'TabNavigator' }, { name: 'Join', params: { inviteToken: 'tok123' } }],
  });
});

test('adresse corrigée → le lien part à la nouvelle adresse, affichée à l’écran', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ result: true, email: 'sam.l@test.fr', user: { isVerified: false } }),
  } as Response);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await renderScreen();

  await fireEvent.changeText(screen.getByPlaceholderText('Adresse email'), ' sam.l@test.fr ');
  await fireEvent.press(screen.getByText("Renvoyer l'e-mail"));

  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toContain('/users/resend-email');
  expect(JSON.parse(String(options?.body))).toEqual({ email: 'sam.l@test.fr' });
  expect(screen.getByText(/envoyé à sam\.l@test\.fr/)).toBeTruthy();
  expect(Alert.alert).toHaveBeenCalledWith(
    'E-mail',
    'Un nouveau lien a été envoyé à sam.l@test.fr.',
  );
});
