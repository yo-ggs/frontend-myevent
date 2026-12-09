// Appel au backend en JSON, avec le token si on en a un.
// Renvoie la réponse si { result: true }, sinon lance une erreur avec le message du backend.

export const BACKEND_URL = (process.env.EXPO_PUBLIC_BACKEND_URL ?? '').trim().replace(/\/+$/, '');

type Options = {
  token?: string | null;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown; // objet envoyé en JSON
};

export async function apiRequest<T>(
  path: string,
  { token, method = 'GET', body }: Options = {},
): Promise<T> {
  if (!BACKEND_URL) throw new Error('Adresse du backend manquante (EXPO_PUBLIC_BACKEND_URL).');

  const response = await fetch(`${BACKEND_URL}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // .catch : si le serveur renvoie autre chose que du JSON, on affiche quand même un message clair
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.result) {
    throw new Error(data?.error ?? `Erreur serveur (HTTP ${response.status}).`);
  }
  return data as T;
}
