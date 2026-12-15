import { Alert } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import CoorganisersScreen from '../screens/event/CoorganisersScreen';

// Fausse navigation : l'écran reçoit eventId, title, visibility ; useFocusEffect charge au montage
// Garde « liste non envoyée » (utils/useLeaveGuard) : le faux hook garde la fonction de confirmation
// quand une liste est en attente. Un retour (goBack, ou glissement du doigt) l'appelle alors au lieu de
// quitter ; « Quitter sans envoyer » reprend le retour avec navigation.dispatch.
const mockGuard: { current: ((e: { data: { action: object } }) => void) | null } = {
  current: null,
};
const mockSwipeBack = () => mockGuard.current?.({ data: { action: { type: 'GO_BACK' } } });
const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(() => mockSwipeBack()),
  dispatch: jest.fn(),
};
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useNavigation: () => mockNavigation,
    useRoute: () => ({
      params: { eventId: 'ev1', title: 'Rooftop d’hiver', visibility: 'private' },
    }),
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
    UNSTABLE_usePreventRemove: (prevent: boolean, callback: (e: object) => void) => {
      mockGuard.current = prevent ? callback : null;
    },
  };
});

const person = (_id: string, firstname: string, lastname: string) => ({ _id, firstname, lastname });
const SAM = person('u-orga', 'Sam', 'Laurent'); // organisateur
const ALEX = person('u-admin', 'Alex', 'Martin'); // coorganisateur
const NOE = person('u-wait', 'Noé', 'Petit'); // demande en attente
const LINA = person('u-lina', 'Lina', 'Diallo'); // invitée
const KARIM = person('u-karim', 'Karim', 'Benali'); // pas dans l'event

// GET /events/ev1/participants
const participants = [
  { _id: 'p1', user: SAM, role: 'organiser', status: 'accepted' },
  { _id: 'p2', user: ALEX, role: 'coorganiser', status: 'accepted' },
  { _id: 'p3', user: NOE, role: 'guest', status: 'invited', coorganiserRequest: true },
  { _id: 'p4', user: LINA, role: 'guest', status: 'accepted' },
];

// Faux backend selon l'URL
const mockBackend = () =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const path = String(url);
    const body = path.includes('/users/search')
      ? { result: true, users: [SAM, ALEX, NOE, KARIM] }
      : path.endsWith('/participants') && (init?.method ?? 'GET') === 'GET'
        ? { result: true, participants }
        : path.endsWith('/coorganisers') && init?.method === 'POST'
          ? { result: true, requested: ['u-karim'], alreadyCoorganisers: [], alreadyRequested: [] }
          : { result: true };
    return { ok: true, status: 200, json: async () => body } as Response;
  });

const calls = (spy: jest.SpyInstance, method: string) =>
  spy.mock.calls
    .filter(([, init]) => (init as RequestInit)?.method === method)
    .map(([url, init]) => ({
      url: String(url),
      body: (init as RequestInit).body ? JSON.parse(String((init as RequestInit).body)) : undefined,
    }));

// Confirme directement la fenêtre de confirmation (bouton « Confirmer » ou « Transférer »)
const confirmAlerts = () =>
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    buttons?.find((b) => b.style === 'destructive')?.onPress?.();
  });

const renderAs = async (myId: string) => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: {
        value: {
          token: 'abc',
          email: 'x@test.fr',
          photos: [],
          profile: { id: myId, firstname: 'X', lastname: 'Y', email: 'x@test.fr' },
        },
      },
    },
  });
  await render(
    <Provider store={store}>
      <CoorganisersScreen />
    </Provider>,
  );
  await screen.findByText('Alex Martin'); // la liste est chargée
};

afterEach(() => {
  jest.restoreAllMocks();
  mockNavigation.navigate.mockClear();
  mockNavigation.goBack.mockClear();
  mockNavigation.dispatch.mockClear();
});

