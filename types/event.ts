// Types alignés sur les modèles Mongoose du backend (models/events.js, participants.js, publications.js).
// Quand les routes existeront, les réponses du backend auront cette forme.

export type Media = { url: string; publicId: string };

export type UserLite = { _id: string; firstname: string; lastname: string; avatar?: Media };

// ⚠️ "soiree" n'existe pas encore dans l'enum du modèle events (anniv, mariage, apero, concert, autre) : à ajouter côté backend
export type EventType = "soiree" | "anniv" | "mariage" | "apero" | "concert" | "autre";

export type EventItem = {
  _id: string;
  title: string;
  description?: string;
  coverImage?: Media;
  type: EventType;
  date: string; // ISO
  format: "inPerson" | "virtual";
  location?: { address: string; postalCode?: string; city: string };
  onlineUrl?: string;
  visibility: "public" | "private";
  showGuestList: boolean;
  organiser: UserLite;
};

export type Role = "organiser" | "admin" | "editor" | "guest";

export type Participant = {
  _id: string;
  user: UserLite;
  role: Role;
  status: "invited" | "accepted" | "declined";
};

export type Comment = { _id: string; author: UserLite; content: string; createdAt: string };

export type Publication = {
  _id: string;
  event: string;
  author: UserLite;
  kind: "post" | "poll" | "countdown";
  post?: { content?: string; url?: string; media: Media[]; likes: string[]; comments: Comment[] };
  poll?: { question: string; options: { _id: string; label: string; votes: string[] }[]; multipleChoice: boolean; closesAt?: string };
  countdownTo?: string; // ISO, si kind = "countdown"
  createdAt: string;
  // ⚠️ pas encore dans le modèle publications du backend : à ajouter (pinned: { type: Boolean, default: false })
  pinned?: boolean; // post épinglé en haut des publications (un seul par event)
};
