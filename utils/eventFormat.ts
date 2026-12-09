import { EventType, Role } from '../types/event';

// Rôles qui gèrent un event : modifier, publier, épingler (même liste que le backend)
export const MANAGER_ROLES: Role[] = ['organiser', 'admin', 'editor'];
export const canManage = (role: Role | null) => !!role && MANAGER_ROLES.includes(role);

// Libellés des types d'event (enum "type" du modèle events)
export const TYPE_LABELS: Record<EventType, string> = {
  anniv: 'Anniv',
  mariage: 'Mariage',
  apero: 'Apéro',
  concert: 'Concert',
  autre: 'Autre',
};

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

// "il y a 5 min", "il y a 3 h", "il y a 2 j"
export const timeAgo = (iso: string) => {
  const min = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `il y a ${min} min`;
  if (min < 60 * 24) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} j`;
};