test('partie 1 : organisateur, coorganisateurs et demandes en attente (pas les simples invités)', async () => {
  mockBackend();
  await renderAs('u-orga');

  expect(screen.getByText('Organisateur principal')).toBeOnTheScreen();
  expect(screen.getAllByText('Coorganisateur')).toHaveLength(2); // titre de la page + Alex
  expect(screen.getByText('Coorganisateur · demande envoyée')).toBeOnTheScreen(); // Noé
  expect(screen.queryByText('Lina Diallo')).toBeNull();
  expect(screen.getByRole('button', { name: /Transférer le rôle/ })).toBeOnTheScreen();
});

test('le titre « Coorganisateur » défile s’il est trop long (MarqueeText)', async () => {
  mockBackend();
  await renderAs('u-orga');

  expect(screen.getByTestId('marquee-box')).toHaveTextContent('Coorganisateur');
});

test('organisateur : chercher, ajouter à la liste, puis envoyer les demandes', async () => {
  const spy = mockBackend();
  await renderAs('u-orga');

  await fireEvent.changeText(screen.getByPlaceholderText('Chercher un nom…'), 'a');
  await screen.findByText('Karim Benali');
  // Statut des résultats déjà dans la partie 1
  expect(screen.getByRole('button', { name: /Organisateur/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: /Coorganisateur/ })).toBeDisabled(); // Alex
  expect(screen.getAllByRole('button', { name: /En attente/ })).toHaveLength(2); // Noé : partie 1 + résultat

  await fireEvent.press(screen.getByRole('button', { name: /Ajouter/ }));
  expect(screen.getByText('Liste de demandes de coorganisation à envoyer')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: /Envoyer les demandes/ }));

  await waitFor(() => expect(screen.getByText('1 demande envoyée.')).toBeOnTheScreen());
  expect(calls(spy, 'POST')).toEqual([
    { url: expect.stringContaining('/events/ev1/coorganisers'), body: { userIds: ['u-karim'] } },
  ]);
  // retour sur la page de modif de l'event
  expect(mockNavigation.navigate).toHaveBeenCalledWith('MyEvent', { eventId: 'ev1' });
});

test('après l’envoi des demandes, le champ de recherche se vide', async () => {
  mockBackend();
  await renderAs('u-orga');

  await fireEvent.changeText(screen.getByPlaceholderText('Chercher un nom…'), 'a');
  await screen.findByText('Karim Benali');
  await fireEvent.press(screen.getByRole('button', { name: /Ajouter/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Envoyer les demandes/ }));

  await waitFor(() => expect(screen.getByText('1 demande envoyée.')).toBeOnTheScreen());
  expect(screen.getByPlaceholderText('Chercher un nom…')).toHaveDisplayValue('');
  expect(screen.queryByText('Karim Benali')).toBeNull(); // les résultats ont disparu
});

test('Terminé sans demande en attente d’envoi → retour direct, sans message', async () => {
  mockBackend();
  const alert = jest.spyOn(Alert, 'alert');
  await renderAs('u-orga');

  await fireEvent.press(screen.getByRole('button', { name: 'Terminé' }));

  expect(alert).not.toHaveBeenCalled();
  expect(mockNavigation.goBack).toHaveBeenCalled();
});

