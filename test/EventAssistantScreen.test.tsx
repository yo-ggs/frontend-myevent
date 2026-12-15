import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import EventAssistantScreen from '../screens/event/EventAssistantScreen';

// L'explosion de confettis est remplacée par un faux dans jest.setup.js (elle se termine tout de suite).

// ---------- Faux modules ----------

const mockNavigation = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));

// Le brouillon renvoyé par l'assistant (lieu libre : pas sur la carte)
const draft = {
  title: 'Apéro de Noël',
  type: 'apero',
  date: '2030-12-21T19:00:00+01:00',
  format: 'inPerson',
  place: 'Chez moi',
  visibility: 'private',
  showGuestList: true,
};

// Fausses réponses du backend, dans l'ordre des appels
const mockBackend = (...responses: { status: number; body: object }[]) => {
  const spy = jest.spyOn(globalThis, 'fetch');
  responses.forEach(({ status, body }) =>
    spy.mockResolvedValueOnce({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    } as Response),
  );
  return spy;
};

// Les options (méthode, headers, body JSON) du n-ième appel
const sentOptions = (spy: jest.SpyInstance, n: number) => spy.mock.calls[n][1];
const sentBody = (spy: jest.SpyInstance, n: number) => JSON.parse(sentOptions(spy, n).body);

// ---------- Outils ----------

const renderScreen = async () => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: { value: { token: 'token-alice', email: 'alice@test.fr', photos: [], profile: null } },
    },
  });
  await render(
    <Provider store={store}>
      <EventAssistantScreen />
    </Provider>,
  );
};

const say = async (text: string) => {
  await fireEvent.changeText(screen.getByLabelText('Écrire à l’assistant'), text);
  await fireEvent.press(screen.getByRole('button', { name: 'Envoyer' }));
};

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

// ---------- Conversation ----------

test('envoie la conversation (sans le message d’accueil) et affiche la réponse', async () => {
  const spy = mockBackend({
    status: 200,
    body: { result: true, reply: 'Super ! À quelle heure ?', draft: null, onMap: null },
  });
  await renderScreen();

  await say('Un apéro samedi');

  expect(await screen.findByText('Super ! À quelle heure ?')).toBeTruthy();
  expect(spy.mock.calls[0][0]).toBe('http://backend.test/ai/event-assistant');
  expect(sentOptions(spy, 0).headers.Authorization).toBe('Bearer token-alice');
  expect(sentBody(spy, 0)).toEqual({ messages: [{ role: 'user', content: 'Un apéro samedi' }] });
  expect(screen.queryByText(/Récapitulatif/)).toBeNull();
});

test('renvoie toute la conversation au message suivant', async () => {
  const spy = mockBackend(
    { status: 200, body: { result: true, reply: 'À quelle heure ?', draft: null, onMap: null } },
    { status: 200, body: { result: true, reply: 'Noté !', draft: null, onMap: null } },
  );
  await renderScreen();

  await say('Un apéro samedi');
  await screen.findByText('À quelle heure ?');
  await say('19 h');
  await screen.findByText('Noté !');

  expect(sentBody(spy, 1).messages).toEqual([
    { role: 'user', content: 'Un apéro samedi' },
    { role: 'assistant', content: 'À quelle heure ?' },
    { role: 'user', content: '19 h' },
  ]);
});

test('erreur de l’assistant : message affiché, texte remis dans le champ, lien vers le formulaire', async () => {
  mockBackend({
    status: 429,
    body: { result: false, error: 'Trop de demandes à l’assistant. Réessaie dans une minute.' },
  });
  await renderScreen();

  await say('Un apéro samedi');

  expect(await screen.findByText(/Réessaie dans une minute/)).toBeTruthy();
  expect(screen.getByLabelText('Écrire à l’assistant').props.value).toBe('Un apéro samedi');
  await fireEvent.press(screen.getByRole('button', { name: 'Remplir le formulaire' }));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('CreateEvent');
});

test('backend injoignable (pas de réponse du tout) : message clair', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Network request failed'));
  await renderScreen();

  await say('Un apéro samedi');

  expect(await screen.findByText(/Backend injoignable/)).toBeTruthy();
});

test('serveur MCP injoignable : le message du backend est affiché tel quel', async () => {
  mockBackend({
    status: 502,
    body: {
      result: false,
      reason: 'mcp',
      error: 'Serveur MCP injoignable. S’il est en veille (Render), réessaie dans une minute.',
    },
  });
  await renderScreen();

  await say('Un apéro samedi');

  expect(await screen.findByText(/Serveur MCP injoignable/)).toBeTruthy();
});

// ---------- Carte récapitulative ----------

test('affiche le brouillon avec l’avertissement carte, puis crée l’event avec POST /events', async () => {
  const spy = mockBackend(
    { status: 200, body: { result: true, reply: 'Voici le récap.', draft, onMap: false } },
    { status: 201, body: { result: true, event: { _id: 'event-1', title: 'Apéro de Noël' } } },
  );
  await renderScreen();

  await say('On garde chez moi');

  expect(await screen.findByText('Apéro de Noël')).toBeTruthy();
  expect(screen.getByText('Récapitulatif · Apéro')).toBeTruthy();
  expect(screen.getByText('Chez moi')).toBeTruthy();
  expect(screen.getByText(/n’apparaîtra pas sur la carte/)).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Créer l’événement' }));

  await waitFor(() =>
    expect(mockNavigation.navigate).toHaveBeenCalledWith('MyEvent', {
      eventId: 'event-1',
      fromCreation: true,
    }),
  );
  expect(spy.mock.calls[1][0]).toBe('http://backend.test/events');
  expect(sentOptions(spy, 1).method).toBe('POST');
  expect(sentBody(spy, 1)).toEqual(draft);
});

test('pas d’avertissement carte avec une adresse exacte', async () => {
  const withAddress = { ...draft, place: undefined, address: '10 Rue de la Paix 75002 Paris' };
  mockBackend({
    status: 200,
    body: { result: true, reply: 'Voici le récap.', draft: withAddress, onMap: true },
  });
  await renderScreen();

  await say('10 rue de la Paix');

  expect(await screen.findByText('10 Rue de la Paix 75002 Paris')).toBeTruthy();
  expect(screen.queryByText(/n’apparaîtra pas sur la carte/)).toBeNull();
});

test('création refusée : message du backend, pas de navigation', async () => {
  mockBackend(
    { status: 200, body: { result: true, reply: 'Voici le récap.', draft, onMap: false } },
    { status: 400, body: { result: false, error: 'La date doit être dans le futur.' } },
  );
  await renderScreen();

  await say('Ok');
  await screen.findByText('Apéro de Noël');
  await fireEvent.press(screen.getByRole('button', { name: 'Créer l’événement' }));

  expect(await screen.findByText('La date doit être dans le futur.')).toBeTruthy();
  expect(mockNavigation.navigate).not.toHaveBeenCalledWith('MyEvent', expect.anything());
});
