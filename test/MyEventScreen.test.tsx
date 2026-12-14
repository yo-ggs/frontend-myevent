import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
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
  setOptions: jest.fn(),
};
// Paramètres reçus par l'écran (fromCreation : ouvert juste après la création)
let mockParams: { eventId: string; fromCreation?: boolean } = { eventId: 'ev1' };
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useNavigation: () => mockNavigation,
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
  };
});

// Fausse galerie photo : l'utilisateur la ferme sans choisir (rien n'est envoyé)
const mockPickImage = jest.fn(async () => ({ canceled: true, assets: null }));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: () => mockPickImage(),
}));

// Le sélecteur de date est un module natif : on le remplace par un simple bouton
// Même faux sélecteur que le test de création : quand il est ouvert, « Valider » choisit le 15/01/2030 à 19h30
jest.mock('react-native-modal-datetime-picker', () => {
  const { Pressable, Text } = require('react-native');
  return ({
    isVisible,
    mode,
    onConfirm,
  }: {
    isVisible: boolean;
    mode: string;
    onConfirm: Function;
  }) =>
    isVisible ? (
      <Pressable onPress={() => onConfirm(new Date(2030, 0, 15, 19, 30))}>
        <Text>{`Valider ${mode}`}</Text>
      </Pressable>
    ) : null;
});

const creator = { _id: 'u-createur', firstname: 'Sam', lastname: 'Laurent' };
const baseEvent = {
  _id: 'ev1',
  title: 'Rooftop d’hiver',
  type: 'autre',
  date: '2099-12-12T21:00:00.000Z',
  format: 'inPerson',
  location: { address: '14 rue d’Austerlitz', city: 'Lyon' },
  visibility: 'private',
  showGuestList: true,
  description: 'Vin chaud',
  organiser: creator,
};

// Simule le backend : GET renvoie l'event, PUT renvoie l'event modifié avec les champs envoyés
const fetchMock = (myRole: string | null, eventOverrides: object = {}) =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    let body: object;
    // Service d'adresses (suggestions pendant la saisie)
    if (String(input).includes('data.geopf.fr'))
      body = {
        features: [
          {
            properties: {
              id: 'a1',
              label: "14 Rue d'Austerlitz 69004 Lyon",
              name: "14 Rue d'Austerlitz",
              postcode: '69004',
              city: 'Lyon',
            },
          },
        ],
      };
    else if (init?.method === 'DELETE') body = { result: true };
    else if (init?.method === 'PUT')
      body = { result: true, event: { ...baseEvent, ...JSON.parse(String(init.body)) } };
    else
      body = {
        result: true,
        event: { ...baseEvent, ...eventOverrides },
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
  expect(screen.queryByText('24')).toBeNull(); // plus de compteur à côté du texte
  expect(screen.getByLabelText('Public')).toBeOnTheScreen();
  expect(screen.getByLabelText('Privé')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Ajouter : Post')).toBeNull(); // les publications s'ajoutent depuis 5a
  // Badge « Privé » sur la photo : « Privé » = le badge + le choix Public / Privé
  expect(within(screen.getByTestId('visibility-badge')).getByText('Privé')).toBeOnTheScreen();
  expect(screen.getAllByText('Privé')).toHaveLength(2);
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
  const spy = fetchMock('coorganiser');
  await renderAs('u-coorga');
  await fireEvent.press(await screen.findByLabelText('Modifier le type'));
  await fireEvent.press(screen.getByText('Concert'));
  await fireEvent.press(screen.getByText('Enregistrer'));
  await waitFor(() => expect(putCalls(spy)[0].body).toEqual({ type: 'concert' }));
});

test('type créé (« Finance ») → sa chip remplace « Autre » dans « Ajout type »', async () => {
  fetchMock('coorganiser', { type: 'Finance' });
  await renderAs('u-coorga');
  await fireEvent.press(await screen.findByLabelText('Modifier le type'));

  expect(screen.getByRole('button', { name: 'Finance' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Autre' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Concert' })).toBeOnTheScreen();
});

