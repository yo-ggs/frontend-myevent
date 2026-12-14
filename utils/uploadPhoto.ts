import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import type { Media } from '../types/event';
import { BACKEND_URL } from './api';

export async function uploadPhoto(uri: string, folder: string, token: string | null): Promise<Media> {
  const form = new FormData();
  form.append('file', new File(uri));
  form.append('folder', folder);

  const response = await expoFetch(BACKEND_URL + '/api/upload', {
    method: 'POST',
    headers: token ? { Authorization: 'Bearer ' + token } : undefined,
    body: form,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.result) {
    throw new Error(data?.error ?? 'Envoi de la photo impossible (HTTP ' + response.status + ').');
  }
  return data.media;
}
