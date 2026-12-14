import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import CreatePostScreen from '../screens/event/CreatePostScreen';

// Modules natifs (galerie, fichiers, envoi de fichiers) : non utilisés dans ces tests
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({ File: jest.fn() }));
jest.mock('expo/fetch', () => ({ fetch: jest.fn() }));

// Fausse navigation : les paramètres changent selon le test (nouveau post ou modification)
const mockGoBack = jest.fn();
let mockParams: object = {};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ goBack: mockGoBack, canGoBack: () => true, navigate: jest.fn() }),
  useRoute: () => ({ params: mockParams }),
}));

const photo = (n: number) => ({
  url: `https://res.cloudinary.com/test/photo${n}.jpg`,
  publicId: `photo${n}`,
});

// Post existant, publié par l'utilisateur connecté
const existingPost = {
  _id: 'pub1',
  event: 'ev1',
  author: { _id: 'u-me', firstname: 'Sam', lastname: 'Laurent' },
  kind: 'post',
  pinned: false,
  createdAt: '2026-12-08T15:00:00.000Z',
  post: {
    content: 'Le DJ a confirmé',
    url: 'https://cagnotte.test',
    media: [photo(1), photo(2)],
    likes: [],
    comments: [],
  },
};

const renderScreen = async () => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: {
        value: {
          token: 'abc',
          email: 'sam@test.fr',
          photos: [],
          profile: { id: 'u-me', firstname: 'Sam', lastname: 'Laurent', email: 'sam@test.fr' },
        },
      },
    },
  });
  await render(
    <Provider store={store}>
      <CreatePostScreen />
    </Provider>,
  );
};

// fetch est déjà un faux dans l'environnement de test : on repart d'un historique d'appels vide
const okFetch = () => {
  const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ result: true }),
  } as Response);
  spy.mockClear();
  return spy;
};

afterEach(() => {
  jest.restoreAllMocks();
  mockGoBack.mockClear();
});

test('nouveau post → « Publier » envoie POST /events/:id/publications (4 photos max)', async () => {
  mockParams = { eventId: 'ev1', eventTitle: 'Rooftop d’hiver' };
  const spy = okFetch();
  await renderScreen();

  expect(screen.getByText('Nouveau post')).toBeOnTheScreen();
  expect(screen.getByText('Photos (0/4)')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByPlaceholderText('Quoi de neuf pour l’event ?'), 'Salut');
  await fireEvent.press(screen.getByText('Publier'));

  await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
  const [url, init] = spy.mock.calls[0];
  expect(String(url)).toBe('http://backend.test/events/ev1/publications');
  expect((init as RequestInit).method).toBe('POST');
  expect(JSON.parse(String((init as RequestInit).body))).toEqual({
    kind: 'post',
    post: { content: 'Salut', media: [] },
  });
});

test('modification → champs pré-remplis, photo retirée, « Enregistrer » envoie PUT /publications/:id', async () => {
  mockParams = { eventId: 'ev1', eventTitle: 'Rooftop d’hiver', publication: existingPost };
  const spy = okFetch();
  await renderScreen();

  expect(screen.getByText('Modifier le post')).toBeOnTheScreen();
  expect(screen.getByDisplayValue('Le DJ a confirmé')).toBeOnTheScreen();
  expect(screen.getByDisplayValue('https://cagnotte.test')).toBeOnTheScreen();
  expect(screen.getByText('Photos (2/4)')).toBeOnTheScreen();

  await fireEvent.press(screen.getAllByLabelText('Retirer la photo')[1]); // retire la photo 2
  expect(screen.getByText('Photos (1/4)')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByDisplayValue('Le DJ a confirmé'), 'Le DJ arrive à 21h');
  await fireEvent.changeText(screen.getByDisplayValue('https://cagnotte.test'), '');
  await fireEvent.press(screen.getByText('Enregistrer'));

  await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
  const [url, init] = spy.mock.calls[0];
  expect(String(url)).toBe('http://backend.test/publications/pub1');
  expect((init as RequestInit).method).toBe('PUT');
  expect(JSON.parse(String((init as RequestInit).body))).toEqual({
    post: { content: 'Le DJ arrive à 21h', url: '', media: [photo(1)] },
  });
});