test('modifier le type créé → fenêtre pré-remplie, puis PUT { type: "Bourse" }', async () => {
  const spy = fetchMock('coorganiser', { type: 'Finance' });
  await renderAs('u-coorga');
  await fireEvent.press(await screen.findByLabelText('Modifier le type'));
  await fireEvent.press(screen.getByRole('button', { name: 'Finance' }));

  expect(screen.getByText('Modifier le type')).toBeOnTheScreen();
  expect(screen.getByPlaceholderText('Précise le type (ex. Baptême)').props.value).toBe('Finance');
  await fireEvent.changeText(
    screen.getByPlaceholderText('Précise le type (ex. Baptême)'),
    'Bourse',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Valider' }));

  expect(screen.getByRole('button', { name: 'Bourse' })).toBeOnTheScreen(); // la chip a changé
  await fireEvent.press(screen.getByText('Enregistrer'));
  await waitFor(() => expect(putCalls(spy)[0].body).toEqual({ type: 'Bourse' }));
});

test('« Autre » → fenêtre « Nouveau type », puis PUT { type: "Finance" }', async () => {
  const spy = fetchMock('coorganiser', { type: 'apero' });
  await renderAs('u-coorga');
  await fireEvent.press(await screen.findByLabelText('Modifier le type'));
  await fireEvent.press(screen.getByRole('button', { name: 'Autre' }));

  expect(screen.getByText('Nouveau type d’event')).toBeOnTheScreen();
  await fireEvent.changeText(
    screen.getByPlaceholderText('Précise le type (ex. Baptême)'),
    'Finance',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Valider' }));
  await fireEvent.press(screen.getByText('Enregistrer'));
  await waitFor(() => expect(putCalls(spy)[0].body).toEqual({ type: 'Finance' }));
});

test.each(['Gérer les coorganisateurs', 'Ajouter un coorganisateur'])(
  '« %s » (admin) → ouvre la page Coorganisateur',
  async (label) => {
    fetchMock('coorganiser');
    await renderAs('u-admin');

    await fireEvent.press(await screen.findByLabelText(label));

    expect(mockNavigation.navigate).toHaveBeenCalledWith('Coorganisers', {
      eventId: 'ev1',
      title: 'Rooftop d’hiver',
      visibility: 'private',
    });
  },
);

test('« Gérer les coorganisateurs » : visible aussi pour l’organisateur', async () => {
  fetchMock('organiser');
  await renderAs('u-createur');
  expect(await screen.findByLabelText('Gérer les coorganisateurs')).toBeOnTheScreen();
});

test('modifier la date et l’heure → champs Date / Heure comme à la création, puis PUT { date }', async () => {
  const spy = fetchMock('organiser');
  await renderAs('u-createur');
  await fireEvent.press(await screen.findByLabelText('Modifier la date'));

  await fireEvent.press(screen.getByLabelText('Choisir la date'));
  await fireEvent.press(screen.getByText('Valider date'));
  await fireEvent.press(screen.getByLabelText("Choisir l'heure"));
  await fireEvent.press(screen.getByText('Valider time'));
  expect(screen.getByText('15/01/2030')).toBeOnTheScreen(); // le champ affiche la nouvelle date
  await fireEvent.press(screen.getByText('Enregistrer'));

  await waitFor(() => expect(putCalls(spy)).toHaveLength(1));
  const saved = new Date(putCalls(spy)[0].body.date);
  expect([
    saved.getFullYear(),
    saved.getMonth(),
    saved.getDate(),
    saved.getHours(),
    saved.getMinutes(),
  ]).toEqual([2030, 0, 15, 19, 30]);
});

test('modifier l’adresse → suggestions comme à la création, puis PUT { address } avec l’adresse choisie', async () => {
  const spy = fetchMock('organiser');
  await renderAs('u-createur');
  await fireEvent.press(await screen.findByLabelText('Modifier le lieu'));
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'),
    '14 rue d austerlitz',
  );

  // la suggestion apparaît après 300 ms
  await fireEvent.press(
    await screen.findByLabelText("14 Rue d'Austerlitz 69004 Lyon", {}, { timeout: 2000 }),
  );
  await fireEvent.press(screen.getByText('Enregistrer'));

  await waitFor(() =>
    expect(putCalls(spy)[0].body).toEqual({ address: "14 Rue d'Austerlitz 69004 Lyon" }),
  );
});

test('modifier le lieu en texte libre (« Chez moi ») → PUT { place } sans choisir de suggestion', async () => {
  const spy = fetchMock('organiser');
  await renderAs('u-createur');
  await fireEvent.press(await screen.findByLabelText('Modifier le lieu'));
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'),
    'Chez moi',
  );
  await fireEvent.press(screen.getByText('Enregistrer'));

  await waitFor(() => expect(putCalls(spy)[0].body).toEqual({ place: 'Chez moi' }));
});

test('event avec un lieu en texte libre → affiché tel quel', async () => {
  fetchMock('organiser', { location: undefined, place: 'Chez moi' });
  await renderAs('u-createur');
  expect(await screen.findByText('Chez moi')).toBeOnTheScreen();
});

test('le badge Privé est sur la photo, après le type et avant la date', async () => {
  fetchMock('organiser');
  await renderAs('u-createur');
  await screen.findByText('Rooftop d’hiver');
  const json = JSON.stringify(screen.toJSON());
  const typePill = json.indexOf('"Autre"');
  const privatePill = json.indexOf('"Privé"');
  expect(typePill).toBeGreaterThan(-1);
  expect(privatePill).toBeGreaterThan(typePill);
  expect(privatePill).toBeLessThan(json.indexOf('Modifier la date'));
});

