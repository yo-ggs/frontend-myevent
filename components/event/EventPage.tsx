import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, View } from "react-native";
import { RouteProp, useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { AppText, AvatarStack, Button, Glass, Icon, IconButton, Prune, Screen } from "../ui";
import { IconName } from "../ui/Icon";
import PublicationCard from "../publications/PublicationCard";
import CountdownCard from "../publications/CountdownCard";
import { EventDetailResponse, Publication } from "../../types/event";
import { RootStackParams } from "../../types/navigation";
import { UserState } from "../../reducers/user";
import { apiRequest } from "../../utils/api";
import { canManage, formatLongDate, TYPE_LABELS } from "../../utils/eventFormat";
import { colors, radius } from "../../styles/theme";

// Petite bulle posée sur la photo (type de l'event, Privé / Public)
function Pill({ label, icon, rose }: { label: string; icon?: IconName; rose?: boolean }) {
  return (
    <View
      style={{
        flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start",
        height: 26, paddingHorizontal: 11, borderRadius: radius.pill,
        backgroundColor: rose ? colors.rose : colors.white,
      }}
    >
      {icon && <Icon name={icon} size={12} color={rose ? colors.white : colors.rose} />}
      <AppText variant="small" style={{ fontSize: 12, lineHeight: 15, fontFamily: "BodyMedium", color: rose ? colors.white : colors.rose }}>
        {label}
      </AppText>
    </View>
  );
}

// Bouton "Post +", "Sondage +", "Compte à rebours +"
function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Ajouter : ${label}`} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <Glass rounded={radius.pill} style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 40, paddingLeft: 12, paddingRight: 6 }}>
        <AppText variant="small" style={{ fontSize: 14 }}>{label}</AppText>
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.rose, alignItems: "center", justifyContent: "center" }}>
          <Icon name="plus" size={13} color={colors.white} />
        </View>
      </Glass>
    </Pressable>
  );
}

// Contenu commun aux écrans 5a (détail, mode "detail") et 04b (Mon event, mode "manage").
// Seuls l'icône en haut à droite et le bouton fixe du bas changent :
//   - detail : crayon « Modifier » (gestionnaires) → Mon event ; bouton « Messagerie de l'event »
//   - manage : œil « Voir comme un invité » → détail ; bouton « Supprimer mon événement » (créateur uniquement)
type Props = { mode: "detail" | "manage" };

export default function EventPage({ mode }: Props) {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParams, "EventDetail" | "MyEvent">>();
  const eventId = params.eventId;
  const insets = useSafeAreaInsets(); // espace sous le bouton fixe (barre d'accueil de l'iPhone)

  // Utilisateur connecté (Redux) : son token pour le backend, son id pour savoir s'il est l'auteur d'un post
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const myId = useSelector((state: { user: UserState }) => state.user.value.profile?.id);

  const [detail, setDetail] = useState<EventDetailResponse | null>(null);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Charge l'event (GET /events/:id) et ses publications (GET /events/:id/publications) en même temps
  const load = useCallback(async () => {
    setError(null);
    try {
      const [detailData, feedData] = await Promise.all([
        apiRequest<EventDetailResponse>(`/events/${eventId}`, { token }),
        apiRequest<{ publications: Publication[] }>(`/events/${eventId}/publications`, { token }),
      ]);
      setDetail(detailData);
      setPublications(feedData.publications);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de charger l’événement.");
    } finally {
      setLoading(false);
    }
  }, [eventId, token]);

  // Recharge à chaque fois que l'écran redevient visible (ex. retour du formulaire de post)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Retour : vers l'écran d'où on vient, ou l'Accueil si on est arrivé par un lien (rien derrière)
  const goBack = () =>
    navigation.canGoBack() ? navigation.goBack() : navigation.reset({ index: 0, routes: [{ name: "TabNavigator" }] });

  // Chargement / erreur
  if (loading || !detail) {
    return (
      <Screen style={{ flexGrow: 1, justifyContent: "center", alignItems: "center" }}>
        {loading ? (
          <ActivityIndicator color={colors.rose} accessibilityLabel="Chargement de l'événement" />
        ) : (
          <View style={{ gap: 12, alignItems: "center" }}>
            <AppText variant="body" style={{ textAlign: "center" }}>{error}</AppText>
            <Button label="Réessayer" size="S" onPress={() => { setLoading(true); load(); }} />
            <Button label="Retour" size="S" variant="verre" onPress={goBack} />
          </View>
        )}
      </Screen>
    );
  }

  const { event, myRole, participants, participantsCount } = detail;
  const isManager = canManage(myRole); // organiser, admin, editor → Modifier, Ajouter une publication, épingler
  const canDelete = (p: Publication) => p.author?._id === myId || myRole === "organiser"; // auteur ou organisateur
  const isCreator = !!myId && event.organiser?._id === myId; // créateur de l'event : lui seul peut le supprimer

  // Compte à rebours : seul le plus récent est affiché, sous la description (pas dans la liste)
  const countdown = publications.find((p) => p.kind === "countdown"); // le fil arrive déjà trié du plus récent au plus ancien

  // Liste : le post épinglé en premier, puis les autres du plus récent au plus ancien
  const feed = publications
    .filter((p) => p.kind !== "countdown")
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.createdAt.localeCompare(a.createdAt));

  // Épingler / désépingler (PUT /publications/:id/pin). L'écran change tout de suite,
  // et revient en arrière si le backend refuse.
  const togglePin = async (publication: Publication) => {
    const pinned = !publication.pinned;
    const previous = publications;
    setPublications((list) =>
      list.map((p) => (p._id === publication._id ? { ...p, pinned } : pinned ? { ...p, pinned: false } : p)),
    );
    try {
      await apiRequest(`/publications/${publication._id}/pin`, { token, method: "PUT", body: { pinned } });
    } catch (e) {
      setPublications(previous);
      Alert.alert("Épinglage impossible", e instanceof Error ? e.message : "Réessaie plus tard.");
    }
  };

  // Supprimer (DELETE /publications/:id), après confirmation : les photos partent aussi de Cloudinary
  const confirmDelete = (publication: Publication) =>
    Alert.alert("Supprimer ce post ?", "Il sera supprimé avec ses photos. Cette action est définitive.", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer",
        style: "destructive",
        onPress: async () => {
          try {
            await apiRequest(`/publications/${publication._id}`, { token, method: "DELETE" });
            setPublications((list) => list.filter((p) => p._id !== publication._id));
          } catch (e) {
            Alert.alert("Suppression impossible", e instanceof Error ? e.message : "Réessaie plus tard.");
          }
        },
      },
    ]);

  const soon = () => Alert.alert("Bientôt disponible", "Ce type de publication arrive bientôt.");

  // Supprimer l'event (DELETE /events/:id), après confirmation, puis retour à l'Accueil.
  // Le backend supprime aussi les participants, publications, messages, notifications et images Cloudinary.
  const confirmDeleteEvent = () =>
    Alert.alert(
      "Supprimer cet événement ?",
      "L’événement, ses publications, ses photos et les invitations seront supprimés pour tout le monde. Cette action est définitive.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: async () => {
            try {
              await apiRequest(`/events/${event._id}`, { token, method: "DELETE" });
              navigation.reset({ index: 0, routes: [{ name: "TabNavigator" }] });
            } catch (e) {
              Alert.alert("Suppression impossible", e instanceof Error ? e.message : "Réessaie plus tard.");
            }
          },
        },
      ],
    );

  const place =
    event.format === "virtual"
      ? "En ligne"
      : [event.location?.address, event.location?.city].filter(Boolean).join(" · ");

  return (
    <Screen
      gap={12}
      // Bouton fixe en bas de l'écran : il reste visible pendant que la page défile
      footer={
        <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16), backgroundColor: colors.page, borderTopWidth: 1, borderTopColor: colors.divider }}>
          {mode === "manage" && isCreator ? (
            <Button label="Supprimer mon événement" icon="trash" onPress={confirmDeleteEvent} />
          ) : (
            <Button label="Messagerie de l’event" icon="message" onPress={() => navigation.navigate("Chat", { eventId: event._id })} />
          )}
        </View>
      }
    >
      {/* En-tête : retour · titre · modifier (détail, gestionnaires) ou voir comme un invité (Mon event) */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <IconButton icon="back" label="Retour" onPress={goBack} />
        <AppText variant="titleM" numberOfLines={1} style={{ flex: 1, textAlign: "center", color: colors.rose }}>
          {event.title}
        </AppText>
        {mode === "manage" ? (
          <IconButton icon="eye" label="Voir comme un invité" onPress={() => navigation.navigate("EventDetail", { eventId: event._id })} />
        ) : isManager ? (
          <IconButton icon="edit" label="Modifier l'event" onPress={() => navigation.navigate("MyEvent", { eventId: event._id })} />
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      {/* Carte principale : couverture + infos */}
      <Glass rounded={radius.xl}>
        <View style={{ height: 230 }}>
          {event.coverImage?.url ? (
            <Image source={{ uri: event.coverImage.url }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
          ) : (
            // Pas de couverture : fond prune du UI kit
            <Prune rounded={0} style={{ flex: 1 }} />
          )}
          {/* Type + visibilité, empilés en haut à gauche de la photo */}
          <View style={{ position: "absolute", top: 12, left: 12, gap: 6 }}>
            <Pill label={TYPE_LABELS[event.type] ?? "Autre"} rose />
            <Pill
              label={event.visibility === "private" ? "Privé" : "Public"}
              icon={event.visibility === "private" ? "lock" : "globe"}
            />
          </View>
        </View>

        <View style={{ padding: 16, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Icon name="clock" size={18} />
            <AppText variant="body">{formatLongDate(event.date)}</AppText>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Icon name={event.format === "virtual" ? "link" : "pin"} size={18} />
            <AppText variant="body" style={{ flex: 1 }}>{place}</AppText>
          </View>
          {!!event.description && (
            <AppText variant="cardTitle" style={{ lineHeight: 22 }}>{event.description}</AppText>
          )}
        </View>
      </Glass>

      {/* Compte à rebours (le plus récent), entre la description et « Ils participent » */}
      {countdown && <CountdownCard publication={countdown} />}

      {/* Ils participent : le backend renvoie null si la liste est masquée pour cet utilisateur */}
      {participants && (
        <Glass rounded={radius.l} style={{ padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ gap: 2 }}>
            <AppText variant="label">Ils participent</AppText>
            <AppText variant="cardTitle" style={{ fontSize: 18, lineHeight: 22 }}>
              {participantsCount} confirmé{participantsCount > 1 ? "s" : ""}
            </AppText>
          </View>
          <AvatarStack
            size={34}
            names={participants.slice(0, 4).map((p) => `${p.user.firstname} ${p.user.lastname}`)}
            extra={Math.max(0, participantsCount - 4)}
          />
        </Glass>
      )}

      {/* Publications de l'event (posts et sondages) : l'épinglé d'abord, puis de la plus récente à la plus ancienne.
          La page défile s'il y en a plusieurs. */}
      {feed.length === 0 ? (
        <Glass rounded={radius.l} style={{ padding: 16 }}>
          <AppText variant="small" style={{ color: colors.textSecondary }}>Aucune publication pour l’instant.</AppText>
        </Glass>
      ) : (
        feed.map((p) => (
          <PublicationCard
            key={p._id}
            publication={p}
            canPin={isManager}
            onTogglePin={() => togglePin(p)}
            canDelete={canDelete(p)}
            onDelete={() => confirmDelete(p)}
          />
        ))
      )}

      {/* Ajouter une publication : gestionnaires uniquement. Seul "Post" est branché. */}
      {isManager && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <AddButton label="Post" onPress={() => navigation.navigate("CreatePost", { eventId: event._id, eventTitle: event.title })} />
          <AddButton label="Sondage" onPress={soon} />
          <AddButton label="Compte à rebours" onPress={soon} />
        </View>
      )}
    </Screen>
  );
}
