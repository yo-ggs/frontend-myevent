import { render, screen, fireEvent } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import app from '../reducers/app';
import ProfileScreen from '../screens/ProfileScreen';

// Fausse navigation : on vérifie seulement que l'écran l'appelle correctement
const mockNavigation = { reset: jest.fn(), navigate: jest.fn(), goBack: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));

// Faux backend : GET /users/me renvoie les compteurs passés en paramètre
function mockMe(body: object) {
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ result: true, ...body }),
  }) as jest.Mock;
}

// Utilisateur connecté (comme après un signin) : nom, email et avatar viennent de Redux
async function renderProfile() {
  const store = configureStore({
    reducer: { user, app },
    preloadedState: {
      user: {
        value: {
          token: 'abc123',
          email: 'sam.laurent@gmail.com',
          photos: [],
          profile: { id: '1', firstname: 'Sam', lastname: 'Laurent', email: 'sam.laurent@gmail.com' },
        },
      },
      app: { value: { onboardingDone: true } },
    },
  });
  await render(
    <Provider store={store}>
      <ProfileScreen />
    </Provider>,
  );
  return store;
}

beforeEach(() => {
  mockMe({ stats: { created: 7, participations: 23 } });
});

afterEach(() => {
  jest.clearAllMocks();
});

test('affiche le nom et l’email du user connecté (depuis Redux)', async () => {
  await renderProfile();

  expect(await screen.findByText('Sam Laurent')).toBeTruthy();
  expect(screen.getByText('sam.laurent@gmail.com')).toBeTruthy();
});

test('affiche les compteurs renvoyés par GET /users/me, sur 2 chiffres', async () => {
  await renderProfile();

  expect(await screen.findByText('07')).toBeTruthy();
  expect(screen.getByText('23')).toBeTruthy();
  // L'appel part bien avec le token
  expect(globalThis.fetch).toHaveBeenCalledWith(
    'http://backend.test/users/me',
    expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer abc123' }) }),
  );
});

test('le back ne renvoie pas encore de stats → les compteurs restent à 00', async () => {
  mockMe({ user: { id: '1' } }); // réponse actuelle de GET /users/me, sans stats
  await renderProfile();

  expect(await screen.findAllByText('00')).toHaveLength(2);
});

test('Se déconnecter → efface le token et renvoie vers Explorer', async () => {
  const store = await renderProfile();

  // Regex : le nom du bouton contient aussi le caractère de l'icône (voir docs/architecture.md)
  await fireEvent.press(screen.getByRole('button', { name: /Se déconnecter/ }));

  // Sans token, App.tsx ouvrira Explorer au prochain lancement
  expect(store.getState().user.value.token).toBeNull();
  expect(store.getState().app.value.onboardingDone).toBe(true); // l'onboarding n'est pas remis
  expect(mockNavigation.reset).toHaveBeenCalledWith({ index: 0, routes: [{ name: 'Explore' }] });
});
