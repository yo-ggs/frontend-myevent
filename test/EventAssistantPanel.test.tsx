import { act, render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import * as Speech from 'expo-speech';
import user from '../reducers/user';
import EventAssistantPanel, {
  PlaceChoice,
  askedField,
} from '../components/event/EventAssistantPanel';

// expo-audio et expo-speech sont remplacés par des faux dans jest.setup.js
const ExpoAudio = require('expo-audio');
const { mockRecorder, mockPlayer, mockVoice } = ExpoAudio;

// ---------- Faux modules ----------

// Le panneau envoie l'enregistrement avec le fetch d'expo/fetch (envoi d'un fichier) : on le remplace.
// La voix de l'IA (POST /ai/speech) a son propre faux, mockVoiceFetch : mockUploadFetch ne voit que
// l'assistant et la photo.
const mockUploadFetch = jest.fn();
const mockVoiceFetch = jest.fn();
jest.mock('expo/fetch', () => ({
  fetch: (url: string, ...args: unknown[]) =>
    url.endsWith('/ai/speech') ? mockVoiceFetch(url, ...args) : mockUploadFetch(url, ...args),
}));

// L'enregistrement est envoyé avec File (expo-file-system) : faux fichier qui garde son uri.
// La photo dessinée par l'IA est écrite dans le cache : new File(Paths.cache, nom), puis write.
const mockWrite = jest.fn();
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: class {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
    }
    create() {}
    write(...args: unknown[]) {
      return mockWrite(...args);
    }
  },
}));

const HEARD = 'Un apéro de Noël le 20 décembre';
const GREETING = 'Hello ! Donne-moi le nom, la date, l’heure et le lieu de ton event !';

// Fausse réponse de POST /ai/speech : la phrase lue, en MP3 (base64)
const voiceAnswer = () => ({
  ok: true,
  status: 200,
  json: async () => ({ result: true, audio: { mimeType: 'audio/mpeg', base64: 'TVAz' } }),
});
// Les phrases demandées à la voix de l'IA (l'accueil, lui, est un fichier de l'app)
const spoken = () =>
  mockVoiceFetch.mock.calls.map(([, options]) => JSON.parse(options.body).text as string);

// Fausse réponse de POST /ai/event-assistant (le backend transcrit, puis l'IA répond)
const mockAssistant = (status: number, body: object) =>
  mockUploadFetch.mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
// Réponse réussie : ce qui a été entendu, la réponse de l'IA, le brouillon, ce qui manque
const mockReply = (
  reply: string | null,
  draft: object | null,
  missing: string[] | null,
  heard = HEARD,
) => mockAssistant(200, { result: true, heard, reply, draft, missing });

const DRAFT = {
  title: 'Apéro de Noël',
  type: 'apero',
  date: '2030-12-20T19:00:00+01:00',
  format: 'inPerson',
  address: '10 Rue de Rivoli 75004 Paris',
};
const QUESTION = 'Où ça se passe ?';
const READY = 'C’est prêt ! Ajoute une photo si tu veux, puis appuie sur Créer un événement.';

// ---------- Outils ----------

const onDraft = jest.fn();
const onClose = jest.fn();
const onDrawing = jest.fn();
const onCover = jest.fn();
const onAsk = jest.fn();

// Le panneau s'ouvre : il écoute tout de suite.
// choose(…) : l'utilisateur touche un lieu dans la liste du formulaire.
const renderPanel = async (form: object = {}) => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: { value: { token: 'token-alice', email: 'alice@test.fr', photos: [], profile: null } },
    },
  });
  const panel = (placeChoice: PlaceChoice | null = null) => (
    <Provider store={store}>
      <EventAssistantPanel
        form={form}
        onDraft={onDraft}
        placeChoice={placeChoice}
        onDrawing={onDrawing}
        onCover={onCover}
        onAsk={onAsk}
        onClose={onClose}
      />
    </Provider>
  );
  const view = await render(panel());
  return { choose: (choice: PlaceChoice) => view.rerender(panel(choice)) };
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

