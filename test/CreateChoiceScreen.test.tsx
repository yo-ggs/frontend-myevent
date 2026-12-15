import { render, screen, fireEvent } from '@testing-library/react-native';
import CreateChoiceScreen from '../screens/event/CreateChoiceScreen';

// Fausse navigation : on vérifie seulement l'écran ouvert
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));

afterEach(() => jest.clearAllMocks());

test('« Manuellement » ouvre le formulaire', async () => {
  await render(<CreateChoiceScreen />);

  await fireEvent.press(screen.getByRole('button', { name: 'Manuellement' }));

  expect(mockNavigation.navigate).toHaveBeenCalledWith('CreateEvent');
});

test('« Avec l’assistant IA » ouvre l’assistant', async () => {
  await render(<CreateChoiceScreen />);

  await fireEvent.press(screen.getByRole('button', { name: 'Avec l’assistant IA' }));

  expect(mockNavigation.navigate).toHaveBeenCalledWith('EventAssistant');
});
