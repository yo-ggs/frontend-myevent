import { render, screen, fireEvent } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import Explosion from '../components/ui/Explosion';
import CreateEventScreen from '../screens/event/CreateEventScreen';

// L'explosion de confettis est remplacée par un faux dans jest.setup.js (elle se termine tout de suite).
// Vrai si elle a été affichée, avec (true) ou sans (false) le fond prune
const explosionShown = (withBackground: boolean) =>
  (Explosion as jest.Mock).mock.calls.some(
    ([props]) => props.visible && !!props.withBackground === withBackground,
  );

// ---------- Faux modules ----------

// Fausse navigation : on vérifie seulement la redirection
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));

// Fausse galerie photo
const mockPickImage = jest.fn();
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: () => mockPickImage(),
}));

// Faux sélecteur de date : quand il est ouvert, un bouton « Valider » choisit le 15/01/2030 à 19h30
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

// Faux service de suggestions d'adresses (IGN) : par défaut, aucune suggestion
const mockAddressSearch = (features: object[] = []) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    json: async () => ({ features }),
  } as Response);

beforeEach(() => {
  mockAddressSearch();
});

// L'écran utilise le fetch d'expo/fetch : on le remplace par un faux
const mockFetch = jest.fn();
jest.mock('expo/fetch', () => ({
  fetch: (...args: unknown[]) => mockFetch(...args),
}));

// La photo est envoyée avec File (expo-file-system) : faux fichier qui garde son uri
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
  },
}));

// Fausse réponse de POST /events
const mockBackend = (response: { status: number; body: object }) =>
  mockFetch.mockResolvedValue({
    ok: response.status >= 200 && response.status < 300,
    status: response.status,
    json: async () => response.body,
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

const submit = () => fireEvent.press(screen.getByRole('button', { name: 'Créer un événement' }));

// Récupère les champs du formulaire envoyé à POST /events
const sentFields = () => {
  const call = mockFetch.mock.calls.find(([url]) => String(url).endsWith('/events'));
  const body = call[1].body;
  const entries =
    typeof body.getParts === 'function'
      ? body.getParts().map((part: any) => [part.fieldName, part.string ?? part]) // FormData de React Native
      : Array.from(body.entries());
  return { options: call[1], fields: Object.fromEntries(entries) };
};

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  mockFetch.mockReset();
});

// ---------- Vérification des champs ----------

test('nom vide → erreur, aucun appel au backend', async () => {
  const fetchSpy = mockBackend({ status: 200, body: {} });
  await renderScreen();

  await chooseDateAndTime();
  await submit();

  expect(await screen.findByText('Donne un nom à ton event.')).toBeOnTheScreen();
  expect(fetchSpy).not.toHaveBeenCalled();
});

// Nombre de champs entourés de rouge (champs obligatoires restés vides)
const redFields = () => {
  const { StyleSheet } = require('react-native');
  const { colors } = require('../styles/theme');
  let count = 0;
  const walk = (node: any): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(walk);
    if (StyleSheet.flatten(node.props?.style)?.borderColor === colors.danger) count++;
    (node.children ?? []).forEach(walk);
  };
  walk(screen.toJSON());
  return count;
};

test('« Créer » avec des champs vides → bordure rouge sur eux, qui part quand on les remplit', async () => {
  await renderScreen();
  expect(redFields()).toBe(0); // rien d'entouré avant le premier essai

  await submit();
  expect(redFields()).toBe(5); // nom, date, heure, type, adresse

  await typeTitle('Apéro de fin de formation');
  await chooseDateAndTime();
  expect(redFields()).toBe(2); // type, adresse
});

test('date ou heure manquante → erreur', async () => {
  mockBackend({ status: 200, body: {} });
  await renderScreen();

  await typeTitle('Apéro de fin de formation');
  await submit();

  expect(await screen.findByText('Choisis une date et une heure.')).toBeOnTheScreen();
});

test('date passée → erreur', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(new Date(2031, 0, 1).getTime()); // on fait comme si on était en 2031
  mockBackend({ status: 200, body: {} });
  await renderScreen();

  await typeTitle('Apéro');
  await chooseDateAndTime(); // 15/01/2030 : dans le passé
  await submit();

  expect(await screen.findByText('La date doit être dans le futur.')).toBeOnTheScreen();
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

  expect(await screen.findByText('Ajoute un lien valide (https://…).')).toBeOnTheScreen();
});

test('adresse introuvable → message du backend affiché', async () => {
  mockBackend({
    status: 400,
    body: {
      result: false,
      error: 'Adresse introuvable. Vérifie la rue et le code postal.',
    },
  });
  await renderScreen();

  await typeTitle('Apéro');
  await chooseDateAndTime();
  await chooseType('Apéro');
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'),
    'zzzzzz',
  );
  await submit();

  expect(
    await screen.findByText('Adresse introuvable. Vérifie la rue et le code postal.'),
  ).toBeOnTheScreen();
  expect(mockNavigation.navigate).not.toHaveBeenCalled();
});

