import { render, screen, fireEvent } from '@testing-library/react-native';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';

// Fausse navigation, avec l'email déjà tapé sur « Se connecter » en paramètre
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn() };
let mockParams: { email?: string } | undefined;
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({ params: mockParams }),
}));

// Remplace fetch par une fausse réponse du backend
const mockFetch = (status: number, body: object) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  } as Response);

const send = () => fireEvent.press(screen.getByRole('button', { name: 'Envoyer le lien' }));

beforeEach(() => {
  mockParams = undefined;
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test("pré-remplit l'email tapé sur l'écran « Se connecter »", async () => {
  mockParams = { email: 'alice@test.fr' };
  await render(<ForgotPasswordScreen />);

  expect(screen.getByPlaceholderText('Adresse email').props.value).toBe('alice@test.fr');
});

test('envoie l’email sans espaces à POST /users/forgot-password', async () => {
  const fetchSpy = mockFetch(200, { result: true });
  await render(<ForgotPasswordScreen />);

  await fireEvent.changeText(screen.getByPlaceholderText('Adresse email'), '  alice@test.fr ');
  await send();

  await screen.findByText(/tu vas recevoir un e-mail/);
  expect(fetchSpy).toHaveBeenCalledWith(
    expect.stringMatching(/\/users\/forgot-password$/),
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'alice@test.fr' }),
    }),
  );
});

test('succès → message de confirmation, le formulaire disparaît', async () => {
  mockFetch(200, { result: true });
  await render(<ForgotPasswordScreen />);

  await fireEvent.changeText(screen.getByPlaceholderText('Adresse email'), 'alice@test.fr');
  await send();

  expect(
    await screen.findByText(/Si un compte existe pour alice@test.fr, tu vas recevoir un e-mail/),
  ).toBeTruthy();
  expect(screen.queryByPlaceholderText('Adresse email')).toBeNull();
});

test('erreur du backend → affiche le message', async () => {
  mockFetch(500, { result: false, error: "L'e-mail n'a pas pu être envoyé." });
  await render(<ForgotPasswordScreen />);

  await fireEvent.changeText(screen.getByPlaceholderText('Adresse email'), 'alice@test.fr');
  await send();

  expect(await screen.findByText("L'e-mail n'a pas pu être envoyé.")).toBeTruthy();
  expect(screen.getByPlaceholderText('Adresse email')).toBeTruthy(); // on peut réessayer
});

test('serveur injoignable → message réseau', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network request failed'));
  await render(<ForgotPasswordScreen />);

  await fireEvent.changeText(screen.getByPlaceholderText('Adresse email'), 'alice@test.fr');
  await send();

  expect(await screen.findByText(/Impossible de joindre le serveur/)).toBeTruthy();
});

test('email vide → bouton désactivé, aucun appel', async () => {
  const fetchSpy = mockFetch(200, { result: true });
  await render(<ForgotPasswordScreen />);

  await send();

  expect(fetchSpy).not.toHaveBeenCalled();
});

test('« Retour à la connexion » revient à l’écran précédent', async () => {
  await render(<ForgotPasswordScreen />);

  await fireEvent.press(screen.getByText('Retour à la connexion'));

  expect(mockNavigation.goBack).toHaveBeenCalled();
});