test('appui sur la photo → ouvre la galerie pour changer la couverture', async () => {
  fetchMock('organiser');
  await renderAs('u-createur');

  await fireEvent.press(await screen.findByLabelText('Changer la couverture'));

  await waitFor(() => expect(mockPickImage).toHaveBeenCalled());
});

test("passer en Public → PUT { visibility: 'public' }", async () => {
  const spy = fetchMock('coorganiser');
  await renderAs('u-coorga');
  await fireEvent.press(await screen.findByLabelText('Public'));
  await waitFor(() => expect(putCalls(spy)[0].body).toEqual({ visibility: 'public' }));
});

test("créateur → bouton « Supprimer mon événement » ; un coorganisateur ne l'a pas", async () => {
  fetchMock('organiser');
  await renderAs('u-createur');
  expect(await screen.findByText('Supprimer mon événement')).toBeOnTheScreen();
});

test('coorganisateur (pas le créateur) → pas de bouton Supprimer', async () => {
  fetchMock('coorganiser');
  await renderAs('u-coorga');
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
  expect(await screen.findByText(/Seuls l’organisateur et les coorganisateurs/)).toBeOnTheScreen();
  expect(screen.queryByText('Gérer les invitations')).toBeNull();
});

test("pas de barre d'onglets en bas (écran de réglage)", async () => {
  fetchMock('organiser');
  await renderAs('u-createur');
  await screen.findByText('Rooftop d’hiver');
  expect(screen.queryByLabelText('Explorer')).toBeNull();
  expect(screen.queryByLabelText('Accueil')).toBeNull();
});

describe('ouvert juste après la création (fromCreation)', () => {
  afterEach(() => {
    mockParams = { eventId: 'ev1' };
  });

  test('geste de retour désactivé ; la flèche retour mène à la page de l’event (accueil derrière)', async () => {
    mockParams = { eventId: 'ev1', fromCreation: true };
    fetchMock('organiser');
    await renderAs('u-createur');
    await screen.findByText(/Rooftop/);
    expect(mockNavigation.setOptions).toHaveBeenCalledWith({ gestureEnabled: false });

    await fireEvent.press(screen.getByLabelText('Retour'));
    expect(mockNavigation.reset).toHaveBeenCalledWith({
      index: 1,
      routes: [{ name: 'TabNavigator' }, { name: 'EventDetail', params: { eventId: 'ev1' } }],
    });
    expect(mockNavigation.goBack).not.toHaveBeenCalled(); // pas de retour au formulaire de création
  });

  test('ouvert depuis le détail (crayon) : la flèche retour est là', async () => {
    fetchMock('organiser');
    await renderAs('u-createur');
    await screen.findByText(/Rooftop/);
    expect(screen.getByLabelText('Retour')).toBeOnTheScreen();
    expect(mockNavigation.setOptions).toHaveBeenCalledWith({ gestureEnabled: true });
  });
});

test('le nom est limité à 32 caractères dans la fenêtre d’édition', async () => {
  fetchMock('organiser');
  await renderAs('u-createur');
  await fireEvent.press(await screen.findByLabelText('Modifier le nom'));
  expect(screen.getByPlaceholderText('Nom de l’événement').props.maxLength).toBe(32);
});

test('le nom affiche un compteur, puis un message quand les 32 caractères sont atteints', async () => {
  fetchMock('organiser');
  await renderAs('u-createur');
  await fireEvent.press(await screen.findByLabelText('Modifier le nom'));
  const field = screen.getByPlaceholderText('Nom de l’événement');

  await fireEvent.changeText(field, 'Fight club');
  expect(screen.getByText('10/32')).toBeOnTheScreen();

  await fireEvent.changeText(field, 'a'.repeat(32));
  expect(screen.getByText('Maximum atteint : 32 caractères')).toBeOnTheScreen();
});

test('« Afficher la liste des invités » → PUT /events/:id { showGuestList: false }', async () => {
  const spy = fetchMock('organiser');
  await renderAs('u-createur');
  await fireEvent.press(await screen.findByRole('switch'));
  await waitFor(() =>
    expect(putCalls(spy)).toEqual([
      { url: 'http://backend.test/events/ev1', body: { showGuestList: false } },
    ]),
  );
  expect(screen.getByRole('switch')).not.toBeChecked();
});

test('une fiche de gestion terminée masque les nouvelles invitations', async () => {
  fetchMock('organiser', { date: '2000-01-01T10:00:00Z' });
  await renderAs('u-createur');
  expect(await screen.findByText('Ils ont participé')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Inviter')).toBeNull();
  expect(screen.queryByLabelText('Gérer les coorganisateurs')).toBeNull();
});
