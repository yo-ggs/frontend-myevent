import { fireEvent, render, screen } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import EventDetailScreen from '../screens/event/EventDetailScreen';

// Fausse navigation : l'écran reçoit eventId en paramètre, et useFocusEffect charge les données au montage
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useNavigation: () => ({
      navigate: mockNavigate,
      goBack: jest.fn(),
      canGoBack: () => true,
      reset: jest.fn(),
    }),
    useRoute: () => ({ params: { eventId: 'ev1' } }),
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
  };
});

const user1 = { _id: 'u-me', firstname: 'Sam', lastname: 'Laurent' };
const lou = { _id: 'u-lou', firstname: 'Lou', lastname: 'Martin' };

// Réponse de GET /events/:id, avec le rôle choisi pour le test
const detailResponse = (myRole: string | null) => ({
  result: true,
  event: {
    _id: 'ev1',
    title: 'Rooftop d’hiver',
    type: 'autre',
    date: '2026-12-12T21:00:00.000Z',
    format: 'inPerson',
    location: { address: '14 rue d’Austerlitz', city: 'Lyon' },
    visibility: 'private',
    showGuestList: true,
    description: 'Vin chaud, DJ set et vue sur la ville.',
    organiser: user1,
  },
  myRole,
  myStatus: myRole ? 'accepted' : null,
  participants: [
    { _id: 'p1', user: user1, role: 'organiser' },
    { _id: 'p2', user: lou, role: 'admin' },
  ],
  participantsCount: 2,
  lastPublication: null,
});

// Réponse de GET /events/:id/publications (du plus récent au plus ancien)
const feedResponse = {
  result: true,
  publications: [
    {
      _id: 'pub1',
      event: 'ev1',
      author: user1,
      kind: 'post',
      createdAt: '2026-12-08T15:00:00.000Z',
      post: { content: 'Le DJ a confirmé', media: [], likes: [], comments: [] },
    },
    {
      _id: 'pub3',
      event: 'ev1',
      author: user1,
      kind: 'countdown',
      createdAt: '2026-12-07T10:00:00.000Z',
      countdownTo: '2027-12-12T21:00:00.000Z',
    },
    {
      _id: 'pub2',
      event: 'ev1',
      author: lou,
      kind: 'post',
      createdAt: '2026-12-05T12:00:00.000Z',
      post: { content: 'Le lien de la cagnotte', media: [], likes: [], comments: [] },
    },
  ],
};

// Simule le backend : répond selon l'URL appelée
let mockRole: string | null = 'organiser';
const fetchMock = () =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    const body = url.endsWith('/publications')
      ? feedResponse
      : url.includes('/pin')
        ? { result: true }
        : detailResponse(mockRole);
    return { ok: true, status: 200, json: async () => body } as Response;
  });

// Rend l'écran avec un utilisateur connecté (id "u-me")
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
      <EventDetailScreen />
    </Provider>,
  );
  await screen.findByText('Rooftop d’hiver'); // attend la fin du chargement
};

afterEach(() => {
  jest.restoreAllMocks();
  mockNavigate.mockClear();
});

test("charge l'event depuis le backend (GET /events/:id et /publications) avec le token", async () => {
  mockRole = 'guest';
  const spy = fetchMock();
  await renderScreen();

  const urls = spy.mock.calls.map(([url]) => String(url));
  expect(urls).toContain('http://backend.test/events/ev1');
  expect(urls).toContain('http://backend.test/events/ev1/publications');
  expect((spy.mock.calls[0][1] as RequestInit).headers).toMatchObject({
    Authorization: 'Bearer abc',
  });
  expect(screen.getByText('2 confirmés')).toBeOnTheScreen();
});

test.each(['organiser', 'admin', 'editor'])(
  "%s → voit Modifier, les 3 boutons d'ajout et les punaises",
  async (role) => {
    mockRole = role;
    fetchMock();
    await renderScreen();
    expect(screen.getByLabelText("Modifier l'event")).toBeOnTheScreen();
    expect(screen.getByLabelText('Ajouter : Post')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ajouter : Sondage')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ajouter : Compte à rebours')).toBeOnTheScreen();
    expect(screen.getAllByLabelText('Épingler le post')).toHaveLength(2);
  },
);

test("invité (guest) → ne voit ni Modifier, ni les boutons d'ajout, ni les punaises", async () => {
  mockRole = 'guest';
  fetchMock();
  await renderScreen();
  expect(screen.queryByLabelText("Modifier l'event")).toBeNull();
  expect(screen.queryByLabelText('Ajouter : Post')).toBeNull();
  expect(screen.queryByLabelText('Épingler le post')).toBeNull();
  expect(screen.getByText('Messagerie de l’event')).toBeOnTheScreen();
});

test("poubelle : visible sur ses propres posts, et sur tous les posts pour l'organisateur", async () => {
  mockRole = 'admin'; // admin : seulement son propre post (pub1, auteur u-me)
  fetchMock();
  await renderScreen();
  expect(screen.getAllByLabelText('Supprimer le post')).toHaveLength(1);
});

test('organisateur → poubelle sur tous les posts', async () => {
  mockRole = 'organiser';
  fetchMock();
  await renderScreen();
  expect(screen.getAllByLabelText('Supprimer le post')).toHaveLength(2);
});

test('épingler → appelle PUT /publications/:id/pin et remonte le post avec le badge', async () => {
  mockRole = 'organiser';
  const spy = fetchMock();
  await renderScreen();

  await fireEvent.press(screen.getAllByLabelText('Épingler le post')[1]); // le post de la cagnotte

  const pinCall = spy.mock.calls.find(([url]) => String(url).includes('/pin'));
  expect(String(pinCall?.[0])).toBe('http://backend.test/publications/pub2/pin');
  expect(JSON.parse(String((pinCall?.[1] as RequestInit).body))).toEqual({ pinned: true });
  expect(screen.getByText('Épinglé')).toBeOnTheScreen();
  const json = JSON.stringify(screen.toJSON());
  expect(json.indexOf('Le lien de la cagnotte')).toBeLessThan(json.indexOf('Le DJ a confirmé'));
});

test('le compte à rebours est entre la description et « Ils participent »', async () => {
  mockRole = 'guest';
  fetchMock();
  await renderScreen();
  const json = JSON.stringify(screen.toJSON());
  expect(json.indexOf('Vin chaud, DJ set')).toBeLessThan(json.indexOf('jours'));
  expect(json.indexOf('jours')).toBeLessThan(json.indexOf('Ils participent'));
});

test('erreur du backend (ex. event privé) → message et bouton Réessayer', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status: 403,
    json: async () => ({ result: false, error: "Tu n'as pas accès à cet événement." }),
  } as Response);
  const store = configureStore({ reducer: { user } });
  await render(
    <Provider store={store}>
      <EventDetailScreen />
    </Provider>,
  );
  expect(await screen.findByText("Tu n'as pas accès à cet événement.")).toBeOnTheScreen();
  expect(screen.getByText('Réessayer')).toBeOnTheScreen();
});
