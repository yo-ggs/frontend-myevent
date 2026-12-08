import { render, screen, fireEvent } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import CreateEventScreen from '../screens/event/CreateEventScreen';

// ---------- Faux modules ----------

// Fausse navigation : on vérifie seulement la redirection
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));

// Faux géocodage : adresse → coordonnées
const mockGeocode = jest.fn();
jest.mock('expo-location', () => ({
  geocodeAsync: (address: string) => mockGeocode(address),
}));

// Fausse galerie photo
const mockPickImage = jest.fn();
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: () => mockPickImage(),
}));

// Faux sélecteur de date : un bouton qui choisit le 15/01/2030 à 19h30
jest.mock('@react-native-community/datetimepicker', () => {
  const { Pressable, Text } = require('react-native');
  return ({ mode, onChange }: { mode: string; onChange: Function }) => (
    <Pressable
      onPress={() => onChange({ type: 'set' }, new Date(2030, 0, 15, 19, 30))}
    >
      <Text>{`Valider ${mode}`}</Text>
    </Pressable>
  );
});

// Fausses réponses du backend, selon l'URL appelée
const mockBackend = (eventsResponse: { status: number; body: object }) =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    if (String(url).endsWith('/api/upload')) {
      return {
        status: 200,
        json: async () => ({
          result: true,
          media: {
            url: 'https://res.cloudinary.com/x/cover.jpg',
            publicId: 'myevent/events/cover',
            resourceType: 'image',
          },
        }),
      } as Response;
    }
    return {
      status: eventsResponse.status,
      json: async () => eventsResponse.body,
    } as Response;
  });

// ---------- Outils ----------

const renderScreen = async () => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: {
        value: {
          token: 'token-alice',
          email: 'alice@test.fr',
          photos: [],
          profile: null,
        },
      },
    },
  });
  await render(
    <Provider store={store}>
      <CreateEventScreen />
    </Provider>,
  );
};

const typeTitle = (title: string) =>
  fireEvent.changeText(screen.getByPlaceholderText('Nom de l’event…'), title);

const chooseDateAndTime = async () => {
  await fireEvent.press(screen.getByText('Date…'));
  await fireEvent.press(screen.getByText('Valider date'));
  await fireEvent.press(screen.getByText('Heure…'));
  await fireEvent.press(screen.getByText('Valider time'));
};

const chooseType = (label: string) => fireEvent.press(screen.getByText(label));

const submit = () =>
  fireEvent.press(screen.getByRole('button', { name: 'Créer un événement' }));

// Récupère le body JSON envoyé à POST /events
const sentEvent = () => {
  const call = (globalThis.fetch as jest.Mock).mock.calls.find(([url]) =>
    String(url).endsWith('/events'),
  );
  return { options: call[1], body: JSON.parse(call[1].body) };
};

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

// ---------- Affichage ----------

test('coorganisateur : affiché mais désactivé', async () => {
  await renderScreen();
  expect(screen.getByRole('button', { name: /coorganisateur/ })).toBeDisabled();
});

// ---------- Vérification des champs ----------

test('nom vide → erreur, aucun appel au backend', async () => {
  const fetchSpy = mockBackend({ status: 200, body: {} });
  await renderScreen();

  await chooseDateAndTime();
  await submit();

  expect(
    await screen.findByText('Donne un nom à ton event.'),
  ).toBeOnTheScreen();
  expect(fetchSpy).not.toHaveBeenCalled();
});

test('date ou heure manquante → erreur', async () => {
  mockBackend({ status: 200, body: {} });
  await renderScreen();

  await typeTitle('Apéro de fin de formation');
  await submit();

  expect(
    await screen.findByText('Choisis une date et une heure.'),
  ).toBeOnTheScreen();
});

test('date passée → erreur', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(new Date(2031, 0, 1).getTime()); // on fait comme si on était en 2031
  mockBackend({ status: 200, body: {} });
  await renderScreen();

  await typeTitle('Apéro');
  await chooseDateAndTime(); // 15/01/2030 : dans le passé
  await submit();

  expect(
    await screen.findByText('La date doit être dans le futur.'),
  ).toBeOnTheScreen();
});

test('type manquant → erreur', async () => {
  mockBackend({ status: 200, body: {} });
  await renderScreen();

  await typeTitle('Soirée');
  await chooseDateAndTime();
  await submit();

  expect(await screen.findByText('Choisis un type d’event.')).toBeOnTheScreen();
});

test('virtuel sans lien valide → erreur', async () => {
  mockBackend({ status: 200, body: {} });
  await renderScreen();

  await typeTitle('Concert en live');
  await chooseDateAndTime();
  await chooseType('Concert');
  await fireEvent.press(screen.getByText('Virtuel'));
  await fireEvent.changeText(
    screen.getByPlaceholderText('Lien de l’event (https://…)'),
    'pas-un-lien',
  );
  await submit();

  expect(
    await screen.findByText('Ajoute un lien valide (https://…).'),
  ).toBeOnTheScreen();
});

