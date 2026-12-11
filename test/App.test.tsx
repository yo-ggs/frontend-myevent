import { act, render, screen } from '@testing-library/react-native';
import App from '../App';

// Au tout premier lancement, l'app ouvre l'onboarding (onboardingDone = false)
test("ouvre l'onboarding au premier lancement", async () => {
  jest.useFakeTimers();
  await render(<App />);
  // L'écran d'ouverture dure 4 secondes : on avance le temps
  await act(() => jest.advanceTimersByTime(4000));
  jest.useRealTimers();
  expect(await screen.findByText('Passer')).toBeOnTheScreen();
});
