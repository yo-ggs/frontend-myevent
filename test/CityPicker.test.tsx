import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import CityPicker from '../components/explore/CityPicker';

// Fenêtre « Ville » d'Explorer. La recherche (geo.api.gouv.fr) est remplacée par un faux fetch.

const LYON = {
  code: '69123',
  nom: 'Lyon',
  codeDepartement: '69',
  departement: { nom: 'Rhône' },
  codesPostaux: ['69001', '69002'],
  centre: { coordinates: [4.84, 45.76] },
};
const LYONS = {
  code: '27378',
  nom: 'Lyons-la-Forêt',
  codeDepartement: '27',
  departement: { nom: 'Eure' },
  codesPostaux: ['27480'],
  centre: { coordinates: [1.48, 49.4] },
};

const mockCities = (cities: object[]) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => cities,
  } as Response);

const onSelect = jest.fn();
const onClose = jest.fn();

// selected : villes déjà choisies (cochées)
const renderPicker = async (selected: object[] = []) =>
  render(
    <CityPicker
      visible
      selected={selected as never}
      onSelect={onSelect}
      onClose={onClose}
    />,
  );

afterEach(() => {
  jest.restoreAllMocks();
  onSelect.mockClear();
  onClose.mockClear();
});

test('à l’ouverture : champ sélectionné, « Tape au moins 2 lettres », « Toutes les villes » cochée', async () => {
  await renderPicker();

  expect(screen.getByLabelText('Rechercher une ville').props.autoFocus).toBe(true);
  expect(screen.getByText('Tape au moins 2 lettres.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /Toutes les villes/, selected: true })).toBeOnTheScreen();
});

test('les villes s’affichent en lignes : nom + « code postal · département »', async () => {
  const spy = mockCities([LYON, LYONS]);
  await renderPicker();

  await fireEvent.changeText(screen.getByLabelText('Rechercher une ville'), 'Lyo');

  expect(await screen.findByText('69001 · Rhône')).toBeOnTheScreen();
  expect(screen.getByText('Lyon')).toBeOnTheScreen();
  expect(screen.getByText('27480 · Eure')).toBeOnTheScreen();
  // Le département et les codes postaux sont demandés au service
  expect(String(spy.mock.calls[0][0])).toContain('departement%2CcodesPostaux');
});

test('appui sur une ville → onSelect(ville) puis fermeture', async () => {
  mockCities([LYON]);
  await renderPicker();

  await fireEvent.changeText(screen.getByLabelText('Rechercher une ville'), 'Lyon');
  await fireEvent.press(await screen.findByRole('button', { name: 'Lyon, 69001 · Rhône' }));

  expect(onSelect).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'Lyon', departmentName: 'Rhône', postalCode: '69001' }),
  );
  expect(onClose).toHaveBeenCalled();
});

test('« Toutes les villes » → onSelect(null)', async () => {
  await renderPicker([{ code: '69123', name: 'Lyon' }]);

  await fireEvent.press(screen.getByRole('button', { name: /Toutes les villes/ }));

  expect(onSelect).toHaveBeenCalledWith(null);
});

test('ⓧ efface la saisie ; aucune ville → message', async () => {
  mockCities([]);
  await renderPicker();

  await fireEvent.changeText(screen.getByLabelText('Rechercher une ville'), 'Zzz');
  expect(await screen.findByText('Aucune ville trouvée.')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Effacer la recherche' }));
  expect(screen.getByLabelText('Rechercher une ville').props.value).toBe('');
  await waitFor(() => expect(screen.getByText('Tape au moins 2 lettres.')).toBeOnTheScreen());
});

test('service en panne → « Recherche de villes indisponible. »', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('réseau'));
  await renderPicker();

  await fireEvent.changeText(screen.getByLabelText('Rechercher une ville'), 'Lyon');

  expect(await screen.findByText('Recherche de villes indisponible.')).toBeOnTheScreen();
});
