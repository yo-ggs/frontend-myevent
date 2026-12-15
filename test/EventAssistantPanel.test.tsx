import { render, screen, fireEvent } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import * as Speech from 'expo-speech';
import * as ExpoAudio from 'expo-audio';
import user from '../reducers/user';
import EventAssistantPanel from '../components/event/EventAssistantPanel';

// expo-audio et expo-speech sont remplacés par des faux dans jest.setup.js
const mockRecorder = (ExpoAudio as unknown as { mockRecorder: { record: jest.Mock } }).mockRecorder;

// ---------- Faux modules ----------

// La transcription utilise le fetch d'expo/fetch (envoi d'un fichier) : on le remplace par un faux
const mockUploadFetch = jest.fn();
jest.mock('expo/fetch', () => ({
  fetch: (...args: unknown[]) => mockUploadFetch(...args),
}));

// L'enregistrement est envoyé avec File (expo-file-system) : faux fichier qui garde son uri
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
  },
}));

// Fausse réponse du backend (fetch global, utilisé par apiRequest pour POST /ai/event-assistant)
const mockAssistant = (status: number, body: object) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response);

// Fausse réponse de POST /ai/transcribe
const mockTranscription = (text: string) =>
  mockUploadFetch.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ result: true, text }),
  });

const DRAFT = {
  title: 'Apéro de Noël',
  type: 'apero',
  date: '2030-12-20T19:00:00+01:00',
  format: 'inPerson',
  address: '10 Rue de Rivoli 75004 Paris',
};
const REPLY = 'C’est noté ! Public ou privé ?';

// ---------- Outils ----------

const onDraft = jest.fn();
const onClose = jest.fn();

const renderPanel = async (form = {}) => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: { value: { token: 'token-alice', email: 'alice@test.fr', photos: [], profile: null } },
    },
  });
  await render(
    <Provider store={store}>
      <EventAssistantPanel form={form} onDraft={onDraft} onClose={onClose} />
    </Provider>,
  );
};

const writeAndSend = async (text: string) => {
  await fireEvent.changeText(screen.getByPlaceholderText('Ou écris ici…'), text);
  await fireEvent.press(screen.getByRole('button', { name: 'Envoyer le message' }));
};

// Body envoyé à POST /ai/event-assistant
const sentBody = (spy: jest.SpyInstance) => {
  const [url, options] = spy.mock.calls[0];
  expect(url).toBe('http://backend.test/ai/event-assistant');
  return JSON.parse((options as RequestInit).body as string);
};

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  mockUploadFetch.mockReset();
});

// ---------- Message écrit ----------

test('message écrit → envoyé avec le formulaire, réponse affichée et lue, champs remplis', async () => {
  const spy = mockAssistant(200, { result: true, reply: REPLY, draft: DRAFT, missing: [] });
  await renderPanel({ format: 'inPerson', visibility: 'private' });

  await writeAndSend('Un apéro de Noël le 20 décembre à 19h, 10 rue de Rivoli');

  expect(await screen.findByText(REPLY)).toBeOnTheScreen();
  expect(sentBody(spy)).toEqual({
    messages: [
      { role: 'user', content: 'Un apéro de Noël le 20 décembre à 19h, 10 rue de Rivoli' },
    ],
    form: { format: 'inPerson', visibility: 'private' },
  });
  expect(spy.mock.calls[0][1]?.headers).toMatchObject({ Authorization: 'Bearer token-alice' });
  expect(onDraft).toHaveBeenCalledWith(DRAFT);
  expect(Speech.speak).toHaveBeenCalledWith(REPLY, { language: 'fr-FR' });
});

test('deuxième message → toute la conversation est renvoyée', async () => {
  const spy = mockAssistant(200, { result: true, reply: REPLY, draft: DRAFT, missing: [] });
  await renderPanel();

  await writeAndSend('Un apéro de Noël');
  await screen.findByText(REPLY);
  await writeAndSend('Privé');

  const body = JSON.parse(spy.mock.calls[1][1]?.body as string);
  expect(body.messages).toEqual([
    { role: 'user', content: 'Un apéro de Noël' },
    { role: 'assistant', content: REPLY },
    { role: 'user', content: 'Privé' },
  ]);
});

