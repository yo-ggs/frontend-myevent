import { render, screen } from "@testing-library/react-native";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import user from "../reducers/user";
import app from "../reducers/app";
import RootNavigator from "../navigation/RootNavigator";

// Simule l'état rechargé par redux-persist au redémarrage de l'app
const renderWithState = async (token: string | null, onboardingDone: boolean) => {
  const store = configureStore({
    reducer: { user, app },
    preloadedState: {
      user: {
        value: { token, email: "alice@test.fr", firstname: "Alice", lastname: "Martin", onboardingDone: true, photos: [] },
      },
      app: { value: { onboardingDone } },
    },
  });
  await render(
    <Provider store={store}>
      <RootNavigator />
    </Provider>,
  );
};

test("token sauvegardé → reste connecté et ouvre l'Accueil", async () => {
  await renderWithState("abc123", true);
  expect(await screen.findByText("HomeScreen")).toBeOnTheScreen();
});

test("pas de token, onboarding déjà vu → écran Explorer", async () => {
  await renderWithState(null, true);
  expect(await screen.findByText("ExploreScreen")).toBeOnTheScreen();
});

test("pas de token, premier lancement → onboarding", async () => {
  await renderWithState(null, false);
  expect(await screen.findByText("OnBoarding1")).toBeOnTheScreen();
});