// ---------- Création ----------

test("création en personne → bons champs, token envoyé, redirection vers l'event", async () => {
  mockBackend({
    status: 201,
    body: { result: true, event: { _id: 'evt123', title: 'Apéro de fin de formation' } },
  });
  await renderScreen();

  await typeTitle('Apéro de fin de formation');
  await chooseDateAndTime();
  await chooseType('Apéro');
  // Aucune adresse trouvée : la liste propose quand même « Utiliser « Chez moi » »
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'),
    'Chez moi',
  );
  expect(await screen.findByText('Utiliser « Chez moi »')).toBeOnTheScreen();
  expect(screen.getByText('Aucune adresse trouvée pour ce texte.')).toBeOnTheScreen();
  expect(screen.queryByText('Ou choisis une adresse')).toBeNull();

  // Un appui confirme le texte : la liste se ferme, il part tel quel dans « place » (pas de géocodage)
  await fireEvent.press(screen.getByLabelText('Utiliser « Chez moi » comme lieu'));
  expect(screen.queryByText('Aucune adresse trouvée pour ce texte.')).toBeNull();
  expect(screen.getByText(/sinon « Chez moi » sera affiché tel quel/)).toBeOnTheScreen();
  await submit();

  await screen.findByPlaceholderText('Nom de l’event…'); // laisse l'appel se terminer
  const { options, fields } = sentFields();
  expect(options.method).toBe('POST');
  expect(options.headers.Authorization).toBe('Bearer token-alice');
  expect(fields).toMatchObject({
    title: 'Apéro de fin de formation',
    type: 'apero',
    format: 'inPerson',
    place: 'Chez moi',
    visibility: 'private', // valeur par défaut de la maquette
    showGuestList: 'true', // valeur par défaut de la maquette
  });
  expect(new Date(fields.date)).toEqual(new Date(2030, 0, 15, 19, 30));
  expect(fields.address).toBeUndefined(); // pas d'adresse proposée choisie
  expect(fields.onlineUrl).toBeUndefined();
  expect(mockNavigation.navigate).toHaveBeenCalledWith('MyEvent', {
    eventId: 'evt123',
    fromCreation: true, // 04b sans retour arrière vers le formulaire
  });
  // la page de l'event s'ouvre à la fin de l'explosion plein écran, avec le nom de l'event
  expect(explosionShown(true)).toBe(true);
  expect(Explosion).toHaveBeenCalledWith(
    expect.objectContaining({
      title: 'Apéro de fin de formation',
      message: 'Ton nouvel event est créé !',
    }),
    undefined,
  );
  // le formulaire est vidé après la création
  expect(screen.getByPlaceholderText('Nom de l’event…').props.value).toBe('');
});

test('liste en 2 parties : « Utiliser ce texte » (lieu libre) puis les adresses proposées', async () => {
  mockAddressSearch([RIVOLI]);
  mockBackend({ status: 201, body: { result: true, event: { _id: 'evt9' } } });
  await renderScreen();

  await typeTitle('Anniv de Tati');
  await chooseDateAndTime();
  await chooseType('Apéro');
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'),
    'Chez Tati',
  );

  // Les 2 parties, avec leur message
  expect(await screen.findByText('Utiliser « Chez Tati »')).toBeOnTheScreen();
  expect(screen.getByText('Ou choisis une adresse')).toBeOnTheScreen();
  expect(
    screen.getByText('Oui, prends une adresse ici : ton event apparaîtra sur la carte.'),
  ).toBeOnTheScreen();
  expect(screen.getByText('1 Rue de Rivoli')).toBeOnTheScreen();

  // « Utiliser ce texte » : la liste se ferme, le texte part dans « place »
  await fireEvent.press(screen.getByLabelText('Utiliser « Chez Tati » comme lieu'));
  expect(screen.queryByText('Ou choisis une adresse')).toBeNull();
  await submit();

  await screen.findByPlaceholderText('Nom de l’event…');
  expect(sentFields().fields).toMatchObject({ place: 'Chez Tati' });
  expect(sentFields().fields.address).toBeUndefined();
});

test('service d’adresses en panne → « Lieu libre » est quand même proposé', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('réseau'));
  await renderScreen();

  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'),
    'Chez Tati',
  );

  expect(await screen.findByText('Utiliser « Chez Tati »')).toBeOnTheScreen();
  expect(screen.getByText('Aucune adresse trouvée pour ce texte.')).toBeOnTheScreen();
});

