import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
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

afterEach(() => jest.restoreAllMocks());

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
