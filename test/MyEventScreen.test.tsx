import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import MyEventScreen from '../screens/event/MyEventScreen';

// Fausse navigation : l'écran reçoit eventId, useFocusEffect charge les données au montage
const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  canGoBack: () => true,
  reset: jest.fn(),
};
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useNavigation: () => mockNavigation,
    useRoute: () => ({ params: { eventId: 'ev1' } }),
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
  };
});

// Le sélecteur de date est un module natif : on le remplace par un simple bouton
jest.mock('@react-native-community/datetimepicker', () => {
  const { Pressable, Text } = require('react-native');
  return ({ mode, onChange }: { mode: string; onChange: Function }) => (
    <Pressable onPress={() => onChange({ type: 'set' }, new Date(2030, 0, 15, 19, 30))}>
      <Text>{`Valider ${mode}`}</Text>
    </Pressable>
  );
});

const creator = { _id: 'u-createur', firstname: 'Sam', lastname: 'Laurent' };
const baseEvent = {
  _id: 'ev1',
  title: 'Rooftop d’hiver',
  type: 'autre',
  date: '2026-12-12T21:00:00.000Z',
  format: 'inPerson',
  location: { address: '14 rue d’Austerlitz', city: 'Lyon' },
  visibility: 'private',
  showGuestList: true,
  description: 'Vin chaud',
  organiser: creator,
};

// Simule le backend : GET renvoie l'event, PUT renvoie l'event modifié avec les champs envoyés
const fetchMock = (myRole: string | null) =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
    let body: object;
    if (init?.method === 'DELETE') body = { result: true };
    else if (init?.method === 'PUT')
      body = { result: true, event: { ...baseEvent, ...JSON.parse(String(init.body)) } };
    else
      body = {
        result: true,
        event: baseEvent,
        myRole,
        myStatus: 'accepted',
        participants: [],
        participantsCount: 24,
        lastPublication: null,
      };
    return { ok: true, status: 200, json: async () => body } as Response;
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
      <MyEventScreen />
    </Provider>,
  );
};

const putCalls = (spy: jest.SpyInstance) =>
  spy.mock.calls
    .filter(([, init]) => (init as RequestInit)?.method === 'PUT')
    .map(([url, init]) => ({
      url: String(url),
      body: JSON.parse(String((init as RequestInit).body)),
    }));

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test("affiche l'écran 04b : paramètres de l'event, invitations, public/privé — sans les publications", async () => {
  fetchMock('organiser');
  await renderAs('u-createur');
  expect(await screen.findByText('Rooftop d’hiver')).toBeOnTheScreen();
  expect(screen.getByLabelText('Voir comme un invité')).toBeOnTheScreen();
  expect(screen.getByText('Gérer les invitations')).toBeOnTheScreen();
  expect(screen.getByText('24')).toBeOnTheScreen();
  expect(screen.getByLabelText('Public')).toBeOnTheScreen();
  expect(screen.getByLabelText('Privé')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Ajouter : Post')).toBeNull(); // les publications s'ajoutent depuis 5a
});

test("Gérer les invitations / + → ouvre 04c avec le token d'invitation pour afficher le lien", async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({
      result: true,
      event: { ...baseEvent, inviteToken: 'tok123' }, // le backend l'envoie aux gestionnaires
      myRole: 'organiser',
      myStatus: 'accepted',
      participants: [],
      participantsCount: 24,
      lastPublication: null,
    }),
  } as Response);
  await renderAs('u-createur');
  const expected = {
    eventId: 'ev1',
    title: 'Rooftop d’hiver',
    visibility: 'private',
    inviteToken: 'tok123',
  };

  await fireEvent.press(await screen.findByLabelText('Gérer les invitations'));
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Invite', expected);

  await fireEvent.press(screen.getByLabelText('Inviter'));
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Invite', expected);
});

