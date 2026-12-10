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

afterEach(() => {
  jest.clearAllMocks();
});

test('Se déconnecter → efface le token et renvoie vers Explorer', async () => {
  // Utilisateur connecté (comme après un signin)
  const store = configureStore({
    reducer: { user, app },
    preloadedState: {
      user: { value: { token: 'abc123', email: 'alice@test.fr', photos: [], profile: null } },
      app: { value: { onboardingDone: true } },
    },
  });
  await render(
    <Provider store={store}>
      <ProfileScreen />
    </Provider>,
  );

  await fireEvent.press(screen.getByRole('button', { name: 'Se déconnecter' }));

  // Sans token, App.tsx ouvrira Explorer au prochain lancement
  expect(store.getState().user.value.token).toBeNull();
  expect(store.getState().app.value.onboardingDone).toBe(true); // l'onboarding n'est pas remis
  expect(mockNavigation.reset).toHaveBeenCalledWith({ index: 0, routes: [{ name: 'Explore' }] });
});
