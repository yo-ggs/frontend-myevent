import { useEffect, useState } from 'react';
import type { UserLite } from '../types/event';
import { apiRequest } from './api';

const MAX_RESULTS = 10;

export function useUserSearch(query: string, token: string | null) {
  const [results, setResults] = useState<UserLite[]>([]);
  const [searchError, setSearchError] = useState<unknown>(null);

  useEffect(() => {
    const q = query.trim();
    setSearchError(null);
    if (!q) {
      setResults([]);
      return;
    }

    // Attendre la fin de la saisie et ignorer les réponses des recherches précédentes.
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await apiRequest<{ users: UserLite[] }>(
          '/users/search?q=' + encodeURIComponent(q),
          { token, fallback: 'Recherche impossible.' },
        );
        if (!cancelled) setResults(data.users.slice(0, MAX_RESULTS));
      } catch (error) {
        if (!cancelled) setSearchError(error);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, token]);

  return { results, searchError };
}
