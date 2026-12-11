const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export type Reply = 'accepted' | 'declined';
// Réponse à une demande de coorganisation
export type CoorganiserChoice = 'both' | 'guest' | 'decline';
export type Notification = {
  _id: string;
  type: 'invitation' | 'joined' | 'reminder' | 'message' | 'coorganiserRequest';
  isRead: boolean;
  createdAt: string;
  sender: { firstname?: string; lastname?: string } | null;
  event: { _id: string; title: string; date?: string } | null;
  participationStatus?: 'invited' | Reply | null;
  // Demande de coorganisation : encore en attente ? et mon rôle actuel (null : plus dans l'event)
  requestPending?: boolean;
  participantRole?: 'organiser' | 'coorganiser' | 'guest' | null;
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
