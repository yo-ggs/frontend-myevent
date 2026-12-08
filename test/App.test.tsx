import { render, screen } from "@testing-library/react-native";
import App from "../App";

// Au tout premier lancement, l'app ouvre l'onboarding (onboardingDone = false)
test("ouvre l'onboarding au premier lancement", async () => {
  await render(<App />);
  expect(await screen.findByText("Passer")).toBeOnTheScreen();
});
