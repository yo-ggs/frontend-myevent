import { render, screen } from '@testing-library/react-native';
import App from '../App';

// Laisser le vrai minuteur de l’intro et la restauration Redux avancer ensemble.
test("ouvre l'onboarding au premier lancement", async () => {
  await render(<App />);
  expect(screen.queryByText('Passer')).toBeNull();
  expect(await screen.findByText('Passer', {}, { timeout: 10000 })).toBeOnTheScreen();
}, 20000);