// Ce qui part dans le n-ième envoi à POST /ai/event-assistant (formulaire multipart)
const sent = (n = 0) => {
  const [url, options] = mockUploadFetch.mock.calls[n];
  expect(url).toBe('http://backend.test/ai/event-assistant');
  const body = options.body;
  // FormData de React Native (getParts) ou celui de Node (entries), selon l'environnement de test
  const fields: Record<string, any> = Object.fromEntries(
    typeof body.getParts === 'function'
      ? body.getParts().map((part: any) => [part.fieldName, part.string ?? part])
      : Array.from(body.entries()),
  );
  return {
    headers: options.headers,
    audio: fields.audio,
    messages: JSON.parse(fields.messages),
    form: JSON.parse(fields.form),
  };
};

beforeEach(() => {
  mockVoiceFetch.mockResolvedValue(voiceAnswer());
});

afterEach(async () => {
  await act(() => ExpoAudio.mockRecorderState({ metering: -160, durationMillis: 0 }));
  jest.clearAllMocks();
  mockUploadFetch.mockReset();
  mockVoiceFetch.mockReset();
  (Speech.speak as jest.Mock).mockReset(); // enlève un éventuel « onDone » simulé
  // Chaque phrase de la voix « finit » de nouveau tout de suite
  mockVoice.play.mockReset().mockImplementation(ExpoAudio.mockVoiceFinished);
});

// ---------- Écoute ----------

test('ouverture → l’accueil (nom, date, heure, lieu) est affiché et lu, puis ding et le micro écoute', async () => {
  await renderPanel();

  expect(screen.getByText(GREETING)).toBeOnTheScreen();
  expect(await screen.findByText('Je t’écoute…')).toBeOnTheScreen();
  expect(mockVoice.replace).toHaveBeenCalledTimes(1); // l'accueil, un fichier de l'app…
  expect(mockVoiceFetch).not.toHaveBeenCalled(); // … rien demandé au backend
  expect(mockPlayer.play).toHaveBeenCalled(); // le ding
  expect(mockRecorder.record).toHaveBeenCalled();
  // iPhone : mode lecture pour la voix, mode micro seulement pour l'écoute
  expect(ExpoAudio.setAudioModeAsync).toHaveBeenCalledWith(
    expect.objectContaining({ allowsRecording: false }),
  );
  expect(ExpoAudio.setAudioModeAsync).toHaveBeenLastCalledWith(
    expect.objectContaining({ allowsRecording: true }),
  );
});

test('on parle puis on se tait → un seul envoi (voix + formulaire), champs remplis, question lue', async () => {
  mockReply(QUESTION, DRAFT, ['place']);
  await renderPanel({ format: 'inPerson' });

  await sayThenStop();

  expect(await screen.findByText(QUESTION)).toBeOnTheScreen();
  const request = sent();
  expect(request.headers).toEqual({ Authorization: 'Bearer token-alice' });
  expect(request.audio).toBeDefined(); // l'enregistrement (file:///voix.m4a)
  expect(request.messages).toEqual([]); // premier message : pas de conversation avant
  expect(request.form).toEqual({ format: 'inPerson' });
  expect(onDraft).toHaveBeenCalledWith(DRAFT);
  // La question est lue par la voix de l'IA : le MP3 de POST /ai/speech, écrit dans un fichier
  await waitFor(() => expect(spoken()).toEqual([QUESTION]));
  expect(mockVoiceFetch.mock.calls[0][1].headers.Authorization).toBe('Bearer token-alice');
  expect(mockWrite).toHaveBeenCalledWith('TVAz', { encoding: 'base64' });
  expect(mockVoice.replace).toHaveBeenLastCalledWith(
    expect.stringMatching(/^file:\/\/\/cache\/voice-\d+\.mp3$/),
  );
  expect(Speech.speak).not.toHaveBeenCalled(); // pas la voix du téléphone
  expect(onAsk).toHaveBeenCalledWith('place');
});

test('askedField : le champ dont parle la question de l’IA', () => {
  expect(askedField('Tu veux ajouter une description ?')).toBe('description');
  expect(askedField('Quel jour et à quelle heure ?')).toBe('date');
  expect(askedField('Où ça se passe ?')).toBe('place');
  expect(askedField('Choisis ton adresse dans la liste ?')).toBe('place');
  expect(askedField('Événement public ou privé ?')).toBeNull();
  expect(askedField('Quel type d’event ?')).toBe('type');
  expect(askedField('Quel est le nom de ta soirée ?')).toBe('title');
  expect(askedField('Tu veux une photo de couverture ? Décris-moi l’image.')).toBe('photo');
  expect(
    askedField('C’est prêt ! Appuie sur Créer un événement pour envoyer tes invitations.'),
  ).toBe('create');
  expect(askedField('Je me suis un peu perdu.')).toBeNull();
});

