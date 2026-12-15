import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import app from '../reducers/app';
import JoinScreen from '../screens/event/JoinScreen';

// Fausse navigation : l'écran reçoit le token du lien en paramètre
const mockNavigation = { replace: jest.fn(), reset: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({ params: { inviteToken: 'tok123' } }),
}));

// Fausse réponse de POST /events/join/:inviteToken
const mockBackend = (body: object) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, status: 200, json: async () => body } as Response);

// token : connecté (string) ou pas (null). pendingInviteToken : lien gardé avant la connexion
const renderScreen = async (token: string | null, pendingInviteToken: string | null = null) => {
  const store = configureStore({
    reducer: { user, app },
    preloadedState: {
      user: { value: { token, email: null, photos: [], profile: null } },
      app: { value: { onboardingDone: true, pendingInviteToken } },
    },
  });
  await render(
    <Provider store={store}>
      <JoinScreen />
    </Provider>,
  );
  return store;
};

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test("connecté → rejoint l'event puis ouvre sa fiche", async () => {
  const fetchSpy = mockBackend({ result: true, eventId: 'ev1' });
  await renderScreen('abc');

  await waitFor(() =>
    expect(mockNavigation.replace).toHaveBeenCalledWith('EventDetail', { eventId: 'ev1' }),
  );
  expect(fetchSpy).toHaveBeenCalledWith(
    expect.stringContaining('/events/join/tok123'),
    expect.objectContaining({ method: 'POST', headers: { Authorization: 'Bearer abc' } }),
  );
});

test('connecté avec un lien en attente → le lien en attente est effacé', async () => {
  mockBackend({ result: true, eventId: 'ev1' });
  const store = await renderScreen('abc', 'tok123');

  await waitFor(() => expect(mockNavigation.replace).toHaveBeenCalled());
  expect(store.getState().app.value.pendingInviteToken).toBeNull();
});

test('pas connecté → garde le lien et ouvre la connexion, sans appeler le backend', async () => {
  const fetchSpy = mockBackend({ result: true, eventId: 'ev1' });
  const store = await renderScreen(null);

  expect(store.getState().app.value.pendingInviteToken).toBe('tok123');
  expect(mockNavigation.replace).toHaveBeenCalledWith('Login');
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("lien invalide → affiche l'erreur du backend et un bouton vers l'Accueil", async () => {
  mockBackend({ result: false, error: "Ce lien d'invitation n'est pas valide." });
  await renderScreen('abc');

  expect(await screen.findByText("Ce lien d'invitation n'est pas valide.")).toBeOnTheScreen();
  expect(mockNavigation.replace).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole('button', { name: "Retour à l'accueil" }));
  expect(mockNavigation.reset).toHaveBeenCalledWith({
    index: 0,
    routes: [{ name: 'TabNavigator' }],
  });
});

test('serveur injoignable → message de connexion', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('réseau'));
  await renderScreen('abc');

  expect(
    await screen.findByText('Impossible de joindre le serveur. Vérifie ta connexion.'),
  ).toBeOnTheScreen();
});
