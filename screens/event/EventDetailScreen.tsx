import { useState } from "react";
import { Alert, Image, Pressable, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText, AvatarStack, Button, Glass, Icon, IconButton, Screen } from "../../components/ui";
import { IconName } from "../../components/ui/Icon";
import PublicationCard from "../../components/publications/PublicationCard";
import CountdownCard from "../../components/publications/CountdownCard";
import { Publication } from "../../types/event";
import { canManage, getMyRole, formatLongDate, mockEvent, mockParticipants, mockPublications, TYPE_LABELS } from "../../data/mockEvent";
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

// 5a · Détail de l'event
export default function EventDetailScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets(); // espace sous le bouton fixe (barre d'accueil de l'iPhone)

  // TODO backend : récupérer l'event, les participants, les publications et MON rôle avec route.params.eventId
  const event = mockEvent;
  const isManager = canManage(getMyRole(event._id)); // organiser, admin, editor → Modifier, Ajouter une publication, épingler un post
  const confirmed = mockParticipants.filter((p) => p.status === "accepted");
  // TODO backend : GET /events/:id/publications
  const [publications, setPublications] = useState<Publication[]>(mockPublications);

  // Compte à rebours : seul le plus récent est affiché, sous la description (pas dans la liste)
  const countdown = publications
    .filter((p) => p.kind === "countdown")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

  // Liste des publications : le post épinglé en premier, puis les autres du plus récent au plus ancien
  const feed = publications
    .filter((p) => p.kind !== "countdown")
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.createdAt.localeCompare(a.createdAt));

  // Épingler un post désépingle les autres (un seul épinglé par event). Réappuyer le désépingle.
  // TODO backend : PUT /publications/:id/pin
  const togglePin = (id: string) =>
    setPublications((list) => list.map((p) => ({ ...p, pinned: p._id === id ? !p.pinned : false })));

  // Retour : vers l'écran d'où on vient, ou l'Accueil si on est arrivé par un lien (rien derrière)
  const goBack = () =>
    navigation.canGoBack() ? navigation.goBack() : navigation.reset({ index: 0, routes: [{ name: "TabNavigator" }] });

  const soon = () => Alert.alert("Bientôt disponible", "Ce type de publication arrive bientôt.");

  return (
    <Screen
      gap={12}
      // Bouton fixe en bas de l'écran : il reste visible pendant que la page défile
      footer={
        <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16), backgroundColor: colors.page, borderTopWidth: 1, borderTopColor: colors.divider }}>
          <Button label="Messagerie de l’event" icon="message" onPress={() => navigation.navigate("Chat", { eventId: event._id })} />
        </View>
      }
    >
      {/* En-tête : retour · titre · modifier (gestionnaires uniquement) */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <IconButton icon="back" label="Retour" onPress={goBack} />
        <AppText variant="titleM" numberOfLines={1} style={{ flex: 1, textAlign: "center", color: colors.rose }}>
          {event.title}
        </AppText>
        {isManager ? (
          <IconButton icon="edit" label="Modifier l'event" onPress={() => navigation.navigate("MyEvent", { eventId: event._id })} />
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      {/* Carte principale : couverture + infos */}
      <Glass rounded={radius.xl}>
        <View style={{ height: 230 }}>
          {/* TODO backend : event.coverImage.url (Cloudinary) */}
          <Image source={require("../../assets/images/event-rooftop.jpg")} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
          {/* Type + visibilité, empilés en haut à gauche de la photo */}
          <View style={{ position: "absolute", top: 12, left: 12, gap: 6 }}>
            <Pill label={TYPE_LABELS[event.type]} rose />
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
            <AppText variant="body" style={{ flex: 1 }}>
              {event.format === "virtual" ? "En ligne" : `${event.location?.address} · ${event.location?.city}`}
            </AppText>
          </View>
          {!!event.description && (
            <AppText variant="cardTitle" style={{ lineHeight: 22 }}>{event.description}</AppText>
          )}
        </View>
      </Glass>

      {/* Compte à rebours (le plus récent), entre la description et « Ils participent » */}
      {countdown && <CountdownCard publication={countdown} />}

      {/* Ils participent : seulement si l'organisateur a rendu la liste visible */}
      {event.showGuestList && (
        <Glass rounded={radius.l} style={{ padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ gap: 2 }}>
            <AppText variant="label">Ils participent</AppText>
            <AppText variant="cardTitle" style={{ fontSize: 18, lineHeight: 22 }}>{confirmed.length} confirmés</AppText>
          </View>
          <AvatarStack
            size={34}
            names={confirmed.slice(0, 4).map((p) => `${p.user.firstname} ${p.user.lastname}`)}
            extra={Math.max(0, confirmed.length - 4)}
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
          <PublicationCard key={p._id} publication={p} canPin={isManager} onTogglePin={() => togglePin(p._id)} />
        ))
      )}

      {/* Ajouter une publication : gestionnaires uniquement. Seul "Post" est branché. */}
      {isManager && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <AddButton label="Post" onPress={() => navigation.navigate("CreatePost", { eventId: event._id })} />
          <AddButton label="Sondage" onPress={soon} />
          <AddButton label="Compte à rebours" onPress={soon} />
        </View>
      )}

    </Screen>
  );
}