test("modifier le nom → fenêtre d'édition puis PUT /events/:id { title }", async () => {
  const spy = fetchMock('organiser');
  await renderAs('u-createur');
  await fireEvent.press(await screen.findByLabelText('Modifier le nom'));
  await fireEvent.changeText(screen.getByPlaceholderText('Nom de l’événement'), 'Rooftop de Noël');
  await fireEvent.press(screen.getByText('Enregistrer'));

  await waitFor(() =>
    expect(putCalls(spy)).toEqual([
      { url: 'http://backend.test/events/ev1', body: { title: 'Rooftop de Noël' } },
    ]),
  );
  expect(await screen.findByText('Rooftop de Noël')).toBeOnTheScreen();
});

test('modifier le type → fenêtre « Ajout type » puis PUT { type }', async () => {
  const spy = fetchMock('admin');
  await renderAs('u-admin');
  await fireEvent.press(await screen.findByLabelText('Modifier le type'));
  await fireEvent.press(screen.getByText('Concert'));
  await fireEvent.press(screen.getByText('Enregistrer'));
  await waitFor(() => expect(putCalls(spy)[0].body).toEqual({ type: 'concert' }));
});

test('modifier la date → fenêtre « Ajout date » puis PUT { date }', async () => {
  const spy = fetchMock('organiser');
  await renderAs('u-createur');
  await fireEvent.press(await screen.findByLabelText('Modifier la date'));
  await fireEvent.press(screen.getByText(/2026/)); // bouton du jour (affiche la date actuelle de l'event)
  await fireEvent.press(screen.getByText('Valider date'));
  await fireEvent.press(screen.getByText('Enregistrer'));
  await waitFor(() => expect(new Date(putCalls(spy)[0].body.date).getFullYear()).toBe(2030));
});

test("passer en Public → PUT { visibility: 'public' }", async () => {
  const spy = fetchMock('editor');
  await renderAs('u-editor');
  await fireEvent.press(await screen.findByLabelText('Public'));
  await waitFor(() => expect(putCalls(spy)[0].body).toEqual({ visibility: 'public' }));
});

test("créateur → bouton « Supprimer mon événement » ; un admin ne l'a pas", async () => {
  fetchMock('organiser');
  await renderAs('u-createur');
  expect(await screen.findByText('Supprimer mon événement')).toBeOnTheScreen();
});

test('admin (pas le créateur) → pas de bouton Supprimer', async () => {
  fetchMock('admin');
  await renderAs('u-admin');
  await screen.findByText('Rooftop d’hiver');
  expect(screen.queryByText('Supprimer mon événement')).toBeNull();
});

test("supprimer → confirmation, DELETE /events/:id, puis retour à l'Accueil", async () => {
  const spy = fetchMock('organiser');
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    buttons?.find((b) => b.style === 'destructive')?.onPress?.();
  });
  await renderAs('u-createur');
  await fireEvent.press(await screen.findByText('Supprimer mon événement'));

  expect(alertSpy).toHaveBeenCalledWith(
    'Supprimer cet événement ?',
    expect.any(String),
    expect.any(Array),
  );
  await waitFor(() =>
    expect(mockNavigation.reset).toHaveBeenCalledWith({
      index: 0,
      routes: [{ name: 'TabNavigator' }],
    }),
  );
  const deleteCall = spy.mock.calls.find(([, init]) => (init as RequestInit)?.method === 'DELETE');
  expect(String(deleteCall?.[0])).toBe('http://backend.test/events/ev1');
});

test("invité (guest) → message « réservé » au lieu de l'écran d'édition", async () => {
  fetchMock('guest');
  await renderAs('u-guest');
  expect(
    await screen.findByText(/Seuls l’organisateur, les admins et les éditeurs/),
  ).toBeOnTheScreen();
  expect(screen.queryByText('Gérer les invitations')).toBeNull();
});

test("barre de navigation en bas : un appui sur Explorer ramène à l'onglet Explorer", async () => {
  fetchMock('organiser');
  await renderAs('u-createur');
  await screen.findByText('Rooftop d’hiver');
  await fireEvent.press(screen.getByLabelText('Explorer'));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('TabNavigator', { screen: 'ExploreTab' });
});
