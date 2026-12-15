import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import Explosion from '../components/ui/Explosion';
import EventDetailScreen from '../screens/event/EventDetailScreen';

// L'explosion de confettis est remplacée par un faux dans jest.setup.js (elle se termine tout de suite).
// Vrai si elle a été affichée, avec (true) ou sans (false) le fond prune
const explosionShown = (withBackground: boolean) =>
  (Explosion as jest.Mock).mock.calls.some(
    ([props]) => props.visible && !!props.withBackground === withBackground,
  );

// Fausse navigation : l'écran reçoit eventId en paramètre, et useFocusEffect charge les données au montage
const mockNavigate = jest.fn();
const mockReset = jest.fn();
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useNavigation: () => ({
      navigate: mockNavigate,
      goBack: jest.fn(),
      canGoBack: () => true,
      reset: mockReset,
    }),
    useRoute: () => ({ params: { eventId: 'ev1' } }),
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
  };
});

const user1 = { _id: 'u-me', firstname: 'Sam', lastname: 'Laurent' };
const LOU_PHOTO = 'https://res.cloudinary.com/demo/lou.jpg';
const lou = { _id: 'u-lou', firstname: 'Lou', lastname: 'Martin', avatar: { url: LOU_PHOTO } };

// Titre de l'event (un test le remplace par un titre long)
let mockTitle = 'Rooftop d’hiver';
let mockFinished = false;
let mockVisibility = 'private';
let mockOrganiser = user1; // organisateur de l'event (user1 = l'utilisateur connecté)

