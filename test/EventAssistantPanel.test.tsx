import { act, render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import * as Speech from 'expo-speech';
import user from '../reducers/user';
import EventAssistantPanel from '../components/event/EventAssistantPanel';

// expo-audio et expo-speech sont remplacés par des faux dans jest.setup.js
const ExpoAudio = require('expo-audio');
const { mockRecorder, mockPlayer } = ExpoAudio;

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
const QUESTION = 'Public ou privé ?';
const READY = 'C’est prêt ! Ajoute une photo si tu veux, puis appuie sur Créer un événement.';

// ---------- Outils ----------

const onDraft = jest.fn();
const onClose = jest.fn();

// Le panneau s'ouvre : il écoute tout de suite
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

// Volume du micro pendant l'enregistrement (en dB) : -20 = on parle, -60 = silence
const micLevel = (metering: number, durationMillis: number) =>
  act(() => ExpoAudio.mockRecorderState({ metering, durationMillis }));

// On parle 1 s, puis on se tait 2 s : l'envoi part tout seul
const sayThenStop = async () => {
  await screen.findByText('Je t’écoute…');
  await micLevel(-20, 1000);
  await micLevel(-60, 3000);
};

// Body envoyé à POST /ai/event-assistant (n-ième appel)
const sentBody = (spy: jest.SpyInstance, n = 0) => {
  const [url, options] = spy.mock.calls[n];
  expect(url).toBe('http://backend.test/ai/event-assistant');
  return JSON.parse((options as RequestInit).body as string);
};

beforeEach(() => {
  mockTranscription('Un apéro de Noël le 20 décembre');
});

afterEach(async () => {
  await act(() => ExpoAudio.mockRecorderState({ metering: -160, durationMillis: 0 }));
  jest.restoreAllMocks();
  jest.clearAllMocks();
  mockUploadFetch.mockReset();
  (Speech.speak as jest.Mock).mockReset(); // enlève un éventuel « onDone » simulé
});

// ---------- Écoute ----------

test('ouverture → « Décris-nous ton event », ding, et le micro écoute tout de suite', async () => {
  await renderPanel();

  expect(screen.getByText('Décris-nous ton event !')).toBeOnTheScreen();
  expect(await screen.findByText('Je t’écoute…')).toBeOnTheScreen();
  expect(mockPlayer.play).toHaveBeenCalled(); // le ding
  expect(mockRecorder.record).toHaveBeenCalled();
});

test('on parle puis on se tait → transcription, envoi avec le formulaire, champs remplis, question lue', async () => {
  const spy = mockAssistant(200, {
    result: true,
    reply: QUESTION,
    draft: DRAFT,
    missing: ['visibility'],
  });
  await renderPanel({ format: 'inPerson' });

  await sayThenStop();

  expect(await screen.findByText(QUESTION)).toBeOnTheScreen();
  const [url, options] = mockUploadFetch.mock.calls[0];
  expect(url).toBe('http://backend.test/ai/transcribe');
  expect(options.headers).toEqual({ Authorization: 'Bearer token-alice' });
  expect(sentBody(spy)).toEqual({
    messages: [{ role: 'user', content: 'Un apéro de Noël le 20 décembre' }],
    form: { format: 'inPerson' },
  });
  expect(onDraft).toHaveBeenCalledWith(DRAFT);
  expect(Speech.speak).toHaveBeenCalledWith(
    QUESTION,
    expect.objectContaining({ language: 'fr-FR' }),
  );
});

test('silence au début → on attend (on peut réfléchir avant de parler)', async () => {
  const spy = mockAssistant(200, {});
  await renderPanel();

  await screen.findByText('Je t’écoute…');
  await micLevel(-60, 3000);

  expect(screen.getByText('Je t’écoute…')).toBeOnTheScreen();
  expect(mockRecorder.stop).not.toHaveBeenCalled();
  expect(spy).not.toHaveBeenCalled();
});

test('rien dit pendant 8 s → arrêt sans rien envoyer', async () => {
  const spy = mockAssistant(200, {});
  await renderPanel();

  await screen.findByText('Je t’écoute…');
  await micLevel(-60, 8500);

  expect(
    await screen.findByText('Je n’ai rien entendu. Appuie sur le micro pour réessayer.'),
  ).toBeOnTheScreen();
  expect(mockRecorder.stop).toHaveBeenCalled();
  expect(mockUploadFetch).not.toHaveBeenCalled();
  expect(spy).not.toHaveBeenCalled();
});

test('bouton micro pendant l’écoute → envoi tout de suite', async () => {
  mockAssistant(200, { result: true, reply: QUESTION, draft: DRAFT, missing: ['visibility'] });
  await renderPanel();

  await screen.findByText('Je t’écoute…');
  await fireEvent.press(screen.getByRole('button', { name: 'Envoyer l’enregistrement' }));

  expect(await screen.findByText(QUESTION)).toBeOnTheScreen();
  expect(mockUploadFetch).toHaveBeenCalled();
});

test('la question lue → le micro réécoute, et toute la conversation est renvoyée', async () => {
  // La voix « finit » tout de suite : le micro se relance
  (Speech.speak as jest.Mock).mockImplementation((_text, options) => options.onDone?.());
  const spy = mockAssistant(200, {
    result: true,
    reply: QUESTION,
    draft: DRAFT,
    missing: ['visibility'],
  });
  await renderPanel();

  await sayThenStop();
  await screen.findByText(QUESTION);
  await waitFor(() => expect(mockRecorder.record).toHaveBeenCalledTimes(2));

  mockTranscription('Privé');
  await micLevel(-20, 1000);
  await micLevel(-60, 3000);

  await waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
  expect(sentBody(spy, 1).messages).toEqual([
    { role: 'user', content: 'Un apéro de Noël le 20 décembre' },
    { role: 'assistant', content: QUESTION },
    { role: 'user', content: 'Privé' },
  ]);
});

test('plus rien ne manque → carillon, et le micro ne se relance pas', async () => {
  (Speech.speak as jest.Mock).mockImplementation((_text, options) => options.onDone?.());
  mockAssistant(200, { result: true, reply: READY, draft: DRAFT, missing: [] });
  await renderPanel();

  await sayThenStop();

  expect(await screen.findByText(READY)).toBeOnTheScreen();
  expect(mockPlayer.play).toHaveBeenCalledTimes(2); // ding + carillon
  await waitFor(() => expect(Speech.speak).toHaveBeenCalled()); // la voix après le carillon
  expect(mockRecorder.record).toHaveBeenCalledTimes(1);
});

test('tout est rempli mais l’IA pose une question (vraie adresse ?) → pas de carillon, le micro réécoute', async () => {
  (Speech.speak as jest.Mock).mockImplementation((_text, options) => options.onDone?.());
  const ASK_ADDRESS = 'Tu veux mettre une vraie adresse pour qu’il apparaisse sur la carte ?';
  mockAssistant(200, {
    result: true,
    reply: ASK_ADDRESS,
    draft: { ...DRAFT, address: undefined, place: 'Chez moi' },
    missing: [],
  });
  await renderPanel();

  await sayThenStop();

  expect(await screen.findByText(ASK_ADDRESS)).toBeOnTheScreen();
  await waitFor(() => expect(mockRecorder.record).toHaveBeenCalledTimes(2));
  expect(mockPlayer.play).toHaveBeenCalledTimes(2); // deux dings, pas de carillon
});

test('voix coupée → la question s’affiche sans être lue, et le micro réécoute', async () => {
  mockAssistant(200, { result: true, reply: QUESTION, draft: null, missing: null });
  await renderPanel();

  await fireEvent.press(screen.getByRole('button', { name: 'Couper la voix' }));
  await sayThenStop();

  expect(await screen.findByText(QUESTION)).toBeOnTheScreen();
  expect(Speech.speak).not.toHaveBeenCalled();
  expect(onDraft).not.toHaveBeenCalled(); // pas de brouillon : le formulaire ne change pas
  await waitFor(() => expect(mockRecorder.record).toHaveBeenCalledTimes(2));
});

// ---------- Erreurs ----------

test('micro refusé → message, pas d’enregistrement', async () => {
  ExpoAudio.requestRecordingPermissionsAsync.mockResolvedValueOnce({ granted: false });
  await renderPanel();

  expect(
    await screen.findByText('Autorise le micro dans les réglages, ou remplis le formulaire.'),
  ).toBeOnTheScreen();
  expect(mockRecorder.record).not.toHaveBeenCalled();
});

test('rien compris à la transcription → message, rien envoyé à l’assistant', async () => {
  mockTranscription('  ');
  const spy = mockAssistant(200, {});
  await renderPanel();

  await sayThenStop();

  expect(
    await screen.findByText('Je n’ai rien entendu. Appuie sur le micro pour réessayer.'),
  ).toBeOnTheScreen();
  expect(spy).not.toHaveBeenCalled();
});

test('le backend répond une erreur → son message est affiché, le micro ne se relance pas', async () => {
  mockAssistant(429, {
    result: false,
    error: 'IA : trop de demandes. Réessaie dans une minute.',
    reason: 'llmLimit',
  });
  await renderPanel();

  await sayThenStop();

  expect(
    await screen.findByText('IA : trop de demandes. Réessaie dans une minute.'),
  ).toBeOnTheScreen();
  expect(onDraft).not.toHaveBeenCalled();
  expect(mockRecorder.record).toHaveBeenCalledTimes(1);
});

test('backend injoignable → message clair', async () => {
  mockUploadFetch.mockRejectedValue(new TypeError('Network request failed'));
  await renderPanel();

  await sayThenStop();

  expect(
    await screen.findByText(
      'Backend injoignable. Vérifie ta connexion, ou réessaie dans une minute (serveur en veille).',
    ),
  ).toBeOnTheScreen();
});

test('fermer → onClose, et la voix se tait', async () => {
  await renderPanel();
  await screen.findByText('Je t’écoute…');

  await fireEvent.press(screen.getByRole('button', { name: 'Fermer l’assistant' }));
  expect(onClose).toHaveBeenCalled();

  screen.unmount();
  expect(Speech.stop).toHaveBeenCalled();
});
