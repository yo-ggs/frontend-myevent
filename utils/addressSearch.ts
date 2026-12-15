// Recherche d'adresses pendant la saisie (service de l'IGN, le même que celui du backend pour les coordonnées).

// Une adresse proposée pendant la saisie
export type AddressSuggestion = {
  id: string;
  label: string; // adresse complète, envoyée au backend
  name: string; // rue (ligne principale)
  context: string; // code postal + ville
};

type AddressFeature = {
  properties: { id?: string; label: string; name: string; postcode?: string; city?: string };
};

export async function searchAddresses(query: string): Promise<AddressSuggestion[]> {
  const url = `https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(query)}&limit=5&autocomplete=1`;
  const response = await globalThis.fetch(url);
  const data = await response.json();
  return (data.features ?? []).map((feature: AddressFeature) => ({
    id: String(feature.properties.id ?? feature.properties.label),
    label: feature.properties.label,
    name: feature.properties.name,
    context: [feature.properties.postcode, feature.properties.city].filter(Boolean).join(' '),
  }));
}