test("création virtuelle → onlineUrl envoyé, pas d'adresse", async () => {
  mockBackend({
    status: 201,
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
  const { fields } = sentFields();
  expect(fields).toMatchObject({
    format: 'virtual',
    onlineUrl: 'https://meet.example.com/abc',
    visibility: 'public',
  });
  expect(fields.address).toBeUndefined();
  expect(mockNavigation.navigate).toHaveBeenCalledWith('MyEvent', {
    eventId: 'evt456',
    fromCreation: true,
  });
});

test('avec photo → le fichier part dans le même formulaire (coverImage)', async () => {
  mockPickImage.mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///cover.jpg', mimeType: 'image/jpeg' }],
  });
  const fetchSpy = mockBackend({
    status: 201,
    body: { result: true, event: { _id: 'evt789' } },
  });
  await renderScreen();

  await fireEvent.press(screen.getByText('Photo de couverture'));
  await typeTitle('Mariage de Léa');
  await chooseDateAndTime();
  await chooseType('Mariage');
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'),
    'Château de Versailles',
  );
  await submit();

  await screen.findByPlaceholderText('Nom de l’event…');
  expect(fetchSpy).toHaveBeenCalledTimes(1); // un seul appel : plus de /api/upload séparé
  expect(sentFields().fields.coverImage).toBeDefined();
});

test("le backend refuse → message d'erreur, pas de redirection", async () => {
  mockBackend({
    status: 500,
    body: { result: false, error: 'Impossible de créer l’événement.' },
  });
  await renderScreen();

  await typeTitle('Apéro');
  await chooseDateAndTime();
  await chooseType('Apéro');
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'),
    '1 rue de Rivoli, Paris',
  );
  await submit();

  expect(await screen.findByText('Impossible de créer l’événement.')).toBeOnTheScreen();
  expect(mockNavigation.navigate).not.toHaveBeenCalled();
  expect(explosionShown(true)).toBe(false);
});

// ---------- Suggestions d'adresses ----------

const RIVOLI = {
  properties: {
    id: 'rivoli-1',
    label: '1 Rue de Rivoli 75001 Paris',
    name: '1 Rue de Rivoli',
    postcode: '75001',
    city: 'Paris',
  },
};

test("en tapant l'adresse → suggestions proposées", async () => {
  const searchSpy = mockAddressSearch([RIVOLI]);
  await renderScreen();

  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'),
    '1 rue de riv',
  );

  expect(await screen.findByText('1 Rue de Rivoli')).toBeOnTheScreen();
  expect(screen.getByText('75001 Paris')).toBeOnTheScreen();
  expect(String(searchSpy.mock.calls[0][0])).toContain('q=1%20rue%20de%20riv');
});

test('choisir une suggestion → remplit le champ et envoie cette adresse', async () => {
  mockAddressSearch([RIVOLI]);
  mockBackend({
    status: 201,
    body: { result: true, event: { _id: 'evt321' } },
  });
  await renderScreen();

  await typeTitle('Apéro');
  await chooseDateAndTime();
  await chooseType('Apéro');
  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'),
    '1 rue de riv',
  );
  await fireEvent.press(await screen.findByText('1 Rue de Rivoli'));

  expect(screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)').props.value).toBe(
    '1 Rue de Rivoli 75001 Paris',
  );
  expect(screen.queryByText('75001 Paris')).toBeNull(); // la liste est fermée

  await submit();
  await screen.findByPlaceholderText('Nom de l’event…');
  expect(sentFields().fields.address).toBe('1 Rue de Rivoli 75001 Paris');
});

test('moins de 3 lettres → aucune recherche', async () => {
  const searchSpy = mockAddressSearch([RIVOLI]);
  await renderScreen();

  await fireEvent.changeText(screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'), 'ru');
  await new Promise((resolve) => setTimeout(resolve, 400)); // plus que le délai de 300 ms

  expect(searchSpy).not.toHaveBeenCalled();
  expect(screen.queryByText('1 Rue de Rivoli')).toBeNull();
});

// ---------- Type « Autre » ----------

test('« Autre » → fenêtre, « Créer le type » → la chip affiche le type et il est envoyé', async () => {
  mockBackend({ status: 201, body: { result: true, event: { _id: 'evt999' } } });
  await renderScreen();

  await typeTitle('Baptême de Noah');
  await chooseDateAndTime();
  await chooseType('Autre');
  await fireEvent.changeText(
    screen.getByPlaceholderText('Précise le type (ex. Baptême)'),
    'Baptême',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Créer le type' }));

  expect(screen.getByText('Baptême')).toBeOnTheScreen(); // la chip affiche le nouveau type
  expect(screen.queryByPlaceholderText('Précise le type (ex. Baptême)')).toBeNull(); // fenêtre fermée

  await fireEvent.changeText(
    screen.getByPlaceholderText('Adresse ou lieu (ex. Chez moi)'),
    '1 rue de Rivoli, Paris',
  );
  await submit();
  await screen.findByPlaceholderText('Nom de l’event…');
  expect(sentFields().fields.type).toBe('Baptême');
});

test('fenêtre vide → « Créer le type » désactivé', async () => {
  await renderScreen();

  await chooseType('Autre');

  expect(screen.getByRole('button', { name: 'Créer le type' })).toBeDisabled();
});

test('« Annuler » → aucun type choisi', async () => {
  mockBackend({ status: 200, body: {} });
  await renderScreen();

  await typeTitle('Soirée');
  await chooseDateAndTime();
  await chooseType('Autre');
  await fireEvent.press(screen.getByRole('button', { name: 'Annuler' }));
  await submit();

  expect(await screen.findByText('Choisis un type d’event.')).toBeOnTheScreen();
});

// ---------- Assistant IA (bouton « IA » en haut à droite) ----------

// Faux backend : l'assistant (POST /ai/event-assistant) renvoie ce brouillon, le service d'adresses ne trouve rien
const mockAssistantDraft = (draft: object) =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const assistant = String(url).endsWith('/ai/event-assistant');
    const body = assistant ? { result: true, reply: 'C’est rempli !', draft, missing: [] } : {};
    return { ok: true, status: 200, json: async () => body } as Response;
  });

