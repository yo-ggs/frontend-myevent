import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import ExploreScreen from '../screens/explore/ExploreScreen';

// Sélecteur de date d'Explorer : mêmes réglages qu'à la création d'un event.
// Le sélecteur est remplacé par un faux qui garde ses props (pour les vérifier).

const mockPicker = jest.fn();
jest.mock('react-native-modal-datetime-picker', () => (props: { isVisible: boolean }) => {
  mockPicker(props);
  return null;
});

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn(), addListener: jest.fn(() => jest.fn()) }),
  useRoute: () => ({ name: 'Explore' }),
  useIsFocused: () => true, // l'écran est affiché : la liste se charge
}));

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: false })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: false })),
  getCurrentPositionAsync: jest.fn(),
}));

afterEach(() => jest.restoreAllMocks());

const renderScreen = async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ result: true, events: [] }),
  } as Response);
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: { value: { token: null, email: '', photos: [], profile: null } },
    },
  });
  await render(
    <Provider store={store}>
      <ExploreScreen />
    </Provider>,
  );
};

test('« Carte » affiche la carte dans le même écran, le chevron revient à la liste', async () => {
  await renderScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Carte' }));
  expect(await screen.findByText('Lieux · Type · Date')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Rechercher un événement')).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Retour à la liste' }));
  expect(await screen.findByLabelText('Rechercher un événement')).toBeOnTheScreen();
});

test('date : calendrier en français, Valider le début / Annuler, rose, pas de date passée', async () => {
  await renderScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Filtrer par date' }));

  await waitFor(() =>
    expect(mockPicker).toHaveBeenLastCalledWith(
      expect.objectContaining({
        isVisible: true,
        mode: 'date',
        locale: 'fr-FR',
        confirmTextIOS: 'Valider le début',
        cancelTextIOS: 'Annuler',
        accentColor: '#FF3D8B',
        themeVariant: 'light',
        isDarkModeEnabled: false,
        minimumDate: expect.any(Date),
      }),
    ),
  );
  // Pas de date passée : la date minimum est aujourd'hui
  const { minimumDate } = mockPicker.mock.lastCall[0];
  expect(minimumDate.toDateString()).toBe(new Date().toDateString());
});

test('plage de dates : début, puis le calendrier de fin s’ouvre (pas avant le début) → pastille « 19/12 → 23/12 »', async () => {
  await renderScreen();
  const picker = () => mockPicker.mock.lastCall[0];
  const from = new Date(2030, 11, 19);
  const to = new Date(2030, 11, 23);

  await fireEvent.press(screen.getByRole('button', { name: 'Filtrer par date' }));
  await act(async () => picker().onConfirm(from));
  await act(async () => {
    picker().onHide(); // la fenêtre du début est fermée
    jest.runOnlyPendingTimers();
  });

  // Calendrier de fin : ouvert, à partir du début
  expect(picker()).toEqual(
    expect.objectContaining({
      isVisible: true,
      confirmTextIOS: 'Valider la fin',
      minimumDate: from,
    }),
  );
  await act(async () => picker().onConfirm(to));

  // (les paramètres envoyés pour une plage sont vérifiés dans ExploreMap.test.tsx)
  expect(await screen.findByText('19/12 → 23/12 ×')).toBeOnTheScreen();
});

test('plage de dates : fin annulée → recherche sur le seul jour de début', async () => {
  await renderScreen();
  const picker = () => mockPicker.mock.lastCall[0];
  const from = new Date(2030, 11, 19);

  await fireEvent.press(screen.getByRole('button', { name: 'Filtrer par date' }));
  await act(async () => picker().onConfirm(from));
  await act(async () => {
    picker().onHide();
    jest.runOnlyPendingTimers();
  });
  await act(async () => picker().onCancel());

  expect(await screen.findByText(from.toLocaleDateString('fr-FR') + ' ×')).toBeOnTheScreen();
});

test('filtre choisi → pastille « Concert × » ajoutée ; un appui la retire', async () => {
  await renderScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Type' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Concert' }));

  const chip = await screen.findByRole('button', { name: 'Concert ×' });
  // le bouton « Type » reste neutre : le filtre choisi est dans la pastille
  expect(screen.getByRole('button', { name: 'Type', selected: false })).toBeOnTheScreen();

  await fireEvent.press(chip);
  expect(screen.queryByRole('button', { name: 'Concert ×' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Type', selected: false })).toBeOnTheScreen();
});

// Ajoute un type par la fenêtre « Type d'événement »
const addType = async (label: string) => {
  await fireEvent.press(screen.getByRole('button', { name: 'Type' }));
  await fireEvent.press(await screen.findByRole('button', { name: label }));
};

test('plusieurs types : chacun a sa pastille ; dans la fenêtre, un type déjà choisi se retire', async () => {
  await renderScreen();

  await addType('Concert');
  await addType('Apéro');
  expect(screen.getByRole('button', { name: 'Concert ×' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Apéro ×' })).toBeOnTheScreen();

  await addType('Concert'); // déjà choisi → retiré
  expect(screen.queryByRole('button', { name: 'Concert ×' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Apéro ×' })).toBeOnTheScreen();
});

test('6 filtres au plus : message, et « Type » n’ouvre plus la fenêtre', async () => {
  await renderScreen();
  const picker = () => mockPicker.mock.lastCall[0];

  for (const label of ['Anniv', 'Mariage', 'Apéro', 'Concert', 'Autre']) await addType(label);
  expect(screen.queryByText(/6 filtres maximum/)).toBeNull();

  // 6e filtre : une date
  await fireEvent.press(screen.getByRole('button', { name: 'Filtrer par date' }));
  await act(async () => picker().onConfirm(new Date(2030, 11, 19)));

  expect(screen.getByText(/6 filtres maximum/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Type' }));
  expect(screen.queryByText('Type d’événement')).toBeNull(); // fenêtre pas ouverte

  // on retire un filtre → le message disparaît
  await fireEvent.press(screen.getByRole('button', { name: 'Anniv ×' }));
  expect(screen.queryByText(/6 filtres maximum/)).toBeNull();
});

test('plusieurs plages de dates : chaque appui sur le calendrier en ajoute une, avec sa pastille', async () => {
  await renderScreen();
  const picker = () => mockPicker.mock.lastCall[0];
  // Ajoute une plage : début, puis fin dans le calendrier qui s'ouvre ensuite
  const addRange = async (from: Date, to: Date) => {
    await fireEvent.press(screen.getByRole('button', { name: 'Filtrer par date' }));
    await act(async () => picker().onConfirm(from));
    await act(async () => {
      picker().onHide();
      jest.runOnlyPendingTimers();
    });
    await act(async () => picker().onConfirm(to));
  };

  await addRange(new Date(2030, 11, 19), new Date(2030, 11, 20));
  await addRange(new Date(2030, 11, 26), new Date(2030, 11, 28));

  expect(screen.getByRole('button', { name: '19/12 → 20/12 ×' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: '26/12 → 28/12 ×' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: '19/12 → 20/12 ×' }));
  expect(screen.queryByRole('button', { name: '19/12 → 20/12 ×' })).toBeNull();
  expect(screen.getByRole('button', { name: '26/12 → 28/12 ×' })).toBeOnTheScreen();
});
