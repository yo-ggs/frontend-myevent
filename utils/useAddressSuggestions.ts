import { useEffect, useState } from 'react';
import { searchSuggestions, type AddressSuggestion } from './addressSearch';

// Une réponse tardive ne doit pas remplacer les suggestions de la saisie suivante.
export function useAddressSuggestions(text: string, enabled: boolean) {
  const query = enabled ? text.trim() : '';
  const [result, setResult] = useState<{ query: string; suggestions: AddressSuggestion[] } | null>(
    null,
  );

  useEffect(() => {
    if (query.length < 3) {
      setResult(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      // Lieux (OpenStreetMap) + adresses (IGN). Même si les services sont indisponibles,
      // la création accepte un lieu libre.
      const suggestions = await searchSuggestions(query).catch(() => []);
      if (!cancelled) setResult({ query, suggestions });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const searched = result?.query === query;
  return { suggestions: searched ? result.suggestions : [], searched };
}
