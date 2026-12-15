// Recherche du lieu : adresses de l'IGN + lieux d'OpenStreetMap (Photon).
// Les deux services sont remplacés par des faux (pas de réseau).
import { searchPlaces, searchSuggestions } from '../utils/addressSearch';

// Un lieu tel que Photon le renvoie
const place = (properties: object) => ({ properties: { countrycode: 'FR', ...properties } });
const COMPTOIR = place({
  osm_id: 1,
  osm_key: 'amenity',
  name: 'Le Comptoir général',
  housenumber: '80',
  street: 'Quai de Jemmapes',
  postcode: '75010',
  city: 'Paris',
});
const RIVOLI = {
  properties: {
    id: 'r1',
    label: '1 Rue de Rivoli 75001 Paris',
    name: '1 Rue de Rivoli',
    postcode: '75001',
    city: 'Paris',
  },
};

// Faux fetch : Photon et l'IGN répondent chacun avec leurs résultats (ou tombent en panne)
const mockServices = (photon: object[] | Error, ign: object[] | Error) =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const answer = String(input).includes('photon.komoot.io') ? photon : ign;
    if (answer instanceof Error) throw answer;
    return { json: async () => ({ features: answer }) } as Response;
  });

afterEach(() => jest.restoreAllMocks());

test('un bar → nom, adresse, et le texte envoyé au backend « nom, adresse »', async () => {
  mockServices([COMPTOIR], []);

  expect(await searchPlaces('comptoir general paris')).toEqual([
    {
      id: 'osm-1',
      label: 'Le Comptoir général, 80 Quai de Jemmapes 75010 Paris',
      name: 'Le Comptoir général',
      context: '80 Quai de Jemmapes, 75010 Paris',
      kind: 'place',
    },
  ]);
});

test('écarte les rues et villes, les lieux sans rue, hors de France, ou dont le nom n’a pas été tapé', async () => {
  mockServices(
    [
      place({ osm_key: 'highway', name: 'Comptoir', street: 'Rue du Comptoir' }), // une rue
      place({ osm_key: 'amenity', name: 'Comptoir du Sud', city: 'Paris' }), // pas de rue
      place({ osm_key: 'amenity', name: 'Comptoir', street: 'Rue X', countrycode: 'BE' }), // Belgique
      place({ osm_key: 'shop', name: 'Cartier', street: 'Rue de la Paix' }), // nom pas tapé
    ],
    [],
  );

  expect(await searchPlaces('comptoir rue de la paix')).toEqual([]);
});

test('searchSuggestions : les lieux d’abord, puis les adresses ; un service en panne ne bloque pas l’autre', async () => {
  mockServices([COMPTOIR], [RIVOLI]);
  expect((await searchSuggestions('comptoir')).map((s) => s.name)).toEqual([
    'Le Comptoir général',
    '1 Rue de Rivoli',
  ]);

  jest.restoreAllMocks();
  mockServices(new TypeError('Network request failed'), [RIVOLI]);
  expect((await searchSuggestions('comptoir')).map((s) => s.kind)).toEqual(['address']);
});
