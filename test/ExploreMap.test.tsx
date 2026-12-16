import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import * as Location from 'expo-location';
import user from '../reducers/user';
import ExploreMap from '../components/explore/ExploreMap';

// Carte Explorer (vue « Carte » d'ExploreScreen). react-native-maps est remplacé par de simples
// <View> (jest.setup.js) : un marqueur se « touche » avec fireEvent.press sur son testID.

const mockOpenEvent = jest.fn();
const mockBack = jest.fn();
// Critères reçus de la liste
let mockParams: Partial<React.ComponentProps<typeof ExploreMap>> = {};

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

const LYON = { code: '69123', name: 'Lyon', department: '69', latitude: 45.76, longitude: 4.84 };
const ME = { latitude: 48.85, longitude: 2.35 };

// Events renvoyés par GET /events/explore : 2 sur la carte, 1 sans adresse (lieu libre)
const events = [
  {
    _id: 'e1',
    title: 'Ciné plein air d’hiver',
    type: 'autre',
    date: new Date(2099, 11, 19, 20, 30).toISOString(), // 20 h 30 → Soirée
    location: { city: 'Lyon', coordinates: [4.83, 45.76] },
    distanceMeters: 1800,
    participantsCount: 130,
    coverImage: { url: 'https://img.test/cine.jpg' },
  },
  {
    _id: 'e2',
    title: 'Open mic',
    type: 'concert',
    date: new Date(2099, 11, 13, 9, 0).toISOString(),
    location: { city: 'Lyon', coordinates: [4.85, 45.75] },
    distanceMeters: 3100,
    participantsCount: 1,
  },
  { _id: 'e3', title: 'Chez Tati', type: 'anniv', place: 'Chez Tati', participantsCount: 4 },
];

const mockBackend = (list: object[] = events) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ result: true, events: list }),
  } as Response);

// Paramètres envoyés à /events/explore lors du dernier appel
const sentParams = (spy: jest.SpyInstance) =>
  new URL(String(spy.mock.calls.at(-1)?.[0])).searchParams;

const renderScreen = async () => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: { value: { token: 'abc', email: 'x@test.fr', photos: [], profile: null } },
    },
  });
  await render(
    <Provider store={store}>
      <ExploreMap {...mockParams} onBack={mockBack} onOpenEvent={mockOpenEvent} />
    </Provider>,
  );
};

const allowLocation = (granted: boolean) => {
  jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ granted } as never);
  jest.mocked(Location.getLastKnownPositionAsync).mockResolvedValue({ coords: ME } as never);
  jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({ coords: ME } as never);
};

beforeEach(() => {
  mockParams = {};
  jest.mocked(Location.requestForegroundPermissionsAsync).mockClear();
  jest.mocked(Location.getCurrentPositionAsync).mockClear();
  allowLocation(true);
});
afterEach(() => {
  jest.restoreAllMocks();
  mockOpenEvent.mockClear();
  mockBack.mockClear();
});

test('sans critère : position de l’utilisateur envoyée, un marqueur par event avec adresse', async () => {
  const spy = mockBackend();
  await renderScreen();

  expect(await screen.findByTestId('marker-e1')).toBeOnTheScreen();
  expect(screen.getByTestId('marker-e2')).toBeOnTheScreen();
  expect(screen.queryByTestId('marker-e3')).toBeNull(); // lieu libre : pas de coordonnées
  // Chaque marqueur contient le cornet de l'app (sans carré de fond)
  for (const id of ['marker-e1', 'marker-e2']) {
    expect(within(screen.getByTestId(id)).getByTestId('pin-icon')).toBeOnTheScreen();
  }
  expect(screen.getByText('Lieux · Type · Date')).toBeOnTheScreen();

  const params = sentParams(spy);
  expect(params.get('lat')).toBe('48.85');
  expect(params.get('lng')).toBe('2.35');
  expect(params.get('city')).toBeNull();
});

