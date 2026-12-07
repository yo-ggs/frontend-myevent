import { render, screen } from '@testing-library/react-native';
import App from '../App';

test("affiche le texte d'accueil", async () => {
  await render(<App />);
  expect(await screen.findByText(/Open up App/)).toBeOnTheScreen();
});
