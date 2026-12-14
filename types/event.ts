// Types des réponses du backend (models/events.js, participants.js, publications.js).
// Les champs "populés" (organiser, user, author) arrivent avec prénom, nom et avatar.

export type Media = {
  url: string;
  publicId: string;
  resourceType?: 'image' | 'video';
  width?: number;
  height?: number;
};

export type UserLite = { _id: string; firstname: string; lastname: string; avatar?: Media };

export type EventType = 'anniv' | 'mariage' | 'apero' | 'concert' | 'autre';

export type EventItem = {
  _id: string;
  title: string;
  description?: string;
  coverImage?: Media;
  type: EventType | (string & {}); // un des 5 types, ou un type créé via « Autre » (ex. « Finance »)
  date: string; // ISO
  format: 'inPerson' | 'virtual';
  location?: { address?: string; postalCode?: string; city?: string };
  place?: string; // lieu en texte libre (« Chez moi ») quand aucune adresse proposée n'a été choisie
  onlineUrl?: string;
  visibility: 'public' | 'private';
  showGuestList: boolean;
  organiser: UserLite;
  inviteToken?: string; // envoyé seulement aux gestionnaires
};

export type Role = 'organiser' | 'coorganiser' | 'guest';
export type ParticipationStatus = 'invited' | 'accepted' | 'declined';

export type Participant = { _id: string; user: UserLite; role: Role };

// Une ligne de GET /events/:id/participants (écran « Les invités »), avec le statut de chacun
export type GuestRow = Participant & {
  status: ParticipationStatus;
  coorganiserRequest?: boolean; // demande de coorganisation en attente de réponse
  organiserRequest?: 'transfer' | 'leave' | null; // demande « devenir organisateur » en attente
};

export type Comment = {
  _id: string;
  author: UserLite;
  content: string;
  likes: string[];
  createdAt: string;
};

export type Publication = {
  _id: string;
  event: string;
  author: UserLite;
  kind: 'post' | 'poll' | 'countdown';
  post?: { content?: string; url?: string; media: Media[]; likes: string[]; comments: Comment[] };
  poll?: {
    question: string;
    options: { _id: string; label: string; votes: string[] }[];
    multipleChoice: boolean;
    closesAt?: string;
  };
  countdownText?: string;
  countdownTo?: string; // ISO, si kind = "countdown"
  pinned?: boolean; // post épinglé en haut du fil (un seul par event)
  createdAt: string;
};

// Réponse de GET /events/:id
export type EventDetailResponse = {
  result: true;
  event: EventItem;
  isFinished?: boolean;
  myRole: Role | null; // rempli seulement si l'invitation est acceptée
  myStatus: ParticipationStatus | null;
  participants: Participant[] | null; // null si la liste est masquée (showGuestList = false)
  participantsCount: number;
  lastPublication: Publication | null;
};