test('voix coupée → la réponse s’affiche mais n’est pas lue', async () => {
  mockAssistant(200, { result: true, reply: REPLY, draft: null, missing: null });
  await renderPanel();

  await fireEvent.press(screen.getByRole('button', { name: 'Couper la voix' }));
  await writeAndSend('Bonjour');

  expect(await screen.findByText(REPLY)).toBeOnTheScreen();
  expect(Speech.speak).not.toHaveBeenCalled();
  expect(onDraft).not.toHaveBeenCalled(); // pas de brouillon : le formulaire ne change pas
});

// ---------- Message dit au micro ----------

test('micro → enregistrement, puis transcription et envoi à l’assistant', async () => {
  mockTranscription('Un apéro de Noël le 20 décembre');
  const spy = mockAssistant(200, { result: true, reply: REPLY, draft: DRAFT, missing: [] });
  await renderPanel();

  await fireEvent.press(screen.getByRole('button', { name: 'Parler' }));
  expect(mockRecorder.record).toHaveBeenCalled();
  expect(Speech.stop).toHaveBeenCalled(); // l'IA se tait quand on parle
  expect(screen.getByText('Je t’écoute… appuie encore pour envoyer.')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Envoyer l’enregistrement' }));

  expect(await screen.findByText(REPLY)).toBeOnTheScreen();
  const [url, options] = mockUploadFetch.mock.calls[0];
  expect(url).toBe('http://backend.test/ai/transcribe');
  expect(options.headers).toEqual({ Authorization: 'Bearer token-alice' });
  expect(sentBody(spy).messages).toEqual([
    { role: 'user', content: 'Un apéro de Noël le 20 décembre' },
  ]);
  expect(screen.getByText('Toi : Un apéro de Noël le 20 décembre')).toBeOnTheScreen();
  expect(onDraft).toHaveBeenCalledWith(DRAFT);
});

test('rien entendu → message, rien envoyé à l’assistant', async () => {
  mockTranscription('  ');
  const spy = mockAssistant(200, {});
  await renderPanel();

  await fireEvent.press(screen.getByRole('button', { name: 'Parler' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Envoyer l’enregistrement' }));

  expect(
    await screen.findByText('Je n’ai rien entendu. Réessaie en parlant plus près du micro.'),
  ).toBeOnTheScreen();
  expect(spy).not.toHaveBeenCalled();
});

test('micro refusé → message, pas d’enregistrement', async () => {
  (ExpoAudio.requestRecordingPermissionsAsync as jest.Mock).mockResolvedValueOnce({
    granted: false,
  });
  await renderPanel();

  await fireEvent.press(screen.getByRole('button', { name: 'Parler' }));

  expect(
    await screen.findByText('Autorise le micro dans les réglages, ou écris ton message.'),
  ).toBeOnTheScreen();
  expect(mockRecorder.record).not.toHaveBeenCalled();
});

// ---------- Erreurs ----------

test('le backend répond une erreur → son message est affiché, le texte est remis dans le champ', async () => {
  mockAssistant(429, {
    result: false,
    error: 'IA : trop de demandes. Réessaie dans une minute.',
    reason: 'llmLimit',
  });
  await renderPanel();

  await writeAndSend('Un apéro');

  expect(
    await screen.findByText('IA : trop de demandes. Réessaie dans une minute.'),
  ).toBeOnTheScreen();
  expect(screen.getByDisplayValue('Un apéro')).toBeOnTheScreen();
  expect(onDraft).not.toHaveBeenCalled();
});

test('backend injoignable → message clair', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
  await renderPanel();

  await writeAndSend('Un apéro');

  expect(
    await screen.findByText(
      'Backend injoignable. Vérifie ta connexion, ou réessaie dans une minute (serveur en veille).',
    ),
  ).toBeOnTheScreen();
});

test('fermer → onClose', async () => {
  await renderPanel();
  await fireEvent.press(screen.getByRole('button', { name: 'Fermer l’assistant' }));
  expect(onClose).toHaveBeenCalled();
});