// Réponse de GET /events/:id, avec le rôle choisi pour le test
const detailResponse = (myRole: string | null) => ({
  result: true,
  event: {
    _id: 'ev1',
    title: mockTitle,
    type: 'autre',
    date: mockFinished ? '2000-12-12T21:00:00.000Z' : '2099-12-12T21:00:00.000Z',
    format: 'inPerson',
    location: { address: '14 rue d’Austerlitz', city: 'Lyon' },
    visibility: mockVisibility,
    showGuestList: true,
    description: 'Vin chaud, DJ set et vue sur la ville.',
    organiser: mockOrganiser,
  },
  isFinished: mockFinished,
  myRole,
  myStatus: myRole ? (mockStatus ?? 'accepted') : null,
  participants: [
    { _id: 'p1', user: user1, role: 'organiser' },
    { _id: 'p2', user: lou, role: 'coorganiser' },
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
let mockStatus: string | null = null; // null → accepted par défaut
// GET /events/:id/participants (l'organisateur quitte : à qui transmettre son rôle)
let mockGuestRows: object[] = [];
const fetchMock = () =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    const body = url.endsWith('/publications')
      ? feedResponse
      : url.endsWith('/participants')
        ? { result: true, participants: mockGuestRows }
        : url.includes('/pin') || url.endsWith('/participation') || url.endsWith('/join')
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
  await screen.findByText(mockTitle); // attend la fin du chargement
};

afterEach(() => {
  jest.restoreAllMocks();
  mockNavigate.mockClear();
  mockReset.mockClear();
  (Explosion as jest.Mock).mockClear();
  mockStatus = null;
  mockVisibility = 'private';
  mockFinished = false;
  mockGuestRows = [];
  mockTitle = 'Rooftop d’hiver';
  mockOrganiser = user1;
});

test('titre long (32 caractères) → affiché en entier sur une ligne, sans « … »', async () => {
  mockRole = 'guest';
  mockTitle = 'Anniversaire surprise de Lou 30!'; // 32 caractères, le maximum
  fetchMock();
  await renderScreen();

  const title = screen.getByText('Anniversaire surprise de Lou 30!');
  expect(title.props.numberOfLines).toBe(1);
  expect(screen.queryByText(/…/)).toBeNull();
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

test("je suis l'organisateur → « Organisé par moi »", async () => {
  mockRole = 'organiser';
  fetchMock();
  await renderScreen();

  expect(screen.getByText('Organisé par moi')).toBeOnTheScreen();
});

test("un autre organise → son prénom et son nom sous l'adresse", async () => {
  mockRole = 'guest';
  mockOrganiser = lou;
  fetchMock();
  await renderScreen();

  expect(screen.getByText('Organisé par Lou Martin')).toBeOnTheScreen();
});

test.each(['organiser', 'coorganiser'])(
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

// Libellés des boutons du menu « ⋯ » ouvert par Alert.alert
const menuButtons = (alertSpy: jest.SpyInstance) =>
  (alertSpy.mock.calls.at(-1)![2] as { text: string }[]).map((b) => b.text);

test('« ⋯ » : visible sur ses propres posts seulement pour un coorganisateur', async () => {
  mockRole = 'coorganiser'; // coorganisateur : seulement son propre post (pub1, auteur u-me)
  fetchMock();
  await renderScreen();
  expect(screen.getAllByLabelText('Options du post')).toHaveLength(1);
});

test('organisateur → « ⋯ » sur tous les posts', async () => {
  mockRole = 'organiser';
  fetchMock();
  await renderScreen();
  expect(screen.getAllByLabelText('Options du post')).toHaveLength(2);
});

test('auteur → le menu propose Modifier et Supprimer ; Modifier ouvre le formulaire pré-rempli', async () => {
  mockRole = 'coorganiser';
  fetchMock();
  const alertSpy = jest.spyOn(Alert, 'alert');
  await renderScreen();

  await fireEvent.press(screen.getByLabelText('Options du post')); // pub1, son propre post
  expect(menuButtons(alertSpy)).toEqual(['Modifier le post', 'Supprimer le post', 'Annuler']);

  const buttons = alertSpy.mock.calls.at(-1)![2]!;
  await buttons.find((b) => b.text === 'Modifier le post')!.onPress!();
  expect(mockNavigate).toHaveBeenCalledWith('CreatePost', {
    eventId: 'ev1',
    eventTitle: 'Rooftop d’hiver',
    publication: expect.objectContaining({ _id: 'pub1' }),
  });
});

test("organisateur sur le post d'un autre → seulement Supprimer", async () => {
  mockRole = 'organiser';
  fetchMock();
  const alertSpy = jest.spyOn(Alert, 'alert');
  await renderScreen();

  await fireEvent.press(screen.getAllByLabelText('Options du post')[1]); // pub2, publié par Lou
  expect(menuButtons(alertSpy)).toEqual(['Supprimer le post', 'Annuler']);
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

test('le compte à rebours est entre la description et « Les invités »', async () => {
  mockRole = 'guest';
  fetchMock();
  await renderScreen();
  const json = JSON.stringify(screen.toJSON());
  expect(json.indexOf('Vin chaud, DJ set')).toBeLessThan(json.indexOf('jours'));
  expect(json.indexOf('jours')).toBeLessThan(json.indexOf('Les invités'));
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

// Appels du fetch espionné vers l'URL donnée, avec la méthode et le corps envoyés
const callsTo = (spy: jest.SpyInstance, url: string) =>
  spy.mock.calls
    .filter(([u]) => String(u) === url)
    .map(([, init]) => ({
      method: (init as RequestInit)?.method ?? 'GET',
      body: (init as RequestInit)?.body
        ? JSON.parse(String((init as RequestInit).body))
        : undefined,
    }));

const PARTICIPATION_URL = 'http://backend.test/events/ev1/participation';

test.each(['organiser', 'coorganiser'])(
  '%s → ni « Je participe », ni « Quitter l’événement »',
  async (role) => {
    mockRole = role;
    fetchMock();
    await renderScreen();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByLabelText('Quitter l’événement')).toBeNull();
  },
);

// En pause : l'organisateur n'a plus le bouton « Quitter l'événement » (invités seulement).
// À réactiver si le bouton revient pour lui (fenêtre « Transmettre et quitter »).
test.skip('organisateur sans coorganisateur : Quitter → alerte, rien n’est supprimé', async () => {
  mockRole = 'organiser';
  mockGuestRows = [{ _id: 'p1', user: user1, role: 'organiser', status: 'accepted' }];
  const spy = fetchMock();
  const alert = jest.spyOn(Alert, 'alert');
  await renderScreen();

  await fireEvent.press(screen.getByLabelText('Quitter l’événement'));

  await waitFor(() =>
    expect(alert).toHaveBeenCalledWith('Impossible de quitter', expect.stringContaining('coorganisateur')),
  );
  expect(callsTo(spy, PARTICIPATION_URL).some((c) => c.method === 'DELETE')).toBe(false);
});

// En pause, même raison que le test au-dessus
test.skip('organisateur : choisit un coorganisateur → DELETE { newOrganiserId }, demande envoyée, il reste sur la page', async () => {
  mockRole = 'organiser';
  mockGuestRows = [
    { _id: 'p1', user: user1, role: 'organiser', status: 'accepted' },
    { _id: 'p2', user: lou, role: 'coorganiser', status: 'accepted' },
  ];
  const spy = fetchMock();
  const alert = jest.spyOn(Alert, 'alert');
  await renderScreen();

  await fireEvent.press(screen.getByLabelText('Quitter l’événement'));
  expect(
    await screen.findByText('Choisis à qui transmettre ton rôle d’organisateur.'),
  ).toBeOnTheScreen();

  // Sans choix : message d'erreur, pas d'appel
  await fireEvent.press(screen.getByRole('button', { name: 'Transmettre et quitter' }));
  expect(screen.getByText('Choisis un coorganisateur.')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Choisir' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Transmettre et quitter' }));

  await waitFor(() =>
    expect(alert).toHaveBeenCalledWith(
      'Demande envoyée',
      expect.stringContaining('Demande envoyée à Lou Martin'),
    ),
  );
  expect(callsTo(spy, PARTICIPATION_URL)).toEqual([
    { method: 'DELETE', body: { newOrganiserId: 'u-lou' } },
  ]);
  // Il quittera l'event seulement quand Lou aura accepté
  expect(mockReset).not.toHaveBeenCalled();
});

test('participant confirmé → « Je participe » (activé) ; un appui passe à declined', async () => {
  mockRole = 'guest';
  const spy = fetchMock();
  await renderScreen();
  const toggle = screen.getByRole('switch');
  expect(toggle).toHaveAccessibleName('Je participe');
  expect(toggle).toBeChecked();
  expect(screen.getByLabelText('Quitter l’événement')).toBeOnTheScreen();

  await fireEvent.press(toggle);
  await waitFor(() =>
    expect(callsTo(spy, 'http://backend.test/events/ev1/participation')).toEqual([
      { method: 'PUT', body: { status: 'declined' } },
    ]),
  );
  expect(explosionShown(false)).toBe(false); // « Je ne participe pas » : pas de confettis
});

test.each(['declined', 'invited'])(
  'statut %s → « Je ne participe pas » (désactivé) ; un appui passe à accepted',
  async (status) => {
    mockRole = 'guest';
    mockStatus = status;
    const spy = fetchMock();
    await renderScreen();
    const toggle = screen.getByRole('switch');
    expect(toggle).toHaveAccessibleName('Je ne participe pas');
    expect(toggle).not.toBeChecked();

    await fireEvent.press(toggle);
    await waitFor(() =>
      expect(callsTo(spy, 'http://backend.test/events/ev1/participation')).toEqual([
        { method: 'PUT', body: { status: 'accepted' } },
      ]),
    );
    // « Je participe » : confettis par-dessus l'écran, sans fond
    await waitFor(() => expect(explosionShown(false)).toBe(true));
  },
);

test("Quitter l'événement → confirmation, DELETE /events/:id/participation puis retour à l'accueil", async () => {
  mockRole = 'guest';
  const spy = fetchMock();
  const alertSpy = jest.spyOn(Alert, 'alert');
  await renderScreen();

  await fireEvent.press(screen.getByLabelText('Quitter l’événement'));
  expect(callsTo(spy, 'http://backend.test/events/ev1/participation')).toEqual([]); // rien avant de confirmer
  const buttons = alertSpy.mock.calls[0][2]!;
  await buttons.find((b) => b.text === 'Quitter')!.onPress!();

  expect(callsTo(spy, 'http://backend.test/events/ev1/participation')).toEqual([
    { method: 'DELETE', body: undefined },
  ]);
  expect(mockReset).toHaveBeenCalledWith({ index: 0, routes: [{ name: 'TabNavigator' }] });
});

test('barre « Les invités » → ouvre la liste des invités', async () => {
  mockRole = 'guest';
  fetchMock();
  await renderScreen();
  await fireEvent.press(screen.getByLabelText('Voir la liste des invités'));
  expect(mockNavigate).toHaveBeenCalledWith('Guests', {
    eventId: 'ev1',
    title: 'Rooftop d’hiver',
    visibility: 'private',
  });
});

test('photo de profil : affichée dans « Les invités » et sur ses posts (sinon initiales)', async () => {
  mockRole = 'guest';
  fetchMock();
  await renderScreen();

  // Lou a une photo : une fois dans la pile « Les invités », une fois sur son post
  const rendered = JSON.stringify(screen.toJSON());
  expect(rendered.split(LOU_PHOTO).length - 1).toBe(2);
  // Sam n'a pas de photo : ses initiales restent affichées
  expect(screen.getAllByText('SL').length).toBeGreaterThan(0);
});

test('une fiche terminée affiche son historique et masque la participation', async () => {
  mockFinished = true;
  mockRole = 'guest';
  fetchMock();
  try {
    await renderScreen();
    expect(await screen.findByText('EVENT TERMINÉ')).toBeOnTheScreen();
    expect(screen.getByText('Ils ont participé')).toBeOnTheScreen();
    expect(screen.queryByRole('switch', { name: 'Je participe' })).toBeNull();
    expect(screen.queryByText('Compte à rebours')).toBeNull();
  } finally {
    mockFinished = false;
  }
});

test('un coorganisateur peut publier un compte à rebours avec un texte', async () => {
  mockRole = 'coorganiser';
  const spy = fetchMock();
  const responses = spy.getMockImplementation();
  spy.mockImplementation(async (input, options) => {
    if (options?.method !== 'POST') return responses!(input, options);
    const body = JSON.parse(String(options.body));
    expect(body.kind).toBe('countdown');
    expect(body.countdownText).toBe('Ouverture des portes');
    expect(body.countdownTo).toBe(new Date(detailResponse('coorganiser').event.date).toISOString());
    return {
      ok: true,
      json: async () => ({ result: true, publication: { _id: 'countdown-new', ...body } }),
    } as Response;
  });
  await renderScreen();
  await fireEvent.press(screen.getByLabelText('Ajouter : Compte à rebours'));
  await fireEvent.changeText(screen.getByPlaceholderText('Texte...'), 'Ouverture des portes');
  await fireEvent.press(screen.getByRole('button', { name: 'Oui' }));
  expect(await screen.findByText('Ouverture des portes')).toBeOnTheScreen();
});

test('« Sondage + » ouvre la fenêtre « Nouveau sondage » (gestionnaires)', async () => {
  mockRole = 'organiser';
  fetchMock();
  await renderScreen();
  await fireEvent.press(screen.getByLabelText('Ajouter : Sondage'));
  expect(screen.getByText('Nouveau sondage')).toBeOnTheScreen();
});

test('invité confirmé → vote à un sondage : PUT /publications/:id/vote, coche tout de suite', async () => {
  mockRole = 'guest';
  const poll = {
    _id: 'poll1',
    event: 'ev1',
    author: lou,
    kind: 'poll',
    createdAt: '2026-12-09T15:00:00.000Z',
    poll: {
      question: 'On mange quoi ?',
      options: [
        { _id: 'o1', label: 'Pizzas', votes: ['u-lou'] },
        { _id: 'o2', label: 'Raclette', votes: [] },
      ],
      multipleChoice: false,
    },
  };
  const spy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    const body = url.endsWith('/vote')
      ? {
          result: true,
          publication: {
            ...poll,
            poll: {
              ...poll.poll,
              options: [
                { _id: 'o1', label: 'Pizzas', votes: ['u-lou'] },
                { _id: 'o2', label: 'Raclette', votes: ['u-me'] },
              ],
            },
          },
        }
      : url.endsWith('/publications')
        ? { result: true, publications: [poll] }
        : detailResponse(mockRole);
    return { ok: true, status: 200, json: async () => body } as Response;
  });
  await renderScreen();

  await fireEvent.press(screen.getByLabelText('Raclette, 0 %'));

  await waitFor(() => expect(screen.getByRole('radio', { name: 'Raclette, 50 %' })).toBeChecked());
  const voteCall = spy.mock.calls.find(([url]) => String(url).endsWith('/vote'));
  expect(String(voteCall?.[0])).toBe('http://backend.test/publications/poll1/vote');
  expect((voteCall?.[1] as RequestInit).method).toBe('PUT');
  expect(JSON.parse(String((voteCall?.[1] as RequestInit).body))).toEqual({ optionIds: ['o2'] });
});

test('event public dont je ne fais pas partie → « Je ne participe pas » ; un appui rejoint l’event', async () => {
  mockRole = null; // pas de participation
  mockVisibility = 'public';
  const spy = fetchMock();
  await renderScreen();

  const toggle = screen.getByRole('switch');
  expect(toggle).toHaveAccessibleName('Je ne participe pas');
  expect(toggle).not.toBeChecked();
  expect(screen.queryByLabelText('Quitter l’événement')).toBeNull();

  await fireEvent.press(toggle);
  await waitFor(() => {
    const joinCall = spy.mock.calls.find(([url]) => String(url).endsWith('/join'));
    expect(String(joinCall?.[0])).toBe('http://backend.test/events/ev1/join');
    expect((joinCall?.[1] as RequestInit).method).toBe('POST');
  });
});

test('event public terminé, sans participation → pas d’interrupteur', async () => {
  mockRole = null;
  mockVisibility = 'public';
  mockFinished = true;
  fetchMock();
  await renderScreen();
  expect(screen.queryByRole('switch')).toBeNull();
});
