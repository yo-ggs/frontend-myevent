import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as Speech from 'expo-speech';
import { File } from 'expo-file-system';
import { fetch } from 'expo/fetch';

import { AppText, Field, Icon, IconButton } from '../ui';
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

// Ce que fait l'assistant en ce moment (affiché sous la réponse)
type Status = 'idle' | 'recording' | 'transcribing' | 'thinking';
const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  recording: 'Je t’écoute… appuie encore pour envoyer.',
  transcribing: 'Je transcris…',
  thinking: 'Je remplis le formulaire…',
};

const GREETING =
  'Dis-moi ton event : le nom, la date, le lieu… Je remplis le formulaire au fur et à mesure.';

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
// On parle (ou on écrit), l'IA répond à voix haute et remplit les champs du formulaire avec onDraft.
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
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [text, setText] = useState(''); // message écrit (si on ne veut pas parler)
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());

  // Clavier ouvert : le panneau se colle au clavier (la barre d'onglets est cachée dessous)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Panneau fermé : l'IA se tait
  useEffect(() => () => void Speech.stop(), []);

  const busy = status === 'transcribing' || status === 'thinking';
  const lastReply = [...messages].reverse().find((m) => m.role === 'assistant')?.content;
  const lastQuestion = [...messages].reverse().find((m) => m.role === 'user')?.content;

  // Envoie un message (dit ou écrit) avec toute la conversation et le formulaire actuel
  const send = async (content: string) => {
    if (!token) return setError('Connecte-toi pour utiliser l’assistant.');
    // La conversation alterne utilisateur / IA : 29 derniers messages = elle commence par l'utilisateur
    const next = [...messages, { role: 'user' as const, content: content.slice(0, MAX_LENGTH) }];
    const sent = next.slice(-(MAX_MESSAGES - 1));
    setStatus('thinking');
    try {
      const data = await apiRequest<AssistantResponse>('/ai/event-assistant', {
        token,
        method: 'POST',
        body: { messages: sent, form },
      });
      setMessages([...sent, { role: 'assistant', content: data.reply }]);
      if (data.draft) onDraft(data.draft);
      if (!muted) Speech.speak(data.reply, { language: 'fr-FR' });
    } catch (e) {
      setError(errorMessage(e));
      setText(content); // le message n'est pas perdu : on peut le renvoyer
    } finally {
      setStatus('idle');
    }
  };

  const startRecording = async () => {
    setError('');
    Speech.stop(); // on coupe l'IA quand on parle
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) return setError('Autorise le micro dans les réglages, ou écris ton message.');
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setStatus('recording');
    } catch {
      setError('Enregistrement impossible. Écris ton message.');
    }
  };

  const stopRecording = async () => {
    if (!token) return setError('Connecte-toi pour utiliser l’assistant.');
    setStatus('transcribing');
    try {
      await recorder.stop();
      // Micro rendu : sinon la voix de l'IA sort dans l'écouteur (iOS)
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (!recorder.uri) throw new Error('Enregistrement introuvable. Réessaie.');
      const heard = await transcribe(recorder.uri, token);
      if (!heard) {
        setStatus('idle');
        return setError('Je n’ai rien entendu. Réessaie en parlant plus près du micro.');
      }
      await send(heard);
    } catch (e) {
      setError(errorMessage(e));
      setStatus('idle');
    }
  };

  const sendText = () => {
    const content = text.trim();
    if (!content || busy || status === 'recording') return;
    setError('');
    setText('');
    Speech.stop();
    send(content);
  };

  const toggleMute = () => {
    if (!muted) Speech.stop();
    setMuted(!muted);
  };

  return (
    <View
      style={[
        styles.panel,
        // Au-dessus de la barre d'onglets (64 px, posée à max(inset, 12) du bas)
        { marginBottom: keyboardVisible ? 8 : Math.max(insets.bottom, 12) + 64 + 10 },
      ]}
    >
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

      {lastQuestion && (
        <AppText variant="small" numberOfLines={2} style={styles.question}>
          Toi : {lastQuestion}
        </AppText>
      )}
      <AppText style={styles.reply}>{lastReply ?? GREETING}</AppText>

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

      <View style={styles.controls}>
        <View style={{ flex: 1 }}>
          <Field
            placeholder="Ou écris ici…"
            value={text}
            onChangeText={setText}
            maxLength={MAX_LENGTH}
            returnKeyType="send"
            onSubmitEditing={sendText}
            actionIcon="send"
            actionLabel="Envoyer le message"
            onAction={sendText}
            editable={!busy}
          />
        </View>
        <Pressable
          onPress={status === 'recording' ? stopRecording : startRecording}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={status === 'recording' ? 'Envoyer l’enregistrement' : 'Parler'}
          style={({ pressed }) => [
            styles.mic,
            status === 'recording' && styles.micRecording,
            (pressed || busy) && { opacity: 0.6 },
          ]}
        >
          <Icon name={status === 'recording' ? 'stop' : 'mic'} size={26} color={colors.onRose} />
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
    gap: 8,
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
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  question: { color: colors.textSecondary },
  reply: { color: colors.text },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusText: { color: colors.textSecondary },
  error: { color: colors.danger },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mic: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.rose,
  },
  micRecording: { backgroundColor: colors.prune },
});
