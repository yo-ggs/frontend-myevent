import { act, render, screen, fireEvent } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import app from '../reducers/app';
import OnboardingScreen from '../screens/onboarding/OnboardingScreen';
import OnBoardingIA, { STEPS } from '../screens/onboarding/OnBoardingIA';
import OnBoarding1 from '../screens/onboarding/OnBoarding1';

// Fausse navigation : on vérifie seulement l'écran ouvert à la fin de l'onboarding
const mockNavigation = { reset: jest.fn(), navigate: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));

function makeStore(token: string | null) {
  return configureStore({
    reducer: { user, app },
    preloadedState: {
      user: { value: { token, email: null, photos: [], profile: null } },
      app: { value: { onboardingDone: false, pendingInviteToken: null, tipsSeen: [] } },
    },
  });
}

async function renderOnboarding(token: string | null) {
  const store = makeStore(token);
  await render(
    <Provider store={store}>
      <OnboardingScreen />
    </Provider>,
  );
  return store;
}

// Page 2 seule (le post a besoin du store Redux)
async function renderPage2() {
  await render(
    <Provider store={makeStore(null)}>
      <OnBoarding1 width={390} />
    </Provider>,
  );
}

// Par défaut, le backend ne répond pas : la page 2 garde ses events d'exemple
beforeEach(() => {
  globalThis.fetch = jest.fn().mockRejectedValue(new Error('hors ligne'));
});

afterEach(() => {
  jest.clearAllMocks();
});

test('les 4 pages, dans l’ordre : créer avec l’IA, inviter, trouver, vivre l’event', async () => {
  await renderOnboarding(null);

  expect(screen.getByText('01 / Créer avec l’IA')).toBeTruthy();
  expect(screen.getByText('Dis-le. C’est créé.')).toBeTruthy();
  expect(screen.getByText('02 / Inviter')).toBeTruthy();
  expect(screen.getByText('Invite tes proches. Organisez à plusieurs.')).toBeTruthy();
  expect(screen.getByText('03 / Trouver un événement')).toBeTruthy();
  expect(screen.getByText('Tes envies. Ta prochaine sortie.')).toBeTruthy();
  expect(screen.getByText('04 / Vivre l’événement')).toBeTruthy();
  expect(screen.getByText('Tout l’event au même endroit.')).toBeTruthy();
});

test('page 1 : l’animation de l’IA se déroule puis recommence', async () => {
  jest.useFakeTimers();
  // Avance l'animation de plusieurs étapes (durées dans STEPS)
  const play = async (from: number, count: number) => {
    for (let i = from; i < from + count; i++) {
      await act(async () => {
        jest.advanceTimersByTime(STEPS[i % STEPS.length]);
      });
    }
  };
  const words = 9; // « L’anniversaire de Lou, samedi à 20 h à Lyon »

  await render(<OnBoardingIA width={390} />);

  // Écoute : champs vides
  expect(screen.getByText('Décris-nous ton event !')).toBeTruthy();
  expect(screen.getByText('Nom de l’event…')).toBeTruthy();
  expect(screen.queryByText('Anniversaire de Lou')).toBeNull();

  // La phrase s'écrit mot à mot
  await play(0, 3);
  expect(screen.getByText('« L’anniversaire de Lou,')).toBeTruthy();
  await play(3, words - 2);
  expect(screen.getByText('« L’anniversaire de Lou, samedi à 20 h à Lyon »')).toBeTruthy();

  // Étapes : 0 écoute, 1 à 9 un mot, 10 l'IA réfléchit, 11 à 13 un champ, 14 « C'est prêt ! »
  // L'IA réfléchit (micro éteint), puis les 3 champs se remplissent un par un
  await play(words + 1, 1);
  expect(screen.getByText('Anniversaire de Lou')).toBeTruthy();
  expect(screen.getByText('Date')).toBeTruthy(); // pas encore rempli
  await play(words + 2, 2);
  expect(screen.getByText('Samedi 14 juin · 20:00')).toBeTruthy();
  expect(screen.getByText('Lyon')).toBeTruthy();
  await play(words + 4, 1);
  expect(screen.getByText('C’est prêt !')).toBeTruthy();

  // Fin : tout se vide et l'animation recommence
  await play(STEPS.length - 1, 1);
  expect(screen.getByText('Décris-nous ton event !')).toBeTruthy();
  expect(screen.getByText('Nom de l’event…')).toBeTruthy();

  jest.useRealTimers();
});

