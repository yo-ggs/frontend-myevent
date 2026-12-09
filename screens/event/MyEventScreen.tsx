import EventPage from "../../components/event/EventPage";

// 04b · Mon event (vue organisateur) : même contenu que le détail,
// avec « Voir comme un invité » en haut et « Supprimer mon événement » en bas (créateur uniquement).
export default function MyEventScreen() {
  return <EventPage mode="manage" />;
}
