// Appel au backend en JSON, avec le token si on en a un.
// Renvoie la réponse si { result: true }, sinon lance une erreur avec le message du backend.

export const BACKEND_URL = (process.env.EXPO_PUBLIC_BACKEND_URL ?? '').trim().replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export type ApiOptions = {
  signal?: AbortSignal;
  fallback?: string;
  token?: string | null;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown; // objet envoyé en JSON
};

export async function apiRequest<T>(
  path: string,
  { token, method = 'GET', body, signal, fallback }: ApiOptions = {},
): Promise<T> {
  if (!BACKEND_URL) throw new Error('Adresse du backend manquante (EXPO_PUBLIC_BACKEND_URL).');

  const response = await fetch(`${BACKEND_URL}${path}`, {
    method,
    signal,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // .catch : si le serveur renvoie autre chose que du JSON, on affiche quand même un message clair
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.result) {
    throw new ApiError(response.status, data?.error ?? fallback ?? `Erreur serveur (HTTP ${response.status}).`);
  }
  return data as T;
}