const askAssistant = async (text: string) => {
  await fireEvent.press(screen.getByRole('button', { name: 'Remplir avec l’IA' }));
  await fireEvent.changeText(screen.getByPlaceholderText('Ou écris ici…'), text);
  await fireEvent.press(screen.getByRole('button', { name: 'Envoyer le message' }));
  await screen.findByText('C’est rempli !');
};

test('assistant IA → le formulaire actuel est envoyé, le brouillon remplit les champs, « Créer » envoie l’adresse', async () => {
  const spy = mockAssistantDraft({
    title: 'Apéro de Noël',
    type: 'apero',
    date: new Date(2030, 11, 20, 19, 0).toISOString(),
    format: 'inPerson',
    address: '10 Rue de Rivoli 75004 Paris',
    visibility: 'public',
  });
  mockBackend({
    status: 201,
    body: { result: true, event: { _id: 'evt9', title: 'Apéro de Noël' } },
  });
  await renderScreen();

  await typeTitle('Apéro');
  await askAssistant('Un apéro de Noël le 20 décembre à 19h au 10 rue de Rivoli, public');

  // Ce qui était déjà rempli part avec le message
  const call = spy.mock.calls.find(([url]) => String(url).endsWith('/ai/event-assistant'));
  expect(JSON.parse(call?.[1]?.body as string).form).toEqual({
    title: 'Apéro',
    format: 'inPerson',
    visibility: 'private',
  });

  // Les champs sont remplis
  expect(screen.getByPlaceholderText('Nom de l’event…').props.value).toBe('Apéro de Noël');
  expect(screen.getByText('20/12/2030')).toBeOnTheScreen();
  expect(screen.getByText('19:00')).toBeOnTheScreen();
  expect(screen.getByDisplayValue('10 Rue de Rivoli 75004 Paris')).toBeOnTheScreen();

  // L'IA ne crée rien : c'est l'utilisateur qui appuie sur « Créer »
  expect(sentFieldsCalls()).toBe(0);
  await submit();
  await screen.findByPlaceholderText('Nom de l’event…');
  expect(sentFields().fields).toMatchObject({
    title: 'Apéro de Noël',
    type: 'apero',
    format: 'inPerson',
    address: '10 Rue de Rivoli 75004 Paris', // adresse vérifiée par l'IA → sur la carte
    visibility: 'public',
  });
  expect(new Date(sentFields().fields.date)).toEqual(new Date(2030, 11, 20, 19, 0));
});

test('assistant IA → un type hors liste devient « Autre » avec ce texte, un lieu libre part dans « place »', async () => {
  mockAssistantDraft({ type: 'Baptême', format: 'inPerson', place: 'Chez Tati' });
  mockBackend({ status: 201, body: { result: true, event: { _id: 'evt9', title: 'Baptême' } } });
  await renderScreen();

  await askAssistant('Un baptême chez Tati');

  expect(screen.getByText('Baptême')).toBeOnTheScreen(); // la chip « Autre » affiche le type
  expect(screen.getByText(/sinon « Chez Tati » sera affiché tel quel/)).toBeOnTheScreen();

  await typeTitle('Baptême de Léo');
  await chooseDateAndTime();
  await submit();
  await screen.findByPlaceholderText('Nom de l’event…');
  expect(sentFields().fields).toMatchObject({ type: 'Baptême', place: 'Chez Tati' });
  expect(sentFields().fields.address).toBeUndefined();
});

// Nombre d'appels à POST /events
const sentFieldsCalls = () =>
  mockFetch.mock.calls.filter(([url]) => String(url).endsWith('/events')).length;
