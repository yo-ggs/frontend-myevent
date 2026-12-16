import { useKeyboardVisible } from '../../utils/useKeyboardVisible';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
  useAudioRecorderState,
  type AudioSource,
} from 'expo-audio';
import * as Speech from 'expo-speech';
import { File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';

import { AppText, Icon, IconButton, RotatingBorder, Wave } from '../ui';
import MicButton from './MicButton';
import { UserState } from '../../reducers/user';
import { BACKEND_URL } from '../../utils/api';
import { colors, radius } from '../../styles/theme';

// Les champs du formulaire, tels que l'assistant les lit et les renvoie (même forme que POST /events)
export type EventDraft = {
  title?: string;
  description?: string; // facultative : dictée telle quelle, ou écrite par l'IA
  type?: string; // anniv, mariage, apero, concert, ou un type libre (« Baptême »)
  date?: string; // ISO
  format?: 'inPerson' | 'virtual';
  address?: string; // adresse exacte → l'event est sur la carte
  place?: string; // lieu libre (« Chez moi ») → pas sur la carte
  onlineUrl?: string;
  visibility?: 'public' | 'private';
  showGuestList?: boolean;
  hasPhoto?: boolean; // formulaire seulement : une photo de couverture est déjà là
};

// Le champ du formulaire sur lequel porte la question de l'IA : l'écran défile jusqu'à lui.
// create : « C'est prêt ! Appuie sur Créer un événement pour envoyer tes invitations. » → le bouton.
export type AskedField =
  'photo' | 'title' | 'description' | 'date' | 'place' | 'type' | 'create';

// Le premier mot reconnu détermine le champ à afficher.
const ASKED_WORDS: [RegExp, AskedField][] = [
  [/c[’']est prêt|appuie sur créer/, 'create'],
  [/description/, 'description'],
  [/photo|image/, 'photo'],
  [/adresse|lieu|où|lien/, 'place'],
  [/type/, 'type'],
  [/jour|date|heure|quand/, 'date'],
  [/nom|titre|appelle/, 'title'],
];
export function askedField(question: string): AskedField | null {
  const text = question.toLowerCase();
  return ASKED_WORDS.find(([words]) => words.test(text))?.[1] ?? null;
}

// Un lieu choisi dans la liste du formulaire : une adresse, ou le texte gardé tel quel (free)
export type PlaceChoice = { text: string; free: boolean; at: number };

// Un message de la conversation, envoyé tel quel au backend
type Message = { role: 'user' | 'assistant'; content: string };
type AssistantResponse = {
  heard: string; // ce que le backend a entendu dans l'enregistrement ('' : rien)
  reply: string | null;
  draft: EventDraft | null;
  missing: string[] | null;
  cover?: string; // l'IA a demandé une photo : sa description, à dessiner avec POST /ai/cover-image
};

// Même limite que la route POST /ai/event-assistant : 30 messages. On envoie les 28 derniers
// (des paires utilisateur / IA : ça commence par l'utilisateur), plus le nouveau, dit au micro.
const MAX_HISTORY = 28;

// Détection de la fin de la phrase (volume du micro en dB : 0 = très fort, -160 = silence total).
// À régler à l'essai si le micro coupe trop tôt ou trop tard.
const SPEECH_LEVEL = -33; // au-dessus : on parle (mesuré sur iPhone : voix -13 à -31, pièce calme -37 à -52)
const SILENCE_MS = 1100; // silence après avoir parlé → on envoie
const NOTHING_SAID_MS = 8000; // rien dit du tout → on arrête sans rien envoyer
const MAX_RECORDING_MS = 30000; // au plus 30 s par message
const DING_MS = 400; // le ding (0,36 s) joue avant d'ouvrir le micro (sinon il serait enregistré)
// Filet de sécurité de la voix : si la fin de la phrase n'est jamais signalée, on continue quand même
// après ce délai (une phrase se lit à environ 15 caractères par seconde)
const voiceTimeout = (text: string) => 3000 + text.length * 90;

// Ce que fait l'assistant en ce moment (affiché sous la question)
type Status = 'idle' | 'recording' | 'thinking' | 'choosing' | 'drawing';
const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  recording: 'Je t’écoute…',
  thinking: 'Je réfléchis…',
  choosing: 'Touche ton choix dans la liste, ou appuie sur le micro.',
  drawing: 'Ça prend une dizaine de secondes.',
};

const GREETING = 'Hello ! Donne-moi le nom, la date, l’heure et le lieu de ton event !';
// L'accueil lu par la voix de l'IA, enregistré une fois pour toutes (rien à demander au backend)
const GREETING_VOICE = require('../../assets/sounds/greeting.mp3');
const DRAWING_TEXT = 'Je dessine ta photo…';
const NOTHING_HEARD = 'Je n’ai rien entendu. Appuie sur le micro pour réessayer.';
const LOST_REPLY = 'Je me suis un peu perdu. Peux-tu me redire ce que tu veux ?';
const COVER_DONE = 'Voilà ta photo ! Tu en veux une autre ?';
// Photo faite et plus rien ne manque : on finit tout de suite, sans proposer une autre photo
const COVER_READY =
  'Voilà ta photo ! C’est prêt, appuie sur Créer un événement pour envoyer tes invitations.';
const COVER_FAILED = 'La photo n’a pas pu être dessinée. Tu veux que je réessaie ?';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Réglages audio de l'iPhone : lecture même en mode silencieux, et toujours par le haut-parleur
// (pas l'écouteur). recording : true seulement pendant l'écoute. Sur iPhone, un son joué en mode
// « micro » peut rester muet : on repasse en mode lecture dès que le micro est fermé.
const audioMode = (recording: boolean) =>
  setAudioModeAsync({
    allowsRecording: recording,
    playsInSilentMode: true,
    shouldRouteThroughEarpiece: false,
  });

// Messages de diagnostic dans le terminal d'Expo (seulement en développement)
const debug = (...args: unknown[]) => {
  if (__DEV__ && process.env.NODE_ENV !== 'test') console.log('[assistant]', ...args);
};

// Message d'erreur affiché. Le backend dit d'où vient la panne (OpenRouter, serveur MCP…).
// Si la requête n'arrive même pas au backend, fetch lance une TypeError (« Network request failed »).
export function errorMessage(e: unknown) {
  if (e instanceof TypeError) {
    return 'Backend injoignable. Vérifie ta connexion, ou réessaie dans une minute (serveur en veille).';
  }
  return e instanceof Error ? e.message : 'L’organisateur IA est indisponible pour le moment.';
}

// Un envoi au backend (POST /ai/…) : en multipart pour la voix, en JSON pour du texte
async function postAi(path: string, token: string, body: FormData | string) {
  if (!BACKEND_URL) throw new Error('Adresse du backend manquante (EXPO_PUBLIC_BACKEND_URL).');
  const response = await fetch(`${BACKEND_URL}/ai/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(typeof body === 'string' && { 'Content-Type': 'application/json' }),
    },
    body,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.result) {
    throw new Error(data?.error ?? `L’organisateur IA ne répond pas (HTTP ${response.status}).`);
  }
  return data;
}

// La phrase lue par la voix de l'IA (POST /ai/speech, ~1 s), enregistrée dans un fichier du
// téléphone. Renvoie l'adresse du fichier MP3.
async function fetchVoice(token: string, text: string) {
  const data = await postAi('speech', token, JSON.stringify({ text }));
  const file = new File(Paths.cache, `voice-${Date.now()}.mp3`);
  file.create({ overwrite: true });
  await file.write(data.audio.base64, { encoding: 'base64' });
  return file.uri;
}

const askAssistant = (token: string, body: FormData | string): Promise<AssistantResponse> =>
  postAi('event-assistant', token, body);

// À la voix : l'enregistrement, la conversation d'avant et le formulaire.
// Le backend transcrit, puis l'IA répond.
function askByVoice(uri: string, token: string, messages: Message[], form: EventDraft) {
  const formData = new FormData();
  formData.append('audio', new File(uri));
  formData.append('messages', JSON.stringify(messages));
  formData.append('form', JSON.stringify(form));
  return askAssistant(token, formData);
}

// La photo de couverture dessinée par l'IA (~10 s), enregistrée dans un fichier du téléphone :
// le formulaire l'envoie ensuite comme une photo de la galerie. Renvoie l'adresse du fichier.
async function drawCover(token: string, description: string, form: EventDraft) {
  const { title, type } = form;
  const data = await postAi('cover-image', token, JSON.stringify({ description, title, type }));
  const { mimeType, base64 } = data.image as { mimeType: string; base64: string };
  const file = new File(Paths.cache, `cover-${Date.now()}.${mimeType.split('/')[1] ?? 'jpeg'}`);
  file.create({ overwrite: true });
  await file.write(base64, { encoding: 'base64' });
  return file.uri;
}

// En texte : le choix fait dans la liste des adresses (« J'ai choisi l'adresse … »)
function askByText(text: string, token: string, messages: Message[], form: EventDraft) {
  const conversation = [...messages, { role: 'user', content: text }];
  return askAssistant(token, JSON.stringify({ messages: conversation, form }));
}

// Panneau de l'assistant vocal, posé en bas du formulaire « Nouvel event ».
// Il écoute dès l'ouverture, s'arrête quand on se tait, envoie, remplit les champs (onDraft),
// lit la question suivante à voix haute et réécoute… jusqu'à ce que plus rien ne manque.
// Lieu à choisir : le formulaire ouvre la liste des adresses (onDraft renvoie true), le micro attend,
// et le choix (placeChoice) est envoyé à l'IA en texte.
// L'IA ne crée jamais l'event : c'est toujours le bouton « Créer un événement » du formulaire.
export default function EventAssistantPanel({
  form,
  onDraft,
  placeChoice,
  onDrawing,
  onCover,
  onAsk,
  onClose,
}: {
  form: EventDraft; // ce qui est déjà rempli dans le formulaire
  onDraft: (draft: EventDraft) => boolean | void; // true : lieu à choisir dans la liste
  placeChoice?: PlaceChoice | null; // dernier lieu choisi dans la liste
  onDrawing?: (drawing: boolean) => void; // l'IA dessine la photo de couverture (ou a fini)
  onCover?: (uri: string) => void; // la photo dessinée, dans un fichier du téléphone
  onAsk?: (field: AskedField) => void; // l'IA pose une question sur ce champ : l'écran y défile
  onClose: () => void;
}) {
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const insets = useSafeAreaInsets();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const recorderState = useAudioRecorderState(recorder, 150); // volume et durée, toutes les 150 ms
  const micSound = useAudioPlayer(require('../../assets/sounds/mic-on.wav'));
  const micOffSound = useAudioPlayer(require('../../assets/sounds/mic-off.wav')); // fin de l'écoute
  const doneSound = useAudioPlayer(require('../../assets/sounds/done.wav'));
  const voice = useAudioPlayer(null); // la voix de l'IA : un fichier MP3 par phrase

  const [status, setStatus] = useState<Status>('idle');
  const [question, setQuestion] = useState(GREETING); // dernière réponse de l'IA
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const keyboardVisible = useKeyboardVisible();

  // Valeurs lues par les fonctions qui s'enchaînent (écoute → envoi → voix → écoute…) :
  // un ref donne toujours la valeur actuelle, même dans une fonction créée plus tôt.
  const messages = useRef<Message[]>([]); // la conversation (pas affichée)
  const latest = useRef({ form, onDraft, onDrawing, onCover, onAsk, muted });
  latest.current = { form, onDraft, onDrawing, onCover, onAsk, muted };
  const closed = useRef(false); // panneau fermé : on ne relance plus rien
  const stopping = useRef(false); // arrêt de l'enregistrement en cours
  const heard = useRef({ spoke: false, lastLoudMs: 0 }); // a-t-on parlé, et quand pour la dernière fois
  const waitingChoice = useRef(false); // l'IA attend un choix dans la liste des adresses
  const turn = useRef(0); // numéro de la réponse : une ancienne réponse ne relance plus le micro
  const phrase = useRef(0); // numéro de la phrase lue : une phrase coupée ne lance plus la suite
  const endPhrase = useRef<(() => void) | null>(null); // la suite de la phrase en cours
  const voiceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Ouverture : l'accueil est lu, puis on écoute. Fermeture : micro et voix coupés.
  useEffect(() => {
    audioMode(false)
      .then(() => debug('réglage audio OK'))
      .catch((e) => debug('réglage audio', e))
      .finally(() => sayAudio(GREETING_VOICE, GREETING, listen));
    // Fin d'une phrase de la voix de l'IA : on passe à la suite (réécouter…)
    const subscription = voice.addListener('playbackStatusUpdate', (playback) => {
      if (playback.didJustFinish) endPhrase.current?.();
    });
    return () => {
      closed.current = true;
      subscription.remove();
      stopVoice();
      try {
        if (recorder.isRecording) recorder.stop().catch(() => {});
      } catch {
        // enregistreur déjà libéré
      }
      audioMode(false).catch(() => {});
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Pendant l'enregistrement : on envoie quand on s'est tu
  useEffect(() => {
    if (status !== 'recording') return;
    const { metering, durationMillis } = recorderState;
    if (durationMillis % 1000 < 150) debug('volume micro :', metering, 'dB');
    if (metering === undefined) {
      // Volume inconnu sur ce téléphone : seule la limite de durée arrête l'enregistrement
      if (durationMillis > MAX_RECORDING_MS) stopListening(true);
      return;
    }
    if (metering > SPEECH_LEVEL) heard.current = { spoke: true, lastLoudMs: durationMillis };
    if (heard.current.spoke && durationMillis - heard.current.lastLoudMs > SILENCE_MS) {
      stopListening(true);
    } else if (!heard.current.spoke && durationMillis > NOTHING_SAID_MS) {
      stopListening(false);
    } else if (durationMillis > MAX_RECORDING_MS) {
      stopListening(true);
    }
  }, [recorderState, status]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lieu choisi dans la liste pendant que l'IA l'attend : on lui envoie le choix en texte
  useEffect(() => {
    if (placeChoice && waitingChoice.current) sendChoice(placeChoice);
  }, [placeChoice]); // eslint-disable-line react-hooks/exhaustive-deps

  // Joue un son. Dans Expo Go, le fichier est téléchargé depuis l'ordinateur :
  // on attend qu'il soit chargé (2 s au plus), sinon play() ne fait rien.
  const playSound = async (player: typeof micSound, name: string) => {
    for (let i = 0; i < 20 && !player.isLoaded; i++) await wait(100);
    debug(`son ${name}`, player.isLoaded ? 'chargé' : 'PAS chargé');
    player.volume = 1;
    await player.seekTo(0);
    player.play();
    setTimeout(() => debug(`son ${name} joue ?`, player.playing, `${player.currentTime} s`), 200);
  };

  // Coupe la voix de l'IA : la suite de la phrase coupée (réécouter…) ne sera pas lancée
  const stopVoice = () => {
    phrase.current++;
    endPhrase.current = null;
    clearTimeout(voiceTimer.current);
    Speech.stop();
    try {
      voice.pause();
    } catch {
      // lecteur déjà libéré (panneau fermé)
    }
  };

  // Lit une phrase avec la voix de l'IA (sauf voix coupée), puis then(), une seule fois.
  // source : le fichier à lire, ou la phrase à demander au backend (POST /ai/speech).
  // Si la voix de l'IA est en panne : la voix du téléphone. Si la fin n'est jamais signalée
  // (ça arrive sur certains téléphones), le filet de sécurité lance quand même la suite.
  const sayAudio = async (source: AudioSource | null, text: string, then: () => void) => {
    stopVoice();
    const id = phrase.current;
    const finish = () => {
      if (id !== phrase.current) return;
      endPhrase.current = null;
      clearTimeout(voiceTimer.current);
      then();
    };
    if (closed.current) return;
    if (latest.current.muted) return then();
    endPhrase.current = finish;
    try {
      const file = source ?? (await fetchVoice(token ?? '', text));
      if (id !== phrase.current) return;
      await audioMode(false); // iPhone : un son joué en mode micro peut rester muet
      voice.replace(file);
      voice.volume = 1;
      voice.play();
      debug('voix : lancée');
    } catch (e) {
      debug('voix de l’IA en panne → voix du téléphone', e);
      if (id !== phrase.current) return;
      // useApplicationAudioSession false : sur iPhone, la voix du téléphone joue même en mode micro
      Speech.speak(text, {
        language: 'fr-FR',
        volume: 1,
        useApplicationAudioSession: false,
        onDone: finish,
        onError: finish,
      });
    }
    voiceTimer.current = setTimeout(finish, voiceTimeout(text));
  };
  const say = (text: string, then: () => void) => sayAudio(null, text, then);

  // Ding, puis le micro s'ouvre
  const listen = async () => {
    if (closed.current) return;
    waitingChoice.current = false; // on répond à la voix plutôt que dans la liste
    setError('');
    stopVoice(); // on coupe l'IA quand on parle
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) return setError('Autorise le micro dans les réglages, ou remplis le formulaire.');
    try {
      await playSound(micSound, 'ding');
      await wait(DING_MS);
      if (closed.current) return;
      await audioMode(true);
      await recorder.prepareToRecordAsync();
      recorder.record();
      heard.current = { spoke: false, lastLoudMs: 0 };
      debug('écoute');
      setStatus('recording');
    } catch (e) {
      debug('micro', e);
      setError('Micro indisponible. Remplis le formulaire à la main.');
    }
  };

  // Fin de l'enregistrement : envoi (send) ou abandon (rien n'a été dit)
  const stopListening = async (send: boolean) => {
    if (stopping.current) return;
    stopping.current = true;
    setStatus(send ? 'thinking' : 'idle');
    try {
      await recorder.stop();
      await audioMode(false).catch((e) => debug('réglage audio', e)); // retour en mode lecture
      playSound(micOffSound, 'fin d’écoute').catch((e) => debug('fin d’écoute', e)); // micro fermé
      debug(send ? 'envoi' : 'rien entendu');
      if (!send) return setError(NOTHING_HEARD);
      if (!token) throw new Error('Connecte-toi pour utiliser l’organisateur IA.');
      if (!recorder.uri) throw new Error('Enregistrement introuvable. Réessaie.');

      const before = messages.current.slice(-MAX_HISTORY);
      const data = await askByVoice(recorder.uri, token, before, latest.current.form);
      debug('entendu :', data.heard, '→ réponse :', data.reply);
      if (closed.current) return;
      if (!data.heard || !data.reply) {
        setStatus('idle');
        return setError(NOTHING_HEARD);
      }
      answer(before, data.heard, data);
    } catch (e) {
      setError(errorMessage(e));
      setStatus('idle');
    } finally {
      stopping.current = false;
    }
  };

  // Le choix fait dans la liste, envoyé en texte : l'IA continue (ce qui manque, ou « C'est prêt ! »)
  const sendChoice = async (choice: PlaceChoice) => {
    waitingChoice.current = false;
    turn.current++; // la question « Choisis… » en cours de lecture ne relancera pas le micro
    stopVoice();
    setError('');
    setStatus('thinking');
    const said = choice.free
      ? `Je garde « ${choice.text} » comme lieu.`
      : `J’ai choisi l’adresse ${choice.text}.`;
    try {
      if (!token) throw new Error('Connecte-toi pour utiliser l’organisateur IA.');
      const before = messages.current.slice(-MAX_HISTORY);
      const data = await askByText(said, token, before, latest.current.form);
      if (closed.current) return;
      answer(before, said, data);
    } catch (e) {
      setError(errorMessage(e));
      setStatus('idle');
    }
  };

  // La réponse de l'IA : champs remplis, question affichée et lue, puis on réécoute
  // (said : ce que l'utilisateur a dit, ou le choix fait dans la liste)
  const answer = (before: Message[], said: string, data: AssistantResponse) => {
    const reply = data.reply || LOST_REPLY;
    messages.current = [
      ...before,
      { role: 'user', content: said },
      { role: 'assistant', content: reply },
    ];
    setQuestion(reply);
    const choosing = data.draft ? latest.current.onDraft(data.draft) === true : false;
    showAsked(choosing ? 'place' : reply);
    waitingChoice.current = choosing;
    const current = ++turn.current;
    setStatus(choosing ? 'choosing' : 'idle');

    // Photo demandée : « Je dessine ta photo… » est lu pendant le dessin
    if (data.cover) return makeCover(data.cover, current, !data.missing?.length);

    // Lieu à choisir : après la question, le micro attend le choix dans la liste (ou un appui).
    // L'IA pose une question (un « ? » n'importe où : « Tu veux une photo ? Décris-moi l'image. »)
    // ou il manque encore un champ : on réécoute après la question.
    // Sinon c'est fini (« C'est prêt ! … ») : carillon, et on n'écoute plus.
    const asking = reply.includes('?') || (data.missing?.length ?? 0) > 0;
    const finished = !choosing && !asking;
    if (finished) playSound(doneSound, 'carillon').catch((e) => debug('carillon', e));
    const next = () => {
      if (current === turn.current && !choosing && !finished) listen();
    };
    if (finished)
      setTimeout(() => say(reply, next), 900); // la voix après le carillon
    else say(reply, next);
  };

  // Dessine la photo décrite et la met en couverture. Puis, si tout est rempli (complete) :
  // « C'est prêt » avec le carillon, on n'écoute plus. Sinon « Tu en veux une autre ? » et on réécoute.
  // La réponse de l'IA (« Je dessine… ») est remplacée dans la conversation par ce qui s'est passé.
  const makeCover = async (description: string, current: number, complete: boolean) => {
    setStatus('drawing');
    latest.current.onDrawing?.(true);
    say(DRAWING_TEXT, () => {});
    let next = complete ? COVER_READY : COVER_DONE;
    try {
      if (!token) throw new Error('Connecte-toi pour utiliser l’organisateur IA.');
      const uri = await drawCover(token, description, latest.current.form);
      if (closed.current) return;
      latest.current.onCover?.(uri);
    } catch (e) {
      next = COVER_FAILED;
      setError(errorMessage(e));
    } finally {
      latest.current.onDrawing?.(false);
    }
    if (closed.current || current !== turn.current) return;
    messages.current = [...messages.current.slice(0, -1), { role: 'assistant', content: next }];
    setQuestion(next);
    showAsked('photo');
    setStatus('idle');
    if (next === COVER_READY) {
      playSound(doneSound, 'carillon').catch((e) => debug('carillon', e));
      setTimeout(() => say(next, () => {}), 900); // la voix après le carillon
      return;
    }
    say(next, () => {
      if (current === turn.current) listen();
    });
  };

  // L'écran défile jusqu'au champ de la question (un champ, ou la question elle-même)
  const showAsked = (fieldOrQuestion: AskedField | string) => {
    const field = ASKED_WORDS.some(([, f]) => f === fieldOrQuestion)
      ? (fieldOrQuestion as AskedField)
      : askedField(fieldOrQuestion);
    if (field) latest.current.onAsk?.(field);
  };

  // Voix coupée pendant une phrase : elle se tait, et la suite (réécouter…) part tout de suite
  const toggleMute = () => {
    if (!muted) {
      endPhrase.current?.(); // la suite d'abord (stopVoice l'annulerait)
      stopVoice();
    }
    setMuted(!muted);
  };

  const busy = status === 'thinking' || status === 'drawing';
  const recording = status === 'recording';

  return (
    <View
      style={[
        styles.frame,
        // En bas de l'écran (pas de barre d'onglets sur la création), au-dessus du clavier s'il est ouvert
        { marginBottom: keyboardVisible ? 8 : Math.max(insets.bottom, 12) },
      ]}
    >
      {/* Bordure dont les couleurs tournent en boucle : l'organisateur IA est actif */}
      <RotatingBorder rounded={radius.xl} innerStyle={[styles.panel, busy && styles.panelBusy]}>
        {/* L'IA réfléchit : fond rose, une vague passe en boucle */}
        {busy && <Wave loop rounded={radius.xl} color="rgba(255,255,255,0.75)" />}

        <View style={styles.top}>
          <Icon name="sparkle" size={18} color={colors.rose} />
          <AppText variant="label" style={{ flex: 1 }}>
            Organisateur IA
          </AppText>
          <IconButton
            icon={muted ? 'soundOff' : 'soundOn'}
            label={muted ? 'Réactiver la voix' : 'Couper la voix'}
            size={36}
            iconSize={18}
            onPress={toggleMute}
          />
          <IconButton
            icon="x"
            label="Fermer l’organisateur IA"
            size={36}
            iconSize={18}
            onPress={onClose}
          />
        </View>

        <View style={styles.middle}>
          <View style={{ flex: 1, gap: 4 }}>
            <AppText style={styles.question}>{question}</AppText>
            {status !== 'idle' && (
              <View style={styles.statusRow}>
                {busy && <ActivityIndicator size="small" color={colors.rose} />}
                <AppText variant="small" style={styles.statusText}>
                  {STATUS_TEXT[status]}
                </AppText>
              </View>
            )}
            {error !== '' && (
              <AppText variant="small" style={styles.error}>
                {error}
              </AppText>
            )}
          </View>
          {/* Micro : un appui lance l'écoute, ou envoie tout de suite si on écoute déjà */}
          <MicButton
            on={recording}
            disabled={busy}
            onPress={() => (recording ? stopListening(true) : listen())}
          />
        </View>
      </RotatingBorder>
    </View>
  );
}

const styles = StyleSheet.create({
  // Le cadre : place et ombre (la bordure qui tourne est dans RotatingBorder)
  frame: {
    marginHorizontal: 12,
    marginTop: 8,
    borderRadius: radius.xl,
    backgroundColor: colors.page,
    shadowColor: colors.text,
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  panel: {
    padding: 12,
    gap: 10,
    backgroundColor: colors.page,
  },
  panelBusy: { backgroundColor: colors.roseLight },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  middle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  question: { color: colors.text, fontSize: 17, lineHeight: 22 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusText: { color: colors.textSecondary },
  error: { color: colors.danger },
});