test('Terminé avec des demandes non envoyées → message, puis « Quitter sans envoyer » revient', async () => {
  mockBackend();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await renderAs('u-orga');

  await fireEvent.changeText(screen.getByPlaceholderText('Chercher un nom…'), 'a');
  await screen.findByText('Karim Benali');
  await fireEvent.press(screen.getByRole('button', { name: /Ajouter/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Terminé' }));

  expect(alert).toHaveBeenCalledWith(
    'Demandes non envoyées',
    expect.stringContaining('1 personne(s)'),
    expect.any(Array),
  );
  expect(mockNavigation.dispatch).not.toHaveBeenCalled(); // on reste tant qu'on n'a pas choisi

  const buttons = alert.mock.calls[0][2]!;
  buttons.find((b) => b.text === 'Quitter sans envoyer')?.onPress?.();
  expect(mockNavigation.dispatch).toHaveBeenCalledWith({ type: 'GO_BACK' });
});

test('glissement du doigt (retour) avec des demandes non envoyées → même message', async () => {
  mockBackend();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await renderAs('u-orga');

  await fireEvent.changeText(screen.getByPlaceholderText('Chercher un nom…'), 'a');
  await screen.findByText('Karim Benali');
  await fireEvent.press(screen.getByRole('button', { name: /Ajouter/ }));
  await act(async () => mockSwipeBack());

  expect(alert).toHaveBeenCalledWith(
    'Demandes non envoyées',
    expect.any(String),
    expect.any(Array),
  );
  expect(mockNavigation.dispatch).not.toHaveBeenCalled();
});

test('organisateur : retirer un coorganisateur → DELETE /events/ev1/coorganisers/u-admin', async () => {
  const spy = mockBackend();
  confirmAlerts();
  await renderAs('u-orga');

  await fireEvent.press(screen.getByRole('button', { name: /Retirer/ }));

  await waitFor(() =>
    expect(calls(spy, 'DELETE')[0].url).toContain('/events/ev1/coorganisers/u-admin'),
  );
});

test('organisateur : annuler une demande en attente → DELETE', async () => {
  const spy = mockBackend();
  confirmAlerts();
  await renderAs('u-orga');

  await fireEvent.press(screen.getByRole('button', { name: /En attente/ }));

  await waitFor(() =>
    expect(calls(spy, 'DELETE')[0].url).toContain('/events/ev1/coorganisers/u-wait'),
  );
});

test('organisateur : transférer le rôle → demande envoyée (PUT role organiser) + alerte', async () => {
  const spy = mockBackend();
  const alert = confirmAlerts();
  await renderAs('u-orga');

  await fireEvent.press(screen.getByRole('button', { name: /Transférer le rôle/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Alex Martin' }));
  await fireEvent.press(screen.getByText('Enregistrer'));

  await waitFor(() =>
    expect(calls(spy, 'PUT')).toEqual([
      {
        url: expect.stringContaining('/events/ev1/participants/u-admin/role'),
        body: { role: 'organiser' },
      },
    ]),
  );
  await waitFor(() =>
    expect(alert).toHaveBeenCalledWith(
      'Demande envoyée',
      'Alex Martin doit maintenant accepter de devenir organisateur.',
    ),
  );
});

// Alex a une demande « devenir organisateur » en attente
const mockPendingOrganiserRequest = () =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const body =
      (init?.method ?? 'GET') === 'GET'
        ? {
            result: true,
            participants: [participants[0], { ...participants[1], organiserRequest: 'transfer' }],
          }
        : { result: true };
    return { ok: true, status: 200, json: async () => body } as Response;
  });

test('organisateur : demande d’organisateur en attente → « Annuler la demande » → DELETE', async () => {
  const spy = mockPendingOrganiserRequest();
  confirmAlerts();
  await renderAs('u-orga');

  expect(screen.getByText('Coorganisateur · demande d’organisateur en attente')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /Retirer/ })).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: /Annuler la demande/ }));

  await waitFor(() =>
    expect(calls(spy, 'DELETE')).toEqual([
      { url: expect.stringContaining('/events/ev1/organiser-request'), body: undefined },
    ]),
  );
});

test('coorganisateur : pas de bouton « Annuler la demande »', async () => {
  mockPendingOrganiserRequest();
  await renderAs('u-admin');

  expect(screen.queryByRole('button', { name: /Annuler la demande/ })).toBeNull();
});

test('coorganisateur : pas de recherche, ne peut retirer que lui-même', async () => {
  const spy = mockBackend();
  confirmAlerts();
  await renderAs('u-admin');

  expect(screen.queryByPlaceholderText('Chercher un nom…')).toBeNull();
  expect(screen.queryByRole('button', { name: /Transférer le rôle/ })).toBeNull();
  expect(screen.getByRole('button', { name: /En attente/ })).toBeDisabled();
  expect(
    screen.getByText('Seul l’organisateur peut ajouter ou retirer des coorganisateurs.'),
  ).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: /Me retirer/ }));

  await waitFor(() =>
    expect(calls(spy, 'DELETE')[0].url).toContain('/events/ev1/coorganisers/u-admin'),
  );
  // Plus coorganisateur : retour au détail de l'event
  expect(mockNavigation.navigate).toHaveBeenCalledWith('EventDetail', { eventId: 'ev1' });
});