test('appui sur un marqueur → fiche (date, titre, moment, distance, participants), appui sur la fiche → l’event', async () => {
  mockBackend();
  await renderScreen();

  await fireEvent.press(await screen.findByTestId('marker-e1'));

  expect(screen.getByText('Ciné plein air d’hiver')).toBeOnTheScreen();
  expect(screen.getByText('Soirée · 1,8 km · 130 participants')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Voir' })).toBeNull(); // plus de bouton « Voir »
  await fireEvent.press(
    screen.getByRole('button', { name: 'Voir l’événement : Ciné plein air d’hiver' }),
  );
  expect(mockOpenEvent).toHaveBeenCalledWith('e1');

  // Un appui ailleurs sur la carte ferme la fiche
  await fireEvent.press(screen.getByTestId('explore-map'), { nativeEvent: {} });
  expect(screen.queryByText('Ciné plein air d’hiver')).toBeNull();
});

test('pin : fond rose clair, prune pour l’event sélectionné', async () => {
  const { StyleSheet } = require('react-native');
  const { colors } = require('../styles/theme');
  mockBackend();
  await renderScreen();
  // Fond de la goutte = parent de l'image du cornet
  const pinColor = (id: string) =>
    StyleSheet.flatten(within(screen.getByTestId(id)).getByTestId('pin-icon').parent?.props.style)
      ?.backgroundColor;

  await screen.findByTestId('marker-e1');
  expect(pinColor('marker-e1')).toBe(colors.roseLight);

  await fireEvent.press(screen.getByTestId('marker-e1'));
  expect(pinColor('marker-e1')).toBe(colors.prune);
  expect(pinColor('marker-e2')).toBe(colors.roseLight);
});

test('fiche de l’event : sa photo en fond, sous un dégradé foncé', async () => {
  const { colors } = require('../styles/theme');
  mockBackend();
  await renderScreen();

  await fireEvent.press(await screen.findByTestId('marker-e1'));
  const card = screen.getByRole('button', { name: 'Voir l’événement : Ciné plein air d’hiver' });
  const { processColor } = require('react-native');
  const json = JSON.stringify(screen.toJSON());
  expect(card).toBeOnTheScreen();
  expect(json).toContain('https://img.test/cine.jpg');
  // couleurs du dégradé, converties en nombres par React Native : foncé, pas le clair de la liste
  expect(json).toContain(String(processColor('rgba(28,16,34,0.96)')));
  expect(json).not.toContain(String(processColor(colors.page)));
});

test('les critères de la liste (ville, type, date) partent dans la recherche', async () => {
  const day = new Date(2026, 11, 19, 15, 0);
  mockParams = { query: '', types: ['concert'], cities: [LYON], dates: [{ from: day, to: day }] };
  const spy = mockBackend();
  await renderScreen();

  await screen.findByTestId('marker-e1');
  const params = sentParams(spy);
  expect(params.get('type')).toBe('concert');
  expect(params.get('city')).toBe('Lyon');
  // Ville choisie : c'est elle qui sert de centre, pas la position de l'utilisateur
  expect(params.get('lat')).toBe('45.76');
  expect(params.get('lng')).toBe('4.84');
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  // Le jour choisi, de minuit à minuit
  const from = new Date(day);
  from.setHours(0, 0, 0, 0);
  expect(params.get('dateFrom')).toBe(from.toISOString());
  expect(screen.getByText(`Lyon · Concert · ${day.toLocaleDateString('fr-FR')}`)).toBeOnTheScreen();
});

test('plage de dates → du premier jour à minuit au lendemain du dernier, « 19/12 → 23/12 »', async () => {
  const from = new Date(2026, 11, 19, 15, 0);
  const to = new Date(2026, 11, 23, 10, 0);
  mockParams = { cities: [LYON], dates: [{ from, to }] };
  const spy = mockBackend();
  await renderScreen();

  await screen.findByTestId('marker-e1');
  const params = sentParams(spy);
  expect(params.get('dateFrom')).toBe(new Date(2026, 11, 19).toISOString());
  expect(params.get('dateTo')).toBe(new Date(2026, 11, 24).toISOString());
  expect(screen.getByText('Lyon · 19/12 → 23/12')).toBeOnTheScreen();
});

test('plusieurs types et plusieurs villes → paramètres répétés, carte centrée sur l’utilisateur', async () => {
  const PARIS = { code: '75056', name: 'Paris', department: '75', latitude: 48.86, longitude: 2.35 };
  mockParams = { types: ['concert', 'apero'], cities: [LYON, PARIS] };
  const spy = mockBackend();
  await renderScreen();

  await screen.findByTestId('marker-e1');
  const params = sentParams(spy);
  expect(params.getAll('type')).toEqual(['concert', 'apero']);
  expect(params.getAll('city')).toEqual(['Lyon', 'Paris']);
  // plusieurs villes : c'est la position de l'utilisateur qui sert de centre
  expect(params.get('lat')).toBe('48.85');
  expect(screen.getByText('Lyon, Paris · Concert, Apéro')).toBeOnTheScreen();
});

test('deux plages de dates → deux paires dateFrom / dateTo, « 19/12 → 20/12, 26/12 »', async () => {
  mockParams = {
    cities: [LYON],
    dates: [
      { from: new Date(2026, 11, 19), to: new Date(2026, 11, 20) },
      { from: new Date(2026, 11, 26), to: new Date(2026, 11, 26) },
    ],
  };
  const spy = mockBackend();
  await renderScreen();

  await screen.findByTestId('marker-e1');
  const params = sentParams(spy);
  expect(params.getAll('dateFrom')).toEqual([
    new Date(2026, 11, 19).toISOString(),
    new Date(2026, 11, 26).toISOString(),
  ]);
  expect(params.getAll('dateTo')).toEqual([
    new Date(2026, 11, 21).toISOString(),
    new Date(2026, 11, 27).toISOString(),
  ]);
  expect(screen.getByText('Lyon · 19/12 → 20/12, 26/12/2026')).toBeOnTheScreen();
});

test('type et date sans ville → c’est la position de l’utilisateur qui compte', async () => {
  mockParams = {
    types: ['apero'],
    cities: [],
    dates: [{ from: new Date(2026, 11, 19), to: new Date(2026, 11, 19) }],
  };
  const spy = mockBackend();
  await renderScreen();

  await screen.findByTestId('marker-e1');
  const params = sentParams(spy);
  expect(params.get('type')).toBe('apero');
  expect(params.get('lat')).toBe('48.85');
  expect(params.get('city')).toBeNull();
});

test('position refusée et pas de ville → recherche sans position', async () => {
  allowLocation(false);
  const spy = mockBackend();
  await renderScreen();

  await screen.findByTestId('marker-e1');
  expect(sentParams(spy).get('lat')).toBeNull();
});

test('aucun event avec adresse → message', async () => {
  mockBackend([events[2]]);
  await renderScreen();

  expect(await screen.findByText('Aucun événement avec une adresse à afficher.')).toBeOnTheScreen();
});

test('chevron « Retour à la liste » → onBack', async () => {
  mockBackend();
  await renderScreen();
  await screen.findByTestId('marker-e1');

  await fireEvent.press(screen.getByRole('button', { name: 'Retour à la liste' }));
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
});

test('ma position : un point (marqueur « Ma position ») ; pas de position → pas de point', async () => {
  mockBackend();
  await renderScreen();
  expect(await screen.findByTestId('my-position')).toHaveTextContent(/Moi/);
});

test('position refusée → pas de point « Ma position »', async () => {
  allowLocation(false);
  mockBackend();
  await renderScreen();
  await screen.findByTestId('marker-e1');
  expect(screen.queryByTestId('my-position')).toBeNull();
});

test('un événement passé avec des coordonnées n’a pas de marqueur', async () => {
  mockBackend([...events, { ...events[0], _id: 'past', date: '2000-01-01T10:00:00Z' }]);
  await renderScreen();
  expect(await screen.findByTestId('marker-e1')).toBeOnTheScreen();
  expect(screen.queryByTestId('marker-past')).toBeNull();
});

test('position déjà connue → carte centrée tout de suite, sans relevé GPS', async () => {
  mockBackend();
  await renderScreen();
  expect(await screen.findByTestId('my-position')).toBeOnTheScreen();
  expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
});

test('tout premier accord (aucune position connue) → la carte s’ouvre sans attendre le GPS, puis se centre sur l’utilisateur', async () => {
  const MapView = require('react-native-maps').default;
  MapView.animateToRegion.mockClear();
  jest.mocked(Location.getLastKnownPositionAsync).mockResolvedValue(null);
  // Premier relevé GPS : il n'arrive que quand le test le décide
  let gpsFix: (value: unknown) => void = () => {};
  jest
    .mocked(Location.getCurrentPositionAsync)
    .mockReturnValue(new Promise((resolve) => (gpsFix = resolve)) as never);
  mockBackend();
  await renderScreen();

  // La carte est là (plus de spinner), sans point « Moi » pour l'instant
  expect(await screen.findByTestId('explore-map')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Recherche de ta position')).toBeNull();
  expect(screen.queryByTestId('my-position')).toBeNull();

  // La position arrive : point « Moi » et carte recentrée sur l'utilisateur
  gpsFix({ coords: ME });
  expect(await screen.findByTestId('my-position')).toBeOnTheScreen();
  expect(MapView.animateToRegion).toHaveBeenCalledWith({
    ...ME,
    latitudeDelta: 0.08,
    longitudeDelta: 0.08,
  });
});
