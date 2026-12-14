export type ExploreOrigin = { latitude: number; longitude: number };

export type ExploreEvent = {
  _id: string;
  title: string;
  type: string;
  date?: string | null;
  coverImage?: { url?: string | null } | null;
  format?: 'inPerson' | 'virtual';
  location?: { city?: string; coordinates?: [number, number] } | null;
  place?: string | null; // lieu en texte libre (« Chez moi »)
  distanceMeters?: number | null;
  participantsCount?: number;
};

export function isPastExploreEvent(event: ExploreEvent, now: number) {
  return Date.parse(event.date ?? '') <= now;
}

export type ExploreCity = ExploreOrigin & {
  code: string;
  name: string;
  department: string; // code du département (« 69 »)
  departmentName?: string; // « Rhône »
  postalCode?: string; // premier code postal de la commune (« 69001 »)
};

export async function searchExploreCities(
  query: string,
  signal: AbortSignal,
): Promise<ExploreCity[]> {
  const params = new URLSearchParams({
    nom: query,
    // departement et codesPostaux : pour afficher « 69001 · Rhône » sous le nom de la ville
    fields: 'nom,centre,codeDepartement,departement,codesPostaux',
    boost: 'population',
    limit: '8',
  });
  const response = await fetch('https://geo.api.gouv.fr/communes?' + params.toString(), { signal });
  if (!response.ok) throw new Error('Impossible de rechercher des villes.');
  const cities: {
    code: string;
    nom: string;
    codeDepartement: string;
    departement?: { nom: string };
    codesPostaux?: string[];
    centre?: { coordinates: [number, number] };
  }[] = await response.json();

  return cities.flatMap(({ code, nom, codeDepartement, departement, codesPostaux, centre }) => {
    if (!centre) return [];
    const [longitude, latitude] = centre.coordinates;
    return [
      {
        code,
        name: nom,
        department: codeDepartement,
        departmentName: departement?.nom,
        postalCode: codesPostaux?.[0],
        longitude,
        latitude,
      },
    ];
  });
}

// Plage de jours choisie dans Explorer (n'importe quelle heure dans chaque jour)
export type DateRange = { from: Date; to: Date };

// « 19/12/2026 » pour un seul jour, « 19/12 → 23/12 » pour une plage
export function formatDateRange({ from, to }: DateRange) {
  if (from.toDateString() === to.toDateString()) return from.toLocaleDateString('fr-FR');
  const short = (d: Date) => d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
  return short(from) + ' → ' + short(to);
}

// Critères de recherche Explorer, partagés par la liste et la carte
export type ExploreFilters = {
  query?: string;
  types?: string[]; // l'un de ces types
  cities?: ExploreCity[]; // l'une de ces villes
  dates?: DateRange[]; // l'une de ces plages de jours (from = to : un seul jour)
  origin?: ExploreOrigin | null; // ville choisie, sinon position de l'utilisateur
};

// Filtres actifs d'Explorer (types + villes + plages de dates) : 6 au plus
export const MAX_EXPLORE_FILTERS = 6;

// Paramètres de GET /events/explore : même recherche pour la liste et la carte
export function exploreParams({
  query = '',
  types = [],
  cities = [],
  dates = [],
  origin,
}: ExploreFilters) {
  const params = new URLSearchParams({ q: query.trim() });
  // paramètres répétés : type=concert&type=apero, city=Lyon&city=Paris
  types.forEach((type) => params.append('type', type));
  cities.forEach((city) => params.append('city', city.name));
  // une paire dateFrom / dateTo par plage : du premier jour à minuit au lendemain du dernier à minuit
  dates.forEach(({ from, to }) => {
    const start = new Date(from);
    start.setHours(0, 0, 0, 0);
    const end = new Date(to);
    end.setHours(0, 0, 0, 0);
    end.setDate(end.getDate() + 1);
    params.append('dateFrom', start.toISOString());
    params.append('dateTo', end.toISOString());
  });
  if (origin) {
    params.set('lat', String(origin.latitude));
    params.set('lng', String(origin.longitude));
  }
  return params.toString();
}

export function formatExploreDistance(meters: number) {
  // Moins de 1 km : en mètres, arrondi à la dizaine (« 800 m »). 995 m et plus s'arrondissent à « 1 km ».
  const roundedMeters = Math.round(meters / 10) * 10;
  if (roundedMeters < 1000) return roundedMeters + ' m';
  const kilometers = meters / 1000;
  // Virgule décimale, comme sur la maquette : « 1,8 km »
  return String(Number(kilometers.toFixed(1))).replace('.', ',') + ' km';
}
