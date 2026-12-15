import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import Explosion from '../components/ui/Explosion';
import NotificationsScreen, { formatDateTime } from '../screens/NotificationsScreen';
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
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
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
      <NotificationsProvider token="abc">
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

// ---------- Demande de coorganisation à quelqu'un de déjà invité ----------

// GET /notifications → la demande, avec le statut de l'invitation au moment de la demande
const mockAlreadyInvitedBackend = (
  statusBeforeRequest: 'invited' | 'accepted',
  role: string | null = 'guest',
  status: string | null = 'accepted',
) =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const body =
      init?.method === 'PUT'
        ? { result: true, role, status }
        : {
            result: true,
            notifications: [
              {
                ...request,
                statusBeforeRequest,
                invitedAt: statusBeforeRequest === 'invited' ? INVITED_AT : null,
              },
            ],
          };
    return { ok: true, status: 200, json: async () => body } as Response;
  });

// Date d'envoi de l'invitation remplacée par la demande
const INVITED_AT = '2026-12-10T09:30:00.000Z';
// Le message « déjà invité », avec ou sans date
const ALREADY_INVITED_MESSAGE = /Tu avais déjà reçu une invitation à cet événement/;

test('invitation déjà acceptée : seulement « Coorganisateur » et « Refuser d’être coorganisateur »', async () => {
  mockAlreadyInvitedBackend('accepted');
  await renderScreen();

  expect(screen.getByRole('button', { name: 'Coorganisateur' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Refuser d’être coorganisateur' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Invité + coorganisateur' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Invité seulement' })).toBeNull();
  expect(screen.queryByText(ALREADY_INVITED_MESSAGE)).toBeNull();
});

test('invitation déjà acceptée : « Coorganisateur » → PUT both', async () => {
  const spy = mockAlreadyInvitedBackend('accepted', 'coorganiser');
  await renderScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Coorganisateur' }));

  await waitFor(() => expect(screen.getByText('Tu es coorganisateur')).toBeOnTheScreen());
  expect(putBody(spy).body).toEqual({ choice: 'both' });
});

test('invitation déjà acceptée : « Refuser d’être coorganisateur » → PUT decline, on reste invité', async () => {
  const spy = mockAlreadyInvitedBackend('accepted', 'guest');
  await renderScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Refuser d’être coorganisateur' }));

  await waitFor(() => expect(screen.getByText('Tu restes invité')).toBeOnTheScreen());
  expect(putBody(spy).body).toEqual({ choice: 'decline' });
});

test('invitation sans réponse : message « déjà invité » avec la date d’envoi + les 3 choix', async () => {
  mockAlreadyInvitedBackend('invited');
  await renderScreen();

  // Date attendue calculée avec la même fonction : le test ne dépend pas du fuseau horaire
  expect(
    screen.getByText(
      `Tu avais déjà reçu une invitation à cet événement le ${formatDateTime(INVITED_AT)}.`,
    ),
  ).toBeOnTheScreen();
  expect(formatDateTime(INVITED_AT)).toMatch(/^\d{2}\/\d{2}\/\d{4} à \d{2}:\d{2}$/);
  expect(screen.getByRole('button', { name: 'Invité + coorganisateur' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Invité seulement' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Refuser' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Coorganisateur' })).toBeNull();
});

test('invitation sans réponse : « Invité seulement » → on participe en invité', async () => {
  const spy = mockAlreadyInvitedBackend('invited', 'guest');
  await renderScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Invité seulement' }));

  await waitFor(() => expect(screen.getByText('Tu participes en invité')).toBeOnTheScreen());
  expect(putBody(spy).body).toEqual({ choice: 'guest' });
  expect(screen.queryByText(ALREADY_INVITED_MESSAGE)).toBeNull();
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
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const body =
      init?.method && init.method !== 'GET'
        ? answer
        : { result: true, notifications: [invitation] };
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
      <NotificationsProvider token="abc">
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

// ---------- Demande « devenir organisateur » ----------

const event = { _id: 'ev3', title: 'Rooftop', visibility: 'private' };

// GET /notifications → les notifs données ; PUT /organiser-request → le rôle renvoyé
const mockOrganiserBackend = (notifications: object[], role: string | null = 'organiser') =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const body = init?.method === 'PUT' ? { result: true, role } : { result: true, notifications };
    return { ok: true, status: 200, json: async () => body } as Response;
  });

const renderWith = async (text: string) => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: { value: { token: 'abc', email: 'x@test.fr', photos: [], profile: null } },
    },
  });
  await render(
    <Provider store={store}>
      <NotificationsProvider token="abc">
        <NotificationsScreen />
      </NotificationsProvider>
    </Provider>,
  );
  await screen.findByText(text);
};

const organiserRequest = (requestKind: 'transfer' | 'leave') => ({
  _id: 'n3',
  type: 'organiserRequest',
  isRead: false,
  createdAt: '2026-12-11T10:00:00.000Z',
  sender: { firstname: 'Sam', lastname: 'Laurent' },
  event,
  requestPending: true,
  requestKind,
  participantRole: 'coorganiser',
});

test.each([
  [true, 'organiser', 'Tu es organisateur'],
  [false, 'coorganiser', 'Demande refusée'],
])('devenir organisateur : accept %s → PUT /organiser-request', async (accept, role, text) => {
  const spy = mockOrganiserBackend([organiserRequest('transfer')], role);
  await renderWith('Sam Laurent te propose de devenir organisateur de Rooftop');

  await fireEvent.press(screen.getByRole('button', { name: accept ? 'Accepter' : 'Refuser' }));

  await waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());
  expect(putBody(spy)).toEqual({
    url: expect.stringContaining('/events/ev3/organiser-request'),
    body: { accept },
  });
  expect(screen.queryByRole('button', { name: 'Accepter' })).toBeNull();
});

test('devenir organisateur : la demande venue de « Quitter » le précise', async () => {
  mockOrganiserBackend([organiserRequest('leave')]);
  await renderWith(
    'Sam Laurent te propose de devenir organisateur de Rooftop (Sam Laurent quitte l’événement)',
  );
});

test('organisateur prévenu de l’acceptation', async () => {
  mockOrganiserBackend([
    {
      _id: 'n4',
      type: 'organiserRequestAccepted',
      isRead: false,
      createdAt: '2026-12-11T10:00:00.000Z',
      sender: { firstname: 'Lou', lastname: 'Martin' },
      event,
    },
  ]);
  await renderWith('Lou Martin est maintenant organisateur de Rooftop');
});

test.each([
  [2, 'Choisis un autre coorganisateur.', 'Choisir un coorganisateur'],
  [0, 'Nomme un autre coorganisateur.', 'Nommer un coorganisateur'],
])(
  'refus (%s autres coorganisateurs) → message et bouton vers l’écran Coorganisateur',
  async (otherCoorganisers, message, label) => {
    mockOrganiserBackend([
      {
        _id: 'n5',
        type: 'organiserRequestDeclined',
        isRead: false,
        createdAt: '2026-12-11T10:00:00.000Z',
        sender: { firstname: 'Lou', lastname: 'Martin' },
        event,
        otherCoorganisers,
      },
    ]);
    await renderWith('Lou Martin a refusé de devenir organisateur de Rooftop');

    expect(screen.getByText(message)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: label }));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Coorganisers', {
      eventId: 'ev3',
      title: 'Rooftop',
      visibility: 'private',
    });
  },
);

// ---------- Nombre de nouvelles notifs ----------

test('« Nouvelles notifs » montre le nombre de notifs non lues dans un rond (les autres filtres non)', async () => {
  const notifications = [
    request, // non lue
    { ...request, _id: 'n2', event: { _id: 'ev2', title: 'Apéro' } }, // non lue
    { ...request, _id: 'n3', isRead: true }, // déjà vue
  ];
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    return {
      ok: true,
      status: 200,
      json: async () => ({ result: true, notifications }),
    } as Response;
  });
  await renderScreen();

  // Un seul rond, sur « Nouvelles notifs » : 2
  const counts = screen.getAllByTestId('chip-count');
  expect(counts).toHaveLength(1);
  expect(counts[0].props.children).toBe(2);
});
