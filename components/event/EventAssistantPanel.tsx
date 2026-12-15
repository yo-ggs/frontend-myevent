import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Speech from 'expo-speech';
import { File } from 'expo-file-system';
import { fetch } from 'expo/fetch';

import { AppText, Icon, IconButton, Wave } from '../ui';
import { UserState } from '../../reducers/user';
import { apiRequest, BACKEND_URL } from '../../utils/api';
import { colors, radius } from '../../styles/theme';

// Les champs du formulaire, tels que l'assistant les lit et les renvoie (même forme que POST /events)
export type EventDraft = {
  title?: string;
  type?: string; // anniv, mariage, apero, concert, ou un type libre (« Baptême »)
  date?: string; // ISO
  format?: 'inPerson' | 'virtual';
  address?: string; // adresse exacte → l'event est sur la carte
  place?: string; // lieu libre (« Chez moi ») → pas sur la carte
  onlineUrl?: string;
  visibility?: 'public' | 'private';
  showGuestList?: boolean;
};

// Un message de la conversation, envoyé tel quel au backend
type Message = { role: 'user' | 'assistant'; content: string };
type AssistantResponse = { reply: string; draft: EventDraft | null; missing: string[] | null };

// Mêmes limites que la route POST /ai/event-assistant
const MAX_MESSAGES = 30;
const MAX_LENGTH = 2000;

// Détection de la fin de la phrase (volume du micro en dB : 0 = très fort, -160 = silence total).
// À régler à l'essai si le micro coupe trop tôt ou trop tard.
const SPEECH_LEVEL = -33; // au-dessus : on parle (mesuré sur iPhone : voix -13 à -31, pièce calme -37 à -52)
const SILENCE_MS = 1500; // silence après avoir parlé → on envoie
const NOTHING_SAID_MS = 8000; // rien dit du tout → on arrête sans rien envoyer
const MAX_RECORDING_MS = 30000; // au plus 30 s par message
const DING_MS = 350; // le ding joue avant d'ouvrir le micro (sinon il serait enregistré)

// Ce que fait l'assistant en ce moment (affiché sous la question)
type Status = 'idle' | 'recording' | 'transcribing' | 'thinking';
const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  recording: 'Je t’écoute…',
  transcribing: 'Je réfléchis…',
  thinking: 'Je réfléchis…',
};

const GREETING = 'Décris-nous ton event !';
const NOTHING_HEARD = 'Je n’ai rien entendu. Appuie sur le micro pour réessayer.';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Réglages audio de l'iPhone : lecture même en mode silencieux, et toujours par le haut-parleur
// (pas l'écouteur). Panneau ouvert : micro autorisé tout le temps, sans basculer entre lecture
// et enregistrement (un basculement pendant un son peut le couper sur iPhone).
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
  return e instanceof Error ? e.message : 'L’assistant est indisponible pour le moment.';
}

// Envoie l'enregistrement au backend (POST /ai/transcribe) et renvoie le texte entendu
async function transcribe(uri: string, token: string) {
  if (!BACKEND_URL) throw new Error('Adresse du backend manquante (EXPO_PUBLIC_BACKEND_URL).');
  const formData = new FormData();
  formData.append('audio', new File(uri));
  const response = await fetch(`${BACKEND_URL}/ai/transcribe`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.result) {
    throw new Error(data?.error ?? `Transcription impossible (HTTP ${response.status}).`);
  }
  return (data.text as string).trim();
}