test('silence au début → on attend (on peut réfléchir avant de parler)', async () => {
  await renderPanel();

  await screen.findByText('Je t’écoute…');
  await micLevel(-60, 3000);

  expect(screen.getByText('Je t’écoute…')).toBeOnTheScreen();
  expect(mockRecorder.stop).not.toHaveBeenCalled();
  expect(mockUploadFetch).not.toHaveBeenCalled();
});

test('rien dit pendant 8 s → arrêt sans rien envoyer', async () => {
  await renderPanel();

  await screen.findByText('Je t’écoute…');
  await micLevel(-60, 8500);

  expect(
    await screen.findByText('Je n’ai rien entendu. Appuie sur le micro pour réessayer.'),
  ).toBeOnTheScreen();
  expect(mockRecorder.stop).toHaveBeenCalled();
  expect(mockUploadFetch).not.toHaveBeenCalled();
});

test('micro ouvert : rose avec des halos ; éteint (rien entendu) : sans halo', async () => {
  await renderPanel();

  await screen.findByText('Je t’écoute…');
  expect(screen.getByRole('button', { name: 'Envoyer l’enregistrement' })).toBeSelected();
  expect(screen.getAllByTestId('mic-halo')).toHaveLength(2);

  await micLevel(-60, 9000); // rien dit : le micro s'éteint
  const mic = await screen.findByRole('button', { name: 'Parler' });
  expect(mic).not.toBeSelected();
  expect(screen.queryByTestId('mic-halo')).toBeNull();
});

test('bouton micro pendant l’écoute → envoi tout de suite', async () => {
  mockReply(QUESTION, DRAFT, ['place']);
  await renderPanel();

  await screen.findByText('Je t’écoute…');
  await fireEvent.press(screen.getByRole('button', { name: 'Envoyer l’enregistrement' }));

  expect(await screen.findByText(QUESTION)).toBeOnTheScreen();
  expect(mockUploadFetch).toHaveBeenCalled();
});

test('la question lue → le micro réécoute, et toute la conversation est renvoyée', async () => {
  // La voix « finit » tout de suite (jest.setup.js) : le micro se relance
  mockReply(QUESTION, DRAFT, ['place']);
  await renderPanel();

  await sayThenStop();
  await screen.findByText(QUESTION);
  await waitFor(() => expect(mockRecorder.record).toHaveBeenCalledTimes(2));

  mockReply(READY, DRAFT, [], 'À Paris');
  await micLevel(-20, 1000);
  await micLevel(-60, 3000);

  await waitFor(() => expect(mockUploadFetch).toHaveBeenCalledTimes(2));
  // La conversation d'avant ; « À Paris » est dans l'enregistrement
  expect(sent(1).messages).toEqual([
    { role: 'user', content: HEARD },
    { role: 'assistant', content: QUESTION },
  ]);
});

test('plus rien ne manque → carillon, et le micro ne se relance pas', async () => {
  mockReply(READY, DRAFT, []);
  await renderPanel();

  await sayThenStop();

  expect(await screen.findByText(READY)).toBeOnTheScreen();
  expect(mockPlayer.play).toHaveBeenCalledTimes(3); // ding + fin d'écoute + carillon
  await waitFor(() => expect(spoken()).toEqual([READY])); // la voix après le carillon
  expect(mockRecorder.record).toHaveBeenCalledTimes(1);
});

test('question qui ne finit pas par « ? » (photo) → pas de carillon, le micro réécoute', async () => {
  const PHOTO = 'Tu veux que je génère une photo de couverture ? Décris-moi l’image.';
  mockReply(PHOTO, DRAFT, []); // plus rien ne manque, mais l'IA pose encore une question
  await renderPanel();

  await sayThenStop();

  expect(await screen.findByText(PHOTO)).toBeOnTheScreen();
  await waitFor(() => expect(mockRecorder.record).toHaveBeenCalledTimes(2));
  expect(mockPlayer.play).toHaveBeenCalledTimes(3); // ding, fin d'écoute, ding (pas de carillon)
});

