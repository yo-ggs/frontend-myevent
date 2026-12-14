import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import Explosion from '../components/ui/Explosion';
import SignUpScreen from '../screens/auth/SignUpScreen';

// ---------- Faux modules ----------

const mockNavigation = { navigate: jest.fn(), reset: jest.fn(), goBack: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));

// L'écran envoie le formulaire avec le fetch d'expo/fetch : on le remplace par un faux
const mockFetch = jest.fn();
jest.mock('expo/fetch', () => ({
  fetch: (...args: unknown[]) => mockFetch(...args),
}));

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({ File: class {} }));

// L'explosion est remplacée par un faux dans jest.setup.js : elle se termine tout de suite.
// Vrai si elle a été affichée (avec le fond prune si withBackground vaut true)
const explosionShown = (withBackground: boolean) =>
  (Explosion as jest.Mock).mock.calls.some(
    ([props]) => props.visible && !!props.withBackground === withBackground,
  );

// ---------- Outils ----------

const renderScreen = async () => {
  const store = configureStore({ reducer: { user } });
  await render(
    <Provider store={store}>
      <SignUpScreen />
    </Provider>,
  );
  return store;
};

const fillAndSubmit = async () => {
  await fireEvent.changeText(screen.getByPlaceholderText('Prénom'), 'Alice');
  await fireEvent.changeText(screen.getByPlaceholderText('Nom'), 'Martin');
  await fireEvent.changeText(screen.getByPlaceholderText('Adresse email'), 'alice@test.fr');
  await fireEvent.changeText(screen.getByPlaceholderText('Mot de passe'), 'motdepasse');
  await fireEvent.press(screen.getByRole('button', { name: 'Créer mon compte' }));
};

afterEach(() => {
  jest.clearAllMocks();
});

// ---------- Tests ----------

test('compte créé → écran de validation de l’e-mail, sans confettis (ils viennent après la validation)', async () => {
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      result: true,
      token: 'abc123',
      user: { email: 'alice@test.fr', firstname: 'Alice', lastname: 'Martin' },
    }),
  });
  const store = await renderScreen();

  await fillAndSubmit();

  await waitFor(() =>
    expect(mockNavigation.navigate).toHaveBeenCalledWith('VerifyEmail', {
      email: 'alice@test.fr',
    }),
  );
  expect(explosionShown(true)).toBe(false);
  expect(store.getState().user.value.token).toBe('abc123');
});

test('le backend refuse → pas d’explosion, on reste sur l’inscription', async () => {
  mockFetch.mockResolvedValue({
    ok: false,
    json: async () => ({ result: false, error: 'Cet e-mail est déjà utilisé.' }),
  });
  await renderScreen();

  await fillAndSubmit();

  await waitFor(() => expect(mockFetch).toHaveBeenCalled());
  expect(explosionShown(true)).toBe(false);
  expect(mockNavigation.navigate).not.toHaveBeenCalled();
});

test('le lien « politique de confidentialité » ouvre la page Confidentialité', async () => {
  await renderScreen();

  await fireEvent.press(screen.getByRole('link', { name: 'politique de confidentialité' }));

  expect(mockNavigation.navigate).toHaveBeenCalledWith('Privacy');
});