// Panneau de l'assistant vocal, posé en bas du formulaire « Nouvel event ».
// Il écoute dès l'ouverture, s'arrête quand on se tait, envoie, remplit les champs (onDraft),
// lit la question suivante à voix haute et réécoute… jusqu'à ce que plus rien ne manque.
// L'IA ne crée jamais l'event : c'est toujours le bouton « Créer un événement » du formulaire.
export default function EventAssistantPanel({
  form,
  onDraft,
  onClose,
}: {
  form: EventDraft; // ce qui est déjà rempli dans le formulaire
  onDraft: (draft: EventDraft) => void;
  onClose: () => void;
}) {
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const insets = useSafeAreaInsets();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const recorderState = useAudioRecorderState(recorder, 150); // volume et durée, toutes les 150 ms
  const micSound = useAudioPlayer(require('../../assets/sounds/mic-on.wav'));
  const doneSound = useAudioPlayer(require('../../assets/sounds/done.wav'));

  const [status, setStatus] = useState<Status>('idle');
  const [question, setQuestion] = useState(GREETING); // dernière réponse de l'IA
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());

  // Valeurs lues par les fonctions qui s'enchaînent (écoute → envoi → voix → écoute…) :
  // un ref donne toujours la valeur actuelle, même dans une fonction créée plus tôt.
  const messages = useRef<Message[]>([]); // la conversation (pas affichée)
  const latest = useRef({ form, onDraft, muted });
  latest.current = { form, onDraft, muted };
  const closed = useRef(false); // panneau fermé : on ne relance plus rien
  const stopping = useRef(false); // arrêt de l'enregistrement en cours
  const heard = useRef({ spoke: false, lastLoudMs: 0 }); // a-t-on parlé, et quand pour la dernière fois

  // Ouverture : on écoute tout de suite. Fermeture : micro et voix coupés.
  useEffect(() => {
    audioMode(true)
      .then(() => debug('réglage audio OK'))
      .catch((e) => debug('réglage audio', e))
      .finally(listen);
    return () => {
      closed.current = true;
      Speech.stop();
      try {
        if (recorder.isRecording) recorder.stop().catch(() => {});
      } catch {
        // enregistreur déjà libéré
      }
      audioMode(false).catch(() => {});
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Clavier ouvert : le panneau se colle au clavier (la barre d'onglets est cachée)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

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

  // Ding, puis le micro s'ouvre
  const listen = async () => {
    if (closed.current) return;
    setError('');
    Speech.stop(); // on coupe l'IA quand on parle
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) return setError('Autorise le micro dans les réglages, ou remplis le formulaire.');
    try {
      await playSound(micSound, 'ding');
      await wait(DING_MS);
      if (closed.current) return;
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
    setStatus(send ? 'transcribing' : 'idle');
    try {
      await recorder.stop();
      debug(send ? 'envoi' : 'rien entendu');
      if (!send) return setError(NOTHING_HEARD);
      if (!token) throw new Error('Connecte-toi pour utiliser l’assistant.');
      if (!recorder.uri) throw new Error('Enregistrement introuvable. Réessaie.');
      const text = await transcribe(recorder.uri, token);
      debug('entendu :', text);
      if (!text) {
        setStatus('idle');
        return setError(NOTHING_HEARD);
      }
      await ask(text);
    } catch (e) {
      setError(errorMessage(e));
      setStatus('idle');
    } finally {
      stopping.current = false;
    }
  };

  // Envoie ce qui a été dit, avec toute la conversation et le formulaire actuel
  const ask = async (content: string) => {
    // La conversation alterne utilisateur / IA : 29 derniers messages = elle commence par l'utilisateur
    const sent = [
      ...messages.current,
      { role: 'user' as const, content: content.slice(0, MAX_LENGTH) },
    ].slice(-(MAX_MESSAGES - 1));
    setStatus('thinking');
    try {
      const data = await apiRequest<AssistantResponse>('/ai/event-assistant', {
        token,
        method: 'POST',
        body: { messages: sent, form: latest.current.form },
      });
      debug('réponse :', data.reply);
      if (closed.current) return;
      messages.current = [...sent, { role: 'assistant', content: data.reply }];
      setQuestion(data.reply);
      if (data.draft) latest.current.onDraft(data.draft);
      setStatus('idle');

      // L'IA pose une question (« … ? ») ou il manque encore un champ : on réécoute après la question.
      // Sinon c'est fini (« C'est prêt ! … ») : carillon, et on n'écoute plus.
      const asking = data.reply.trim().endsWith('?') || (data.missing?.length ?? 0) > 0;
      const finished = !asking;
      if (finished) playSound(doneSound, 'carillon').catch((e) => debug('carillon', e));
      const next = () => {
        if (!finished) listen();
      };
      if (latest.current.muted) return next();
      const speak = () => {
        if (closed.current) return;
        debug('voix : lancée');
        Speech.speak(data.reply, {
          language: 'fr-FR',
          volume: 1,
          onStart: () => debug('voix : début'),
          onError: (e) => debug('voix : erreur', e),
          onDone: next,
        });
      };
      if (finished)
        setTimeout(speak, 900); // la voix après le carillon
      else speak();
    } catch (e) {
      setError(errorMessage(e));
      setStatus('idle');
    }
  };

  const toggleMute = () => {
    if (!muted) Speech.stop();
    setMuted(!muted);
  };

  const busy = status === 'transcribing' || status === 'thinking';
  const recording = status === 'recording';

  return (
    <View
      style={[
        styles.panel,
        busy && styles.panelBusy,
        // Au-dessus de la barre d'onglets (64 px, posée à max(inset, 12) du bas)
        { marginBottom: keyboardVisible ? 8 : Math.max(insets.bottom, 12) + 64 + 10 },
      ]}
    >
      {/* L'IA réfléchit : fond rose, une vague passe en boucle */}
      {busy && <Wave loop rounded={radius.xl} color="rgba(255,255,255,0.75)" />}

      <View style={styles.top}>
        <Icon name="sparkle" size={18} color={colors.rose} />
        <AppText variant="label" style={{ flex: 1 }}>
          Assistant IA
        </AppText>
        <IconButton
          icon={muted ? 'soundOff' : 'soundOn'}
          label={muted ? 'Réactiver la voix' : 'Couper la voix'}
          size={36}
          iconSize={18}
          onPress={toggleMute}
        />
        <IconButton icon="x" label="Fermer l’assistant" size={36} iconSize={18} onPress={onClose} />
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
        <Pressable
          onPress={() => (recording ? stopListening(true) : listen())}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={recording ? 'Envoyer l’enregistrement' : 'Parler'}
          style={({ pressed }) => [
            styles.mic,
            recording && styles.micRecording,
            (pressed || busy) && { opacity: 0.6 },
          ]}
        >
          <Icon name={recording ? 'stop' : 'mic'} size={28} color={colors.onRose} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginHorizontal: 12,
    marginTop: 8,
    padding: 14,
    gap: 10,
    backgroundColor: colors.page,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.rose,
    shadowColor: colors.text,
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  panelBusy: { backgroundColor: colors.roseLight },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  middle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  question: { color: colors.text, fontSize: 17, lineHeight: 22 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusText: { color: colors.textSecondary },
  error: { color: colors.danger },
  mic: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.rose,
  },
  micRecording: { backgroundColor: colors.prune },
});
