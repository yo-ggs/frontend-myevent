import { ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';

import {
  AppText,
  Button,
  Explosion,
  Field,
  Glass,
  Header,
  Icon,
  Screen,
} from '../../components/ui';
import { IconName } from '../../components/ui/Icon';
import { UserState } from '../../reducers/user';
import { apiRequest } from '../../utils/api';
import { formatLongDate, typeLabel } from '../../utils/eventFormat';
import { colors, radius, space } from '../../styles/theme';

// Un message de la conversation, envoyé tel quel au backend (texte seulement)
type Message = { role: 'user' | 'assistant'; content: string };

// Le brouillon vérifié par l'assistant : c'est le body de POST /events
type EventDraft = {
  title: string;
  type: string;
  date: string;
  format: 'inPerson' | 'virtual';
  address?: string; // adresse exacte → l'event est sur la carte
  place?: string; // lieu libre (« Chez moi ») → pas sur la carte
  onlineUrl?: string;
  visibility: 'public' | 'private';
  showGuestList: boolean;
};

type AssistantResponse = { reply: string; draft: EventDraft | null; onMap: boolean | null };
type CreatedResponse = { event: { _id: string; title: string } };

// Mêmes limites que la route POST /ai/event-assistant
const MAX_MESSAGES = 30;
const MAX_LENGTH = 2000;

// Premier message affiché. Il n'est pas envoyé au backend : la conversation commence par l'utilisateur.
const GREETING =
  'Salut ! Décris-moi ton event (quoi, quand, où…) et je le prépare avec toi. ' +
  'À la fin, tu vérifies la carte récapitulative et tu appuies sur « Créer ».';

// Message d'erreur affiché. Le backend dit d'où vient la panne (Mistral, serveur MCP…).
// Si la requête n'arrive même pas au backend, fetch lance une TypeError (« Network request failed »).
function errorMessage(e: unknown, fallback: string) {
  if (e instanceof TypeError) {
    return 'Backend injoignable. Vérifie ta connexion, ou réessaie dans une minute (serveur en veille).';
  }
  return e instanceof Error ? e.message : fallback;
}

// Écran « Assistant IA » : on discute avec l'IA, qui remplit un brouillon d'event.
// L'IA ne crée rien : c'est le bouton « Créer l'événement » de la carte qui appelle POST /events.
export default function EventAssistantScreen() {
  const navigation = useNavigation();
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<EventDraft | null>(null);
  const [onMap, setOnMap] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createdId, setCreatedId] = useState(''); // event créé : explosion, puis sa page
  const [createdTitle, setCreatedTitle] = useState('');

  // La prochaine question + la réponse de l'IA dépasseraient la limite du backend
  const conversationFull = messages.length + 1 > MAX_MESSAGES;

  async function send() {
    const text = input.trim();
    if (!text || sending || conversationFull) return;

    // Le backend reçoit toute la conversation à chaque message
    const conversation: Message[] = [...messages, { role: 'user', content: text }];
    setMessages(conversation);
    setInput('');
    setError('');
    setSending(true);
    try {
      const data = await apiRequest<AssistantResponse>('/ai/event-assistant', {
        token,
        method: 'POST',
        body: { messages: conversation },
      });
      setMessages([...conversation, { role: 'assistant', content: data.reply }]);
      // Nouveau brouillon vérifié : la carte récapitulative se met à jour
      if (data.draft) {
        setDraft(data.draft);
        setOnMap(data.onMap !== false);
      }
    } catch (e) {
      // Pas de réponse : on retire le message pour que la conversation reste valide,
      // et on le remet dans le champ pour pouvoir le renvoyer
      setMessages(messages);
      setInput(text);
      setError(errorMessage(e, 'L’assistant ne répond pas.'));
    } finally {
      setSending(false);
    }
  }

  async function createEvent() {
    if (!draft || creating) return;
    setError('');
    setCreating(true);
    try {
      // Le brouillon a déjà le format attendu par POST /events (JSON, sans couverture)
      const data = await apiRequest<CreatedResponse>('/events', {
        token,
        method: 'POST',
        body: draft,
      });
      // Explosion de confettis, puis page de l'event (voir <Explosion />)
      setCreatedTitle(data.event.title);
      setCreatedId(data.event._id);
    } catch (e) {
      setError(errorMessage(e, 'Création impossible.'));
    } finally {
      setCreating(false);
    }
  }

  return (
    <Screen scroll={false} avoidAndroidKeyboard gap={space.s}>
      <Header title="Assistant IA" subtitle="Crée ton event en discutant" />

      <ScrollView
        ref={scroll}
        style={styles.list}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        // Nouveau message ou carte : on descend en bas
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        <Bubble message={{ role: 'assistant', content: GREETING }} />
        {messages.map((message, index) => (
          <Bubble key={index} message={message} />
        ))}
        {sending && (
          <AppText variant="micro" style={styles.typing}>
            L’assistant écrit…
          </AppText>
        )}

        {draft && (
          <DraftCard draft={draft} onMap={onMap} creating={creating} onCreate={createEvent} />
        )}
      </ScrollView>

      {(!!error || conversationFull) && (
        <View style={styles.problem}>
          <AppText variant="small" accessibilityRole="alert" style={styles.error}>
            {error || 'La conversation est trop longue.'}
          </AppText>
          {/* Plan B : le formulaire marche toujours, même sans IA */}
          <Button
            size="S"
            variant="verre"
            label="Remplir le formulaire"
            onPress={() => navigation.navigate('CreateEvent')}
          />
        </View>
      )}

      <View style={styles.composer}>
        <Field
          accessibilityLabel="Écrire à l’assistant"
          placeholder="Ex. un apéro samedi à 19 h chez moi"
          value={input}
          onChangeText={setInput}
          maxLength={MAX_LENGTH}
          editable={!sending && !conversationFull}
          onSubmitEditing={send}
          returnKeyType="send"
          containerStyle={styles.input}
        />
        <Pressable
          style={[styles.send, (sending || !input.trim()) && styles.sendDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Envoyer"
          disabled={sending || !input.trim() || conversationFull}
          onPress={send}
        >
          <Icon name="send" size={18} color={colors.onSolid} />
        </Pressable>
      </View>

      <Explosion
        visible={!!createdId}
        withBackground
        title={createdTitle}
        message="Ton nouvel event est créé !"
        onFinish={() => {
          navigation.navigate('MyEvent', { eventId: createdId, fromCreation: true });
          setCreatedId('');
        }}
      />
    </Screen>
  );
}

// Une bulle : l'utilisateur à droite en rose, l'assistant à gauche en verre
function Bubble({ message }: { message: Message }) {
  const mine = message.role === 'user';
  return (
    <View style={[styles.row, mine && styles.ownRow]}>
      <Glass rounded={radius.m} style={[styles.bubble, mine && styles.ownBubble]}>
        <AppText style={mine && styles.ownText}>{message.content}</AppText>
      </Glass>
    </View>
  );
}

// La carte récapitulative du brouillon, avec le bouton qui crée l'event
function DraftCard({
  draft,
  onMap,
  creating,
  onCreate,
}: {
  draft: EventDraft;
  onMap: boolean;
  creating: boolean;
  onCreate: () => void;
}) {
  const where = draft.format === 'virtual' ? draft.onlineUrl : (draft.address ?? draft.place);
  const lines: { icon: IconName; text: string }[] = [
    { icon: 'calendar', text: formatLongDate(draft.date) },
    { icon: draft.format === 'virtual' ? 'link' : 'pin', text: where ?? '' },
    {
      icon: draft.visibility === 'public' ? 'unlock' : 'lock',
      text:
        draft.visibility === 'public' ? 'Public : visible dans Explorer' : 'Privé : sur invitation',
    },
  ];

  return (
    <Glass rounded={radius.l} style={styles.card}>
      <AppText variant="label">Récapitulatif · {typeLabel(draft.type)}</AppText>
      <AppText variant="cardTitle" style={styles.cardTitle}>
        {draft.title}
      </AppText>
      {lines.map((line) => (
        <View key={line.icon} style={styles.cardLine}>
          <Icon name={line.icon} size={16} color={colors.textSecondary} />
          <AppText variant="small" style={styles.cardText}>
            {line.text}
          </AppText>
        </View>
      ))}
      {/* Sur place sans adresse exacte : pas de coordonnées, donc pas de carte */}
      {draft.format === 'inPerson' && !onMap && (
        <AppText variant="micro" style={styles.warning}>
          Sans adresse exacte, ton event n’apparaîtra pas sur la carte. Tu pourras l’ajouter plus
          tard en le modifiant.
        </AppText>
      )}
      <Button label="Créer l’événement" onPress={onCreate} loading={creating} />
      <AppText variant="micro" style={styles.cardHint}>
        Quelque chose à changer ? Dis-le à l’assistant.
      </AppText>
    </Glass>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  messages: { gap: space.s, paddingVertical: space.s },
  row: { flexDirection: 'row' },
  ownRow: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '85%', paddingHorizontal: space.m, paddingVertical: space.s },
  ownBubble: { backgroundColor: colors.rose, borderColor: colors.rose },
  ownText: { color: colors.onRose },
  typing: { color: colors.textSecondary, paddingHorizontal: space.xs },
  card: { padding: space.l, gap: space.s, marginTop: space.xs },
  cardTitle: { fontSize: 18, lineHeight: 22 },
  cardLine: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  cardText: { flex: 1, color: colors.textSecondary },
  warning: { color: colors.danger },
  cardHint: { textAlign: 'center', color: colors.textSecondary },
  problem: { gap: space.s },
  error: { color: colors.rose, textAlign: 'center' },
  composer: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  input: { flex: 1, minWidth: 0 },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.solid,
  },
  sendDisabled: { opacity: 0.5 },
});