test('fin de l’écoute → petit son (le micro est fermé)', async () => {
  // L'accueil finit ; la question reste en cours de lecture (le micro ne se relance pas encore)
  mockVoice.play.mockImplementationOnce(ExpoAudio.mockVoiceFinished).mockImplementation(() => {});
  mockReply(QUESTION, DRAFT, ['place']);
  await renderPanel();
  await screen.findByText('Je t’écoute…');
  expect(mockPlayer.play).toHaveBeenCalledTimes(1); // le ding

  await micLevel(-20, 1000);
  await micLevel(-60, 3000);

  await waitFor(() => expect(mockPlayer.play).toHaveBeenCalledTimes(2)); // + fin d'écoute
  expect(mockRecorder.stop).toHaveBeenCalled();
});

// ---------- Lieu à choisir dans la liste ----------

const CHOOSE = 'Choisis ton adresse dans la liste ?';
const TO_CHOOSE = { ...DRAFT, address: undefined, place: 'Le Perchoir Paris' };
const CHOOSING = 'Touche ton choix dans la liste, ou appuie sur le micro.';

// Ce qui part dans le n-ième envoi en texte (JSON)
const sentText = (n: number) => {
  const [url, options] = mockUploadFetch.mock.calls[n];
  expect(url).toBe('http://backend.test/ai/event-assistant');
  expect(options.headers['Content-Type']).toBe('application/json');
  return JSON.parse(options.body);
};

test('lieu à choisir → le micro attend le choix ; l’adresse choisie part en texte, l’IA continue', async () => {
  onDraft.mockReturnValueOnce(true); // le formulaire a ouvert la liste des adresses
  mockReply(CHOOSE, TO_CHOOSE, []);
  const { choose } = await renderPanel();

  await sayThenStop();

  expect(await screen.findByText(CHOOSE)).toBeOnTheScreen();
  expect(screen.getByText(CHOOSING)).toBeOnTheScreen();
  expect(onAsk).toHaveBeenCalledWith('place'); // l'écran défile jusqu'à la liste des adresses
  await waitFor(() => expect(spoken()).toEqual([CHOOSE])); // la question est lue…
  expect(mockRecorder.record).toHaveBeenCalledTimes(1); // … mais le micro ne se relance pas
  expect(mockPlayer.play).toHaveBeenCalledTimes(2); // ding + fin d'écoute, pas de carillon

  mockAssistant(200, { result: true, heard: null, reply: READY, draft: DRAFT, missing: [] });
  await choose({ text: '14 Rue Crespin du Gast 75011 Paris', free: false, at: 1 });

  expect(await screen.findByText(READY)).toBeOnTheScreen();
  expect(sentText(1).messages).toEqual([
    { role: 'user', content: HEARD },
    { role: 'assistant', content: CHOOSE },
    { role: 'user', content: 'J’ai choisi l’adresse 14 Rue Crespin du Gast 75011 Paris.' },
  ]);
  expect(sentText(1).form).toEqual({});
  expect(onDraft).toHaveBeenLastCalledWith(DRAFT);
});

test('lieu gardé tel quel (« Utiliser … ») → « Je garde … comme lieu », puis le micro réécoute', async () => {
  onDraft.mockReturnValueOnce(true);
  mockReply(CHOOSE, TO_CHOOSE, []);
  const { choose } = await renderPanel();
  await sayThenStop();
  await screen.findByText(CHOOSING);

  mockAssistant(200, { result: true, heard: null, reply: QUESTION, draft: DRAFT, missing: [] });
  await choose({ text: 'Le Perchoir Paris', free: true, at: 1 });

  expect(await screen.findByText(QUESTION)).toBeOnTheScreen();
  expect(sentText(1).messages.at(-1)).toEqual({
    role: 'user',
    content: 'Je garde « Le Perchoir Paris » comme lieu.',
  });
  await waitFor(() => expect(mockRecorder.record).toHaveBeenCalledTimes(2));
});

