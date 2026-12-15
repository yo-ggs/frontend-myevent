// Recherche pendant la saisie du lieu, avec deux services gratuits et sans clé :
// - l'IGN (data.geopf.fr, Base Adresse Nationale) pour les ADRESSES : la base officielle, avec tous
//   les numéros de rue (le même service que le backend pour les coordonnées) ;
// - Photon (photon.komoot.io), qui cherche dans OpenStreetMap, pour les LIEUX : bars, restos,
//   salles… que l'IGN ne connaît pas (« Le Comptoir général »). Mention « © OpenStreetMap » obligatoire.

// Une suggestion de la liste : une adresse (IGN) ou un lieu (Photon)
export type AddressSuggestion = {
  id: string;
  label: string; // texte complet, envoyé au backend (qui le transforme en coordonnées avec l'IGN)
  name: string; // ligne principale : la rue, ou le nom du lieu
  context: string; // ligne du dessous : code postal + ville (+ rue pour un lieu)
  kind?: 'address' | 'place'; // place : un lieu d'OpenStreetMap
};

type AddressFeature = {
  properties: { id?: string; label: string; name: string; postcode?: string; city?: string };
};

// Adresses de l'IGN
export async function searchAddresses(query: string): Promise<AddressSuggestion[]> {
  const url = `https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(query)}&limit=5&autocomplete=1`;
  const response = await globalThis.fetch(url);
  const data = await response.json();
  return (data.features ?? []).map((feature: AddressFeature) => ({
    id: String(feature.properties.id ?? feature.properties.label),
    label: feature.properties.label,
    name: feature.properties.name,
    context: [feature.properties.postcode, feature.properties.city].filter(Boolean).join(' '),
    kind: 'address',
  }));
}

type PlaceFeature = {
  properties: {
    osm_id?: number;
    osm_key?: string; // amenity (bar, restaurant…), leisure, tourism, shop…
    name?: string;
    housenumber?: string;
    street?: string;
    postcode?: string;
    city?: string;
    countrycode?: string;
  };
};

// Les établissements d'OpenStreetMap (pas les rues ni les villes : l'IGN s'en charge mieux)
const PLACE_KEYS = ['amenity', 'leisure', 'tourism', 'shop'];

// Les mots d'au moins 3 lettres, sans accents ni majuscules : « Comptoir Général » → comptoir, general
const words = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3);

// Lieux d'OpenStreetMap (Photon). On garde seulement :
// - les établissements en France, avec une rue (sinon le backend ne saurait pas où les placer) ;
// - dont le nom contient un mot tapé : en tapant une adresse, on ne veut pas les commerces de la rue.
export async function searchPlaces(query: string): Promise<AddressSuggestion[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=8&lang=fr`;
  const response = await globalThis.fetch(url);
  const data = await response.json();
  const typed = words(query);
  return (data.features ?? [])
    .map((feature: PlaceFeature) => feature.properties)
    .filter(
      (place: PlaceFeature['properties']) =>
        PLACE_KEYS.includes(place.osm_key ?? '') &&
        place.countrycode === 'FR' &&
        !!place.name &&
        !!place.street &&
        words(place.name).some((word) => typed.includes(word)),
    )
    .slice(0, 3)
    .map((place: PlaceFeature['properties']) => {
      const street = [place.housenumber, place.street].filter(Boolean).join(' ');
      const city = [place.postcode, place.city].filter(Boolean).join(' ');
      return {
        id: `osm-${place.osm_id ?? place.name}`,
        // Le nom, une virgule, puis l'adresse : le backend garde le nom et cherche l'adresse
        label: `${place.name}, ${street} ${city}`.trim(),
        name: place.name,
        context: [street, city].filter(Boolean).join(', '),
        kind: 'place',
      };
    });
}

// Les deux recherches en même temps : les lieux d'abord (un nom de bar tapé), puis les adresses.
// Un service en panne ne bloque pas l'autre.
export async function searchSuggestions(query: string): Promise<AddressSuggestion[]> {
  const [places, addresses] = await Promise.all([
    searchPlaces(query).catch(() => []),
    searchAddresses(query).catch(() => []),
  ]);
  return [...places, ...addresses];
}
