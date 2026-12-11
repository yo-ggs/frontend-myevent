import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import Explosion from '../components/ui/Explosion';
import NotificationsScreen from '../screens/NotificationsScreen';
import { NotificationsProvider } from '../utils/NotificationsProvider';

const mockNavigation = { navigate: jest.fn() };
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useNavigation: () => mockNavigation,
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
  };
});

// Une demande de coorganisation encore en attente
const request = {
  _id: 'n1',
  type: 'coorganiserRequest',
  isRead: false,
  createdAt: '2026-12-11T10:00:00.000Z',
  sender: { firstname: 'Sam', lastname: 'Laurent' },
  event: { _id: 'ev1', title: 'Rooftop d’hiver' },
  requestPending: true,
  participantRole: 'guest',
};

// GET /notifications → la demande ; PUT /coorganiser-request → le rôle choisi
const mockBackend = (role: string | null) =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const body =
      init?.method === 'PUT'
        ? { result: true, role, status: role ? 'accepted' : null }
        : { result: true, notifications: [request] };
    return { ok: true, status: 200, json: async () => body } as Response;
  });

const renderScreen = async () => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: { value: { token: 'abc', email: 'x@test.fr', photos: [], profile: null } },
    },
  });
  await render(
    <Provider store={store}>
      <NotificationsProvider token='abc'>
        <NotificationsScreen />
      </NotificationsProvider>
    </Provider>,
  );
  await screen.findByText('Sam Laurent te propose d’être coorganisateur de Rooftop d’hiver');
};

const putBody = (spy: jest.SpyInstance) => {
  const call = spy.mock.calls.find(([, init]) => (init as RequestInit)?.method === 'PUT');
  return { url: String(call?.[0]), body: JSON.parse(String((call?.[1] as RequestInit).body)) };
};

afterEach(() => {
  jest.restoreAllMocks();
  (Explosion as jest.Mock).mockClear();
});

test.each([
  ['Invité + coorganisateur', 'both', 'coorganiser', 'Tu es coorganisateur'],
  ['Invité seulement', 'guest', 'guest', 'Tu participes en invité'],
  ['Refuser', 'decline', null, 'Demande refusée'],
])('demande de coorganisation : « %s » → PUT { choice: %s }', async (label, choice, role, text) => {
  const spy = mockBackend(role);
  await renderScreen();

  await fireEvent.press(screen.getByRole('button', { name: label }));

  await waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());
  expect(putBody(spy)).toEqual({
    url: expect.stringContaining('/events/ev1/coorganiser-request'),
    body: { choice },
  });
  // Les 3 boutons disparaissent une fois la réponse donnée
  expect(screen.queryByRole('button', { name: 'Invité seulement' })).toBeNull();
});

// ---------- Invitation : « Accepter » lance l'explosion de confettis ----------

// Une invitation pas encore répondue
const invitation = {
  _id: 'n2',
  type: 'invitation',
  isRead: false,
  createdAt: '2026-12-11T10:00:00.000Z',
  sender: { firstname: 'Bob', lastname: 'Martin' },
  event: { _id: 'ev2', title: 'Apéro' },
  participationStatus: 'invited',
};

// GET /notifications → l'invitation ; PUT ou DELETE /participation → la réponse donnée (ok ou erreur)
const mockInvitationBackend = (answer: object = { result: true }) =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const body = init?.method ? answer : { result: true, notifications: [invitation] };
    return { ok: true, status: 200, json: async () => body } as Response;
  });

const renderWithInvitation = async () => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: { value: { token: 'abc', email: 'x@test.fr', photos: [], profile: null } },
    },
  });
  await render(
    <Provider store={store}>
      <NotificationsProvider token='abc'>
        <NotificationsScreen />
      </NotificationsProvider>
    </Provider>,
  );
  await screen.findByText('Bob Martin t’invite à Apéro');
};

// L'explosion est remplacée par un faux dans jest.setup.js : vrai si elle a été affichée sans fond
const explosionShown = () =>
  (Explosion as jest.Mock).mock.calls.some(([props]) => props.visible && !props.withBackground);

// Récupère l'appel PUT ou DELETE /events/ev2/participation
const participationCall = (spy: jest.SpyInstance) =>
  spy.mock.calls.find(([url]) => String(url).endsWith('/events/ev2/participation'));

test('invitation : Accepter → PUT { status: accepted }, puis explosion sans fond', async () => {
  const spy = mockInvitationBackend();
  await renderWithInvitation();

  await fireEvent.press(screen.getByRole('button', { name: 'Accepter' }));

  await waitFor(() => expect(screen.getByText('Invitation acceptée')).toBeOnTheScreen());
  const [, init] = participationCall(spy);
  expect(init.method).toBe('PUT');
  expect(JSON.parse(init.body)).toEqual({ status: 'accepted' });
  expect(explosionShown()).toBe(true);
});

test('invitation : Refuser → DELETE, pas d’explosion', async () => {
  const spy = mockInvitationBackend();
  await renderWithInvitation();

  await fireEvent.press(screen.getByRole('button', { name: 'Refuser' }));

  await waitFor(() => expect(screen.getByText('Invitation refusée')).toBeOnTheScreen());
  expect(participationCall(spy)[1].method).toBe('DELETE');
  expect(explosionShown()).toBe(false);
});

test('invitation : le backend refuse « Accepter » → message d’erreur, pas d’explosion', async () => {
  mockInvitationBackend({ result: false, error: 'Invitation introuvable.' });
  await renderWithInvitation();

  await fireEvent.press(screen.getByRole('button', { name: 'Accepter' }));

  expect(await screen.findByText('Invitation introuvable.')).toBeOnTheScreen();
  expect(explosionShown()).toBe(false);
});
