export type ExploreOrigin = { latitude: number; longitude: number };

export type ExploreEvent = {
  _id: string;
  title: string;
  type: string;
  date?: string | null;
  format?: 'inPerson' | 'virtual';
  location?: { city?: string; coordinates?: [number, number] } | null;
  place?: string | null; // lieu en texte libre (« Chez moi »)
  distanceMeters?: number | null;
  participantsCount?: number;
};

export type ExploreCity = ExploreOrigin & { code: string; name: string; department: string };

export async function searchExploreCities(
  query: string,
  signal: AbortSignal,
): Promise<ExploreCity[]> {
  const params = new URLSearchParams({
    nom: query,
    fields: 'nom,centre,codeDepartement',
    boost: 'population',
    limit: '6',
  });
  const response = await fetch('https://geo.api.gouv.fr/communes?' + params.toString(), { signal });
  if (!response.ok) throw new Error('Impossible de rechercher des villes.');
  const cities: {
    code: string;
    nom: string;
    codeDepartement: string;
    centre?: { coordinates: [number, number] };
  }[] = await response.json();

  return cities.flatMap(({ code, nom, codeDepartement, centre }) => {
    if (!centre) return [];
    const [longitude, latitude] = centre.coordinates;
    return [{ code, name: nom, department: codeDepartement, longitude, latitude }];
  });
}

export function formatExploreDistance(meters: number) {
  const kilometers = meters / 1000;
  return Number(kilometers.toFixed(1)) + ' km';
}