// Réponses du backend pour la page 2 : la liste Explorer, le détail de l'event et ses publications
const EXPLORE = {
  result: true,
  events: [
    { _id: 'e1', title: 'Sans photo', type: 'apero', coverImage: null },
    {
      _id: 'e2',
      title: 'Concert au parc',
      type: 'concert',
      date: '2027-07-01T18:00:00.000Z',
      coverImage: { url: 'https://img.test/concert.jpg' },
      location: { city: 'Paris' },
      participantsCount: 3,
    },
  ],
};
const MANON = { _id: 'u1', firstname: 'Manon', lastname: 'Petit' };
const DETAIL = {
  result: true,
  event: { _id: 'e2', title: 'Concert au parc', description: 'Du rock au soleil !', organiser: MANON },
  participants: [{ _id: 'p1', role: 'organiser', user: MANON }],
  participantsCount: 3,
  myRole: null,
  myStatus: null,
  lastPublication: null,
};
const FEED = {
  result: true,
  publications: [
    {
      _id: 'pub1',
      event: 'e2',
      author: MANON,
      kind: 'post',
      createdAt: '2026-12-01T10:00:00.000Z',
      post: { content: 'Qui vient en vélo ?', media: [], likes: [], comments: [] },
    },
  ],
};

// Faux backend : répond selon l'adresse appelée (null : l'appel échoue)
function mockBackend(routes: Record<string, unknown>) {
  globalThis.fetch = jest.fn((url: string) => {
    const body = routes[url.replace('http://backend.test', '')];
    return body
      ? Promise.resolve({ ok: true, json: async () => body })
      : Promise.reject(new Error('hors ligne'));
  }) as unknown as typeof fetch;
}

test('page 2 : montre les events publics de l’app qui ont une photo, avec leurs infos', async () => {
  mockBackend({
    '/events/explore': EXPLORE,
    '/events/e2': DETAIL,
    '/events/e2/publications': FEED,
  });

  await renderPage2();

  expect(await screen.findByText('Concert au parc')).toBeTruthy();
  expect(screen.getByText('Paris')).toBeTruthy();
  expect(screen.getByText('Public')).toBeTruthy();
  expect(screen.getByText('Du rock au soleil !')).toBeTruthy();
  expect(screen.getByText('Organisé par Manon Petit')).toBeTruthy();
  expect(screen.getByText('3 confirmés')).toBeTruthy();
  expect(screen.getByText('Qui vient en vélo ?')).toBeTruthy();
  expect(screen.queryByText('On mange quoi ?')).toBeNull(); // pas le sondage d'exemple
  expect(screen.queryByText('Sans photo')).toBeNull();
  expect(globalThis.fetch).not.toHaveBeenCalledWith(
    'http://backend.test/events/e1',
    expect.anything(),
  );
});

test('page 2 : détails indisponibles, l’event garde les infos de la liste', async () => {
  mockBackend({ '/events/explore': EXPLORE }); // le détail et les publications échouent

  await renderPage2();

  expect(await screen.findByText('Concert au parc')).toBeTruthy();
  expect(screen.getByText('Rejoins l’event et ramène ta bonne humeur !')).toBeTruthy();
  expect(screen.getByText('3 confirmés')).toBeTruthy();
  expect(screen.getByText('Aucune publication pour l’instant.')).toBeTruthy();
  expect(screen.queryByText(/Organisé par/)).toBeNull();
});

test('page 2 : backend injoignable, on garde les events d’exemple', async () => {
  await renderPage2();

  expect(screen.getByText('Soirée rooftop')).toBeTruthy();
  expect(screen.getByText('Organisé par Lou Martin')).toBeTruthy();
  expect(screen.getByText('18 confirmés')).toBeTruthy();
  expect(screen.getByText('On mange quoi ?')).toBeTruthy();
});

test('pas connecté : Passer marque l’onboarding comme vu et ouvre Explorer', async () => {
  const store = await renderOnboarding(null);

  await fireEvent.press(screen.getByRole('button', { name: 'Passer' }));

  expect(store.getState().app.value.onboardingDone).toBe(true);
  expect(mockNavigation.reset).toHaveBeenCalledWith({ index: 0, routes: [{ name: 'Explore' }] });
});

test('connecté (mode test) : Passer ouvre l’Accueil', async () => {
  await renderOnboarding('abc123');

  await fireEvent.press(screen.getByRole('button', { name: 'Passer' }));

  expect(mockNavigation.reset).toHaveBeenCalledWith({
    index: 0,
    routes: [{ name: 'TabNavigator' }],
  });
});
