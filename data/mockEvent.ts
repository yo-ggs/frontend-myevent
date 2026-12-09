import { EventItem, EventType, Participant, Publication, Role, UserLite } from "../types/event";

// Données fictives de l'écran détail (5a), en attendant les routes backend.
// TODO backend : remplacer par GET /events/:id, GET /events/:id/participants, GET /events/:id/publications

// 👉 Pour tester l'affichage selon le rôle : mets "guest" ici, le bouton Modifier et les 3 boutons disparaissent
export const MY_ROLE: Role = "organiser";

// Rôles qui peuvent modifier l'event et publier
export const MANAGER_ROLES: Role[] = ["organiser", "admin", "editor"];
export const canManage = (role: Role) => MANAGER_ROLES.includes(role);

// Mon rôle dans un event.
// TODO backend : lire le participant (event, user connecté) → participant.role
export const getMyRole = (eventId: string): Role => MY_ROLE;

export const TYPE_LABELS: Record<EventType, string> = {
  soiree: "Soirée", anniv: "Anniv", mariage: "Mariage", apero: "Apéro", concert: "Concert", autre: "Autre",
};

const sam: UserLite = { _id: "u0", firstname: "Sam", lastname: "Laurent" };
const lou: UserLite = { _id: "u1", firstname: "Lou", lastname: "Martin" };
const jade: UserLite = { _id: "u2", firstname: "Jade", lastname: "Dupont" };
const karim: UserLite = { _id: "u3", firstname: "Karim", lastname: "Benali" };
const anais: UserLite = { _id: "u4", firstname: "Anaïs", lastname: "Roux" };

export const mockEvent: EventItem = {
  _id: "e1",
  title: "Rooftop d’hiver",
  description: "Vin chaud, DJ set et vue sur la ville. Ramène une couverture, on s’occupe du reste.",
  type: "soiree",
  date: "2026-12-12T21:00:00",
  format: "inPerson",
  location: { address: "Toit du 14, rue d’Austerlitz", city: "Lyon 4e" },
  visibility: "private",
  showGuestList: true,
  organiser: sam,
};

// 18 participants confirmés + 2 invités en attente
const others = Array.from({ length: 14 }, (_, i) => ({ _id: `ux${i}`, firstname: "Invité", lastname: String(i + 1) }));
export const mockParticipants: Participant[] = [
  { _id: "p0", user: sam, role: "organiser", status: "accepted" },
  { _id: "p1", user: lou, role: "admin", status: "accepted" },
  { _id: "p2", user: jade, role: "guest", status: "accepted" },
  { _id: "p3", user: karim, role: "editor", status: "accepted" },
  { _id: "p4", user: anais, role: "guest", status: "accepted" },
  ...others.slice(0, 13).map((u, i) => ({ _id: `px${i}`, user: u, role: "guest" as Role, status: "accepted" as const })),
  { _id: "py1", user: others[13], role: "guest", status: "invited" },
];

// Publications, de la plus récente à la plus ancienne
export const mockPublications: Publication[] = [
  {
    _id: "pub1", event: "e1", author: sam, kind: "post", createdAt: "2026-12-08T15:20:00",
    post: {
      content: "Le DJ a confirmé, set de 22h à minuit. Pensez aux gants !",
      media: [],
      likes: Array.from({ length: 12 }, (_, i) => `u${i}`),
      comments: [
        { _id: "c1", author: lou, content: "Trop bien !", createdAt: "2026-12-08T15:30:00" },
        { _id: "c2", author: jade, content: "J’ai hâte", createdAt: "2026-12-08T15:40:00" },
        { _id: "c3", author: karim, content: "Je ramène une enceinte en plus", createdAt: "2026-12-08T16:00:00" },
        { _id: "c4", author: anais, content: "Gants validés 🧤", createdAt: "2026-12-08T16:10:00" },
      ],
    },
  },
  {
    _id: "pub2", event: "e1", author: lou, kind: "poll", createdAt: "2026-12-07T18:00:00",
    poll: {
      question: "On commence à quelle heure ?",
      multipleChoice: false,
      options: [
        { _id: "o1", label: "20h30", votes: ["u1", "u2", "u3"] },
        { _id: "o2", label: "21h", votes: ["u0", "u4", "ux1", "ux2", "ux3", "ux4", "ux5"] },
        { _id: "o3", label: "21h30", votes: ["ux6", "ux7"] },
      ],
    },
  },
  { _id: "pub3", event: "e1", author: sam, kind: "countdown", createdAt: "2026-12-06T10:00:00", countdownTo: "2026-12-12T21:00:00" },
  {
    _id: "pub4", event: "e1", author: karim, kind: "post", createdAt: "2026-12-05T12:00:00",
    post: { content: "Le lien pour la cagnotte du vin chaud :", url: "https://www.leetchi.com", media: [], likes: ["u0", "u1"], comments: [] },
  },
];

// Formate une date ISO en "Samedi 12 décembre · 21:00" (sans dépendre de la langue du téléphone)
const DAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const formatLongDate = (iso: string) => {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} · ${hh}:${mm}`;
};

// "il y a 5 min", "il y a 3 h", "il y a 2 j"
export const timeAgo = (iso: string) => {
  const min = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `il y a ${min} min`;
  if (min < 60 * 24) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} j`;
};
