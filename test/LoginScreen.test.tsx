import { render, screen, fireEvent } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import app, { setPendingInvite } from '../reducers/app';
import LoginScreen from '../screens/auth/LoginScreen';

// Fausse navigation : on vérifie seulement que l'écran l'appelle correctement
const mockNavigation = { reset: jest.fn(), navigate: jest.fn(), goBack: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));

// Remplace fetch par une fausse réponse du backend
const mockFetch = (status: number, body: object) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  } as Response);

// pendingInviteToken : lien d'invitation ouvert avant la connexion (écran Join)
const renderScreen = async (pendingInviteToken?: string) => {
  const store = configureStore({ reducer: { user, app } }); // store sans persistance
  if (pendingInviteToken) store.dispatch(setPendingInvite(pendingInviteToken));
  await render(
    <Provider store={store}>
      <LoginScreen />
    </Provider>,
  );
  return store;
};

const fillAndSubmit = async (email: string, password: string) => {
  await fireEvent.changeText(screen.getByPlaceholderText('Adresse email'), email);
  await fireEvent.changeText(screen.getByPlaceholderText('Mot de passe'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Se connecter' }));
};

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test("bons identifiants → enregistre le user et ouvre l'Accueil", async () => {
  mockFetch(200, {
    result: true,
    token: 'abc123',
    user: { email: 'alice@test.fr', firstname: 'Alice', lastname: 'Martin', onboardingDone: true },
  });
  const store = await renderScreen();

  await fillAndSubmit('alice@test.fr', 'motdepasse');

  await screen.findByPlaceholderText('Adresse email'); // laisse le fetch se terminer
  expect(store.getState().user.value.token).toBe('abc123');
  expect(store.getState().user.value.profile?.firstname).toBe('Alice');
  expect(mockNavigation.reset).toHaveBeenCalledWith({
    index: 0,
    routes: [{ name: 'TabNavigator', params: { screen: 'Home' } }],
  });
});

test("connexion avec onboardingDone false côté backend → ouvre quand même l'Accueil (pas l'onboarding)", async () => {
  mockFetch(200, {
    result: true,
    token: 'abc123',
    user: { email: 'alice@test.fr', firstname: 'Alice', lastname: 'Martin', onboardingDone: false },
  });
  await renderScreen();

  await fillAndSubmit('alice@test.fr', 'motdepasse');

  await screen.findByPlaceholderText('Adresse email');
  expect(mockNavigation.reset).toHaveBeenCalledWith({
    index: 0,
    routes: [{ name: 'TabNavigator', params: { screen: 'Home' } }],
  });
});

test("mauvais identifiants → affiche l'erreur du backend", async () => {
  mockFetch(401, { result: false, error: 'Email ou mot de passe incorrect' });
  const store = await renderScreen();

  await fillAndSubmit('alice@test.fr', 'mauvais');

  expect(await screen.findByText('Email ou mot de passe incorrect')).toBeOnTheScreen();
  expect(store.getState().user.value.token).toBeNull();
  expect(mockNavigation.reset).not.toHaveBeenCalled();
});

test("email non validé (403) → envoie vers l'écran de validation", async () => {
  mockFetch(403, {
    result: false,
    error: 'Veuillez valider votre adresse e-mail avant de vous connecter.',
  });
  await renderScreen();

  await fillAndSubmit('alice@test.fr', 'motdepasse');

  await screen.findByPlaceholderText('Adresse email');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('VerifyEmail', { email: 'alice@test.fr' });
});

test("lien « Créer mon compte » → écran d'inscription", async () => {
  await renderScreen();

  await fireEvent.press(screen.getByRole('link', { name: 'Créer mon compte' }));

  expect(mockNavigation.navigate).toHaveBeenCalledWith('SignUp');
});

test("lien d'invitation en attente → après la connexion, ouvre Join par-dessus l'Accueil", async () => {
  mockFetch(200, {
    result: true,
    token: 'abc123',
    user: { email: 'alice@test.fr', firstname: 'Alice', lastname: 'Martin' },
  });
  await renderScreen('tok123');

  await fillAndSubmit('alice@test.fr', 'motdepasse');

  await screen.findByPlaceholderText('Adresse email');
  expect(mockNavigation.reset).toHaveBeenCalledWith({
    index: 1,
    routes: [{ name: 'TabNavigator' }, { name: 'Join', params: { inviteToken: 'tok123' } }],
  });
});

test('« Mot de passe oublié ? » ouvre l’écran avec l’email déjà tapé', async () => {
  await renderScreen();

  await fireEvent.changeText(screen.getByPlaceholderText('Adresse email'), ' alice@test.fr ');
  await fireEvent.press(screen.getByText('Mot de passe oublié ?'));

  expect(mockNavigation.navigate).toHaveBeenCalledWith('ForgotPassword', {
    email: 'alice@test.fr',
  });
});
