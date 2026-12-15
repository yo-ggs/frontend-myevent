import { fireEvent, render, screen } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import GuestListScreen from '../screens/event/GuestListScreen';

// Fausse navigation : l'écran reçoit l'event en paramètre, useFocusEffect charge la liste au montage
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true }),
    useRoute: () => ({
      params: { eventId: 'ev1', title: 'Rooftop d’hiver', visibility: 'private' },
    }),
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
  };
});

const guest = (id: string, firstname: string, status: string) => ({
  _id: `p-${id}`,
  user: { _id: id, firstname, lastname: 'Test' },
  role: 'guest',
  status,
});

// Réponse de GET /events/:id/participants
const participants = [
  guest('u1', 'Lou', 'accepted'),
  guest('u2', 'Nina', 'accepted'),
  guest('u3', 'Hugo', 'declined'),
  guest('u4', 'Inès', 'invited'),
];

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
      <GuestListScreen />
    </Provider>,
  );
};

afterEach(() => {
  jest.restoreAllMocks();
});

test('charge GET /events/:id/participants et affiche « Participe » par défaut', async () => {
  const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ result: true, participants }),
  } as Response);
  await renderScreen();

  expect(await screen.findByText('Lou Test')).toBeOnTheScreen();
  expect(String(spy.mock.calls[0][0])).toBe('http://backend.test/events/ev1/participants');
  expect(screen.getByText('Les invités')).toBeOnTheScreen();
  expect(screen.getByText('Nina Test')).toBeOnTheScreen();
  expect(screen.queryByText('Hugo Test')).toBeNull();
  expect(screen.queryByText('Inès Test')).toBeNull();
});

test('les filtres « Participe pas » et « En attente » montrent les bons invités', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ result: true, participants }),
  } as Response);
  await renderScreen();
  await screen.findByText('Lou Test');

  await fireEvent.press(screen.getByText('Participe pas'));
  expect(screen.getByText('Hugo Test')).toBeOnTheScreen();
  expect(screen.queryByText('Lou Test')).toBeNull();

  await fireEvent.press(screen.getByText('En attente'));
  expect(screen.getByText('Inès Test')).toBeOnTheScreen();
  expect(screen.queryByText('Hugo Test')).toBeNull();
});

test('chaque filtre montre son nombre de personnes, 0 compris', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ result: true, participants: participants.slice(0, 3) }), // personne en attente
  } as Response);
  await renderScreen();

  await screen.findByText('Lou Test');
  // Un rond par filtre, dans l'ordre : Participe, Participe pas, En attente
  const counts = screen.getAllByTestId('chip-count').map((badge) => badge.props.children);
  expect(counts).toEqual([2, 1, 0]);
});

test('liste masquée par l’organisateur (403) → message et bouton Réessayer', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status: 403,
    json: async () => ({
      result: false,
      error: "Tu n'as pas accès à la liste des invités de cet événement.",
    }),
  } as Response);
  await renderScreen();
  expect(
    await screen.findByText("Tu n'as pas accès à la liste des invités de cet événement."),
  ).toBeOnTheScreen();
  expect(screen.getByText('Réessayer')).toBeOnTheScreen();
});
