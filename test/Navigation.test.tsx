import { render, screen } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import app from '../reducers/app';
import { StackNavigator } from '../App';

// Simule l'état rechargé par redux-persist au redémarrage de l'app
const renderWithState = async (token: string | null, onboardingDone: boolean) => {
  const store = configureStore({
    reducer: { user, app },
    preloadedState: {
      user: { value: { token, email: 'alice@test.fr', photos: [], profile: null } },
      app: { value: { onboardingDone } },
    },
  });
  await render(
    <Provider store={store}>
      <StackNavigator />
    </Provider>,
  );
};

test("token sauvegardé → reste connecté et ouvre l'Accueil", async () => {
  await renderWithState('abc123', true);
  // Sans prénom dans le profil, l'Accueil affiche « Salut ! »
  expect(await screen.findByText('Salut !')).toBeOnTheScreen();
});

test('pas de token, onboarding déjà vu → écran Explorer', async () => {
  await renderWithState(null, true);
  expect(await screen.findByText('ExploreScreen')).toBeOnTheScreen();
});

test('pas de token, premier lancement → onboarding', async () => {
  await renderWithState(null, false);
  expect(await screen.findByText('Passer')).toBeOnTheScreen();
});