test('un choix dans la liste quand l’IA ne l’attend pas → rien n’est envoyé', async () => {
  const { choose } = await renderPanel();
  await screen.findByText('Je t’écoute…');

  await choose({ text: 'Chez moi', free: true, at: 1 });

  expect(mockUploadFetch).not.toHaveBeenCalled();
});

// ---------- Photo de couverture dessinée par l'IA ----------

const DESCRIPTION = 'Des amis qui trinquent sur une terrasse';
const DRAWING = 'Je dessine ta photo…';
const answer = (status: number, body: object) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});
const COVER_READY =
  'Voilà ta photo ! C’est prêt, appuie sur Créer un événement pour envoyer tes invitations.';
const ANOTHER = 'Voilà ta photo ! Tu en veux une autre ?';
const IMAGE = answer(200, { result: true, image: { mimeType: 'image/jpeg', base64: 'QUJD' } });
// 1er envoi : l'IA demande une photo (cover) ; 2e envoi : POST /ai/cover-image
// missing : ce qui manque encore dans le formulaire (rien par défaut)
const mockCover = (coverAnswer: ReturnType<typeof answer>, missing: string[] | null = null) =>
  mockUploadFetch
    .mockResolvedValueOnce(
      answer(200, {
        result: true,
        heard: 'Oui, ' + DESCRIPTION,
        reply: DRAWING,
        draft: null,
        missing,
        cover: DESCRIPTION,
      }),
    )
    .mockResolvedValueOnce(coverAnswer);

test('photo demandée, tout est rempli → dessinée, mise en couverture ; « C’est prêt » avec le carillon, le micro ne réécoute pas', async () => {
  mockCover(IMAGE);
  await renderPanel({ title: 'Apéro à Lyon', type: 'apero', hasPhoto: false });

  await sayThenStop();

  expect(await screen.findByText(COVER_READY)).toBeOnTheScreen();
  // La demande d'image : la description, le titre et le type, en JSON
  const [url, options] = mockUploadFetch.mock.calls[1];
  expect(url).toBe('http://backend.test/ai/cover-image');
  expect(JSON.parse(options.body)).toEqual({
    description: DESCRIPTION,
    title: 'Apéro à Lyon',
    type: 'apero',
  });
  // L'image est écrite dans un fichier, qui devient la couverture du formulaire
  expect(mockWrite).toHaveBeenCalledWith('QUJD', { encoding: 'base64' });
  expect(onCover).toHaveBeenCalledWith(
    expect.stringMatching(/^file:\/\/\/cache\/cover-\d+\.jpeg$/),
  );
  expect(onDrawing.mock.calls).toEqual([[true], [false]]);
  // Pas de « Tu en veux une autre ? » : carillon, la voix, et le micro reste fermé
  expect(mockPlayer.play).toHaveBeenCalledTimes(3); // ding + fin d'écoute + carillon
  await waitFor(() => expect(spoken()).toEqual([DRAWING, COVER_READY]));
  expect(mockRecorder.record).toHaveBeenCalledTimes(1);
});

test('photo dessinée mais il manque encore un champ → « Tu en veux une autre ? » et le micro réécoute', async () => {
  mockCover(IMAGE, ['date']);
  await renderPanel({ title: 'Apéro à Lyon', type: 'apero', hasPhoto: false });

  await sayThenStop();

  expect(await screen.findByText(ANOTHER)).toBeOnTheScreen();
  expect(onCover).toHaveBeenCalled();
  expect(spoken()).toEqual([DRAWING, ANOTHER]);
  await waitFor(() => expect(mockRecorder.record).toHaveBeenCalledTimes(2));

  // Le message suivant renvoie la conversation : « Je dessine… » y est remplacé par la question
  mockReply(QUESTION, null, ['date'], 'Non merci');
  await micLevel(-20, 1000);
  await micLevel(-60, 3000);
  await waitFor(() => expect(mockUploadFetch).toHaveBeenCalledTimes(3));
  expect(sent(2).messages.at(-1)).toEqual({ role: 'assistant', content: ANOTHER });
});

