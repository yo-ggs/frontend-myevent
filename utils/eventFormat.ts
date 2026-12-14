import { EventType, Role } from '../types/event';

// Rôles qui gèrent un event : modifier, publier, épingler (même liste que le backend)
export const MANAGER_ROLES: Role[] = ['organiser', 'coorganiser'];
export const canManage = (role: Role | null) => !!role && MANAGER_ROLES.includes(role);

// Libellés des types d'event (enum "type" du modèle events)
export const TYPE_LABELS: Record<EventType, string> = {
  anniv: 'Anniv',
  mariage: 'Mariage',
  apero: 'Apéro',
  concert: 'Concert',
  autre: 'Autre',
};

// Les 4 types toujours proposés (« Autre » est remplacé par le type créé, s'il y en a un)
export const LISTED_TYPES: EventType[] = ['anniv', 'mariage', 'apero', 'concert'];

// Libellé à afficher : celui de la liste, ou le type créé tel quel (« Finance »)
export const typeLabel = (type: string) => TYPE_LABELS[type as EventType] ?? type;

// Vrai si c'est un type créé via « Autre » (pas un des 5 types de la liste)
export const isCustomType = (type: string) => !(type in TYPE_LABELS);

// Formate une date ISO en "Samedi 12 décembre · 21:00" (sans dépendre de la langue du téléphone)
const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];
export const formatLongDate = (iso: string) => {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} · ${hh}:${mm}`;
};

// Moment de la journée selon l'heure de l'event :
// Matinée de 5 h à 11 h 59, Journée de 12 h à 17 h 59, Soirée de 18 h à 4 h 59
export const momentOfDay = (iso: string) => {
  const hour = new Date(iso).getHours();
  if (hour >= 5 && hour < 12) return 'Matinée';
  if (hour >= 12 && hour < 18) return 'Journée';
  return 'Soirée';
};

// "il y a 5 min", "il y a 3 h", "il y a 2 j"
export const timeAgo = (iso: string) => {
  const min = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `il y a ${min} min`;
  if (min < 60 * 24) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} j`;
};

// Titre d'un event : 32 caractères maximum, affiché sur 2 lignes de 16 caractères au plus
export const TITLE_MAX = 32;
export const TITLE_LINE = 16;

// Découpe un titre en lignes de 16 caractères maximum, entre deux mots (un mot trop long est coupé net).
// Au-delà de 2 lignes (ancien titre trop long), la 2e ligne se termine par « … ».
export const formatTitle = (title: string) => {
  const lines: string[] = [];
  let current = '';
  for (const word of title.trim().split(/\s+/)) {
    // mot plus long qu'une ligne : on le découpe en morceaux de 16
    const pieces = word.match(new RegExp(`.{1,${TITLE_LINE}}`, 'g')) ?? [];
    for (const piece of pieces) {
      if (!current) current = piece;
      else if (current.length + 1 + piece.length <= TITLE_LINE) current += ` ${piece}`;
      else {
        lines.push(current);
        current = piece;
      }
    }
  }
  if (current) lines.push(current);
  if (lines.length <= 2) return lines.join('\n');
  const second =
    lines[1].length < TITLE_LINE ? `${lines[1]}…` : `${lines[1].slice(0, TITLE_LINE - 1)}…`;
  return `${lines[0]}\n${second}`;
};