test('en personne, adresse introuvable → erreur', async () => {
  mockGeocode.mockResolvedValue([]); // aucune coordonnée trouvée
  mockBackend({ status: 200, body: {} });
  await renderScreen();

  await typeTitle('Apéro');
  await chooseDateAndTime();
  await chooseType('Apéro');
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse du lieu'),
    'zzzzzz',
  );
  await submit();

  expect(
    await screen.findByText('Adresse introuvable. Vérifie le lieu.'),
  ).toBeOnTheScreen();
});

// ---------- Création ----------

test("création en personne → bon body, token envoyé, redirection vers l'event", async () => {
  mockGeocode.mockResolvedValue([{ latitude: 48.85, longitude: 2.35 }]);
  mockBackend({
    status: 200,
    body: { result: true, event: { _id: 'evt123' } },
  });
  await renderScreen();

  await typeTitle('Apéro de fin de formation');
  await chooseDateAndTime();
  await chooseType('Apéro');
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse du lieu'),
    '1 rue de Rivoli, Paris',
  );
  await submit();

  await screen.findByPlaceholderText('Nom de l’event…'); // laisse les appels se terminer
  const { options, body } = sentEvent();
  expect(options.method).toBe('POST');
  expect(options.headers.Authorization).toBe('Bearer token-alice');
  expect(body).toMatchObject({
    title: 'Apéro de fin de formation',
    type: 'apero',
    format: 'inPerson',
    visibility: 'private', // valeur par défaut de la maquette
    showGuestList: true, // valeur par défaut de la maquette
    location: {
      address: '1 rue de Rivoli, Paris',
      type: 'Point',
      coordinates: [2.35, 48.85],
    },
  });
  expect(new Date(body.date)).toEqual(new Date(2030, 0, 15, 19, 30));
  expect(body.onlineUrl).toBeUndefined();
  expect(mockNavigation.navigate).toHaveBeenCalledWith('MyEvent', {
    eventId: 'evt123',
  });
});

test('création virtuelle → onlineUrl envoyé, pas de location', async () => {
  mockBackend({
    status: 200,
    body: { result: true, event: { _id: 'evt456' } },
  });
  await renderScreen();

  await typeTitle('Concert en live');
  await chooseDateAndTime();
  await chooseType('Concert');
  await fireEvent.press(screen.getByText('Virtuel'));
  await fireEvent.changeText(
    screen.getByPlaceholderText('Lien de l’event (https://…)'),
    'https://meet.example.com/abc',
  );
  await fireEvent.press(screen.getByText('Public'));
  await submit();

  await screen.findByPlaceholderText('Nom de l’event…');
  const { body } = sentEvent();
  expect(body).toMatchObject({
    format: 'virtual',
    onlineUrl: 'https://meet.example.com/abc',
    visibility: 'public',
  });
  expect(body.location).toBeUndefined();
  expect(mockGeocode).not.toHaveBeenCalled();
  expect(mockNavigation.navigate).toHaveBeenCalledWith('MyEvent', {
    eventId: 'evt456',
  });
});

test("avec photo → upload d'abord, puis coverImage dans l'event", async () => {
  mockPickImage.mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///cover.jpg', mimeType: 'image/jpeg' }],
  });
  mockGeocode.mockResolvedValue([{ latitude: 48.85, longitude: 2.35 }]);
  const fetchSpy = mockBackend({
    status: 200,
    body: { result: true, event: { _id: 'evt789' } },
  });
  await renderScreen();

  await fireEvent.press(screen.getByText('Photo de couverture'));
  await typeTitle('Mariage de Léa');
  await chooseDateAndTime();
  await chooseType('Mariage');
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse du lieu'),
    'Château de Versailles',
  );
  await submit();

  await screen.findByPlaceholderText('Nom de l’event…');
  const urls = fetchSpy.mock.calls.map(([url]) => String(url));
  expect(urls[0]).toMatch(/\/api\/upload$/); // la photo part en premier
  expect(urls[1]).toMatch(/\/events$/);
  expect(sentEvent().body.coverImage).toMatchObject({
    url: 'https://res.cloudinary.com/x/cover.jpg',
  });
});

test("le backend refuse → message d'erreur, pas de redirection", async () => {
  mockGeocode.mockResolvedValue([{ latitude: 48.85, longitude: 2.35 }]);
  mockBackend({
    status: 404,
    body: { result: false, error: 'Création impossible.' },
  });
  await renderScreen();

  await typeTitle('Apéro');
  await chooseDateAndTime();
  await chooseType('Apéro');
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse du lieu'),
    '1 rue de Rivoli, Paris',
  );
  await submit();

  expect(await screen.findByText('Création impossible.')).toBeOnTheScreen();
  expect(mockNavigation.navigate).not.toHaveBeenCalled();
});
