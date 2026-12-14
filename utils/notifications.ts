const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export type Reply = 'accepted' | 'declined';
// Réponse à une demande de coorganisation
export type CoorganiserChoice = 'both' | 'guest' | 'decline';
export type Notification = {
  _id: string;
  type:
    | 'invitation'
    | 'joined'
    | 'reminder'
    | 'message'
    | 'coorganiserRequest'
    | 'organiserRequest'
    | 'organiserRequestAccepted'
    | 'organiserRequestDeclined';
  isRead: boolean;
  createdAt: string;
  sender: { firstname?: string; lastname?: string } | null;
  event: {
    _id: string;
    title: string;
    date?: string;
    visibility?: 'public' | 'private';
  } | null;
  participationStatus?: 'invited' | Reply | null;
  // Demande de coorganisation : encore en attente ? et mon rôle actuel (null : plus dans l'event)
  requestPending?: boolean;
  participantRole?: 'organiser' | 'coorganiser' | 'guest' | null;
  // Statut de l'invitation au moment de la demande de coorganisation :
  // 'accepted' → seulement « Coorganisateur » ou « Refuser d'être coorganisateur »
  // 'invited'  → message « déjà invité » + les 3 choix (la demande remplace l'invitation)
  statusBeforeRequest?: 'invited' | 'accepted' | null;
  // Date d'envoi de l'invitation sans réponse que la demande a remplacée
  invitedAt?: string | null;
  // Demande « devenir organisateur » en attente : l'organisateur transfère son rôle ou quitte l'event
  requestKind?: 'transfer' | 'leave' | null;
  // Refus de devenir organisateur : nombre de coorganisateurs restants (0 → en nommer un autre)
  otherCoorganisers?: number;
};

export async function request<T>(
  token: string | null,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  if (!BACKEND_URL?.trim()) throw new Error('Adresse du backend manquante.');
  if (!token) throw new Error('Connecte-toi pour voir tes notifications.');

  const response = await fetch(`${BACKEND_URL.trim().replace(/\/+$/, '')}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.result) {
    throw new Error(data?.error ?? `Action impossible (HTTP ${response.status}).`);
  }
  return data;
}