test('photo en panne → message clair, pas de couverture, « Tu veux que je réessaie ? »', async () => {
  // L'accueil finit ; ensuite la voix lit encore (le micro ne s'est pas relancé : l'erreur reste affichée)
  mockVoice.play.mockImplementationOnce(ExpoAudio.mockVoiceFinished).mockImplementation(() => {});
  mockCover(
    answer(502, {
      result: false,
      error: 'L’image n’a pas pu être dessinée. Réessaie, ou choisis une photo.',
    }),
  );
  await renderPanel();

  await sayThenStop();

  expect(
    await screen.findByText('L’image n’a pas pu être dessinée. Réessaie, ou choisis une photo.'),
  ).toBeOnTheScreen();
  expect(
    screen.getByText('La photo n’a pas pu être dessinée. Tu veux que je réessaie ?'),
  ).toBeOnTheScreen();
  expect(onCover).not.toHaveBeenCalled();
  expect(onDrawing.mock.calls).toEqual([[true], [false]]);
});

test('voix coupée → la question s’affiche sans être lue, et le micro réécoute', async () => {
  mockReply(QUESTION, null, null);
  await renderPanel();

  await fireEvent.press(screen.getByRole('button', { name: 'Couper la voix' }));
  await sayThenStop();

  expect(await screen.findByText(QUESTION)).toBeOnTheScreen();
  expect(mockVoiceFetch).not.toHaveBeenCalled();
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

test('le backend n’a rien entendu dans l’enregistrement → message, formulaire inchangé', async () => {
  mockReply(null, null, null, '');
  await renderPanel();

  await sayThenStop();

  expect(
    await screen.findByText('Je n’ai rien entendu. Appuie sur le micro pour réessayer.'),
  ).toBeOnTheScreen();
  expect(onDraft).not.toHaveBeenCalled();
  expect(mockVoiceFetch).not.toHaveBeenCalled();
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

  await fireEvent.press(screen.getByRole('button', { name: 'Fermer l’organisateur IA' }));
  expect(onClose).toHaveBeenCalled();

  screen.unmount();
  expect(mockVoice.pause).toHaveBeenCalled();
  expect(Speech.stop).toHaveBeenCalled();
});

// ---------- Voix de l'IA ----------

test('voix de l’IA en panne → la question est lue par la voix du téléphone, puis le micro réécoute', async () => {
  mockVoiceFetch.mockRejectedValue(new TypeError('Network request failed'));
  (Speech.speak as jest.Mock).mockImplementation((_text, options) => options.onDone?.());
  mockReply(QUESTION, DRAFT, ['place']);
  await renderPanel();

  await sayThenStop();

  await waitFor(() =>
    expect(Speech.speak).toHaveBeenCalledWith(
      QUESTION,
      // iPhone : la voix du téléphone joue même si l'app est en mode micro
      expect.objectContaining({ language: 'fr-FR', useApplicationAudioSession: false }),
    ),
  );
  await waitFor(() => expect(mockRecorder.record).toHaveBeenCalledTimes(2));
});

test('fin de la phrase jamais signalée → le micro se relance quand même (filet de sécurité)', async () => {
  // L'accueil finit normalement ; la question, elle, ne signale jamais sa fin
  mockVoice.play
    .mockImplementationOnce(ExpoAudio.mockVoiceFinished)
    .mockImplementationOnce(() => {});
  mockReply(QUESTION, DRAFT, ['place']);
  await renderPanel();

  await sayThenStop();
  await screen.findByText(QUESTION);

  await waitFor(() => expect(mockRecorder.record).toHaveBeenCalledTimes(2), { timeout: 6000 });
}, 10000);

test('voix coupée pendant une phrase → elle se tait, et le micro réécoute tout de suite', async () => {
  mockVoice.play
    .mockImplementationOnce(ExpoAudio.mockVoiceFinished)
    .mockImplementationOnce(() => {}); // la question est en cours de lecture
  mockReply(QUESTION, DRAFT, ['place']);
  await renderPanel();
  await sayThenStop();
  await waitFor(() => expect(mockVoice.play).toHaveBeenCalledTimes(2));

  await fireEvent.press(screen.getByRole('button', { name: 'Couper la voix' }));

  expect(mockVoice.pause).toHaveBeenCalled();
  await waitFor(() => expect(mockRecorder.record).toHaveBeenCalledTimes(2));
});
