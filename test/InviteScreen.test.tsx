import { act, render, screen, fireEvent } from '@testing-library/react-native';
import { Alert, Share } from 'react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import Explosion from '../components/ui/Explosion';
import InviteScreen from '../screens/event/InviteScreen';

// L'explosion de confettis est remplacée par un faux dans jest.setup.js (elle se termine tout de suite).
// Vrai si elle a été affichée, avec (true) ou sans (false) le fond prune
const explosionShown = (withBackground: boolean) =>
  (Explosion as jest.Mock).mock.calls.some(
    ([props]) => props.visible && !!props.withBackground === withBackground,
  );

// ---------- Faux modules ----------

// Paramètres de l'écran (modifiables test par test)
let mockParams: object = {};
// Garde « liste non envoyée » (utils/useLeaveGuard) : le faux hook garde la fonction de confirmation
// quand une liste est en attente. Un retour (goBack, ou glissement du doigt) l'appelle alors au lieu de
// quitter ; « Quitter sans envoyer » reprend le retour avec navigation.dispatch.
const mockGuard: { current: ((e: { data: { action: object } }) => void) | null } = {
  current: null,
};
const mockSwipeBack = () => mockGuard.current?.({ data: { action: { type: 'GO_BACK' } } });
const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(() => mockSwipeBack()),
  dispatch: jest.fn(),
};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({ params: mockParams }),
  UNSTABLE_usePreventRemove: (prevent: boolean, callback: (e: object) => void) => {
    mockGuard.current = prevent ? callback : null;
  },
}));

// Faux presse-papiers
const mockSetString = jest.fn();
jest.mock('expo-clipboard', () => ({
  setStringAsync: (text: string) => mockSetString(text),
}));

const BOB = { _id: 'u-bob', firstname: 'Bob', lastname: 'Martin' };
const BEA = { _id: 'u-bea', firstname: 'Béa', lastname: 'Morel' };

// Fausses réponses du backend, selon l'URL appelée
const mockBackend = (
  inviteBody: object = { result: true, invited: [], alreadyParticipants: [] },
  users: object[] = [BOB, BEA],
  participants: object[] = [],
) =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const path = String(url);
    const body = path.includes('/users/search')
      ? { result: true, users }
      : path.endsWith('/participants')
        ? { result: true, participants }
        : inviteBody;
    return { ok: true, status: 200, json: async () => body } as Response;
  });

// ---------- Outils ----------

const renderScreen = async () => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: { value: { token: 'token-alice', email: 'alice@test.fr', photos: [], profile: null } },
    },
  });
  await render(
    <Provider store={store}>
      <InviteScreen />
    </Provider>,
  );
};

const search = async (text: string) => {
  await fireEvent.changeText(screen.getByPlaceholderText('Chercher un nom…'), text);
  await screen.findByText('Bob Martin'); // attend la fin de la recherche (300 ms)
};

// Les boutons avec icône ont l'icône dans leur nom : on les cherche avec une regex
const button = (name: RegExp) => screen.getByRole('button', { name });
const buttons = (name: RegExp) => screen.getAllByRole('button', { name });
const sendButton = () => button(/Envoyer les invitations/);

// Récupère l'appel à POST /events/evt1/invite
const inviteCall = () =>
  (globalThis.fetch as jest.Mock).mock.calls.find(([url]) =>
    String(url).endsWith('/events/evt1/invite'),
  );

// Récupère l'appel à GET /users/search (le 1er appel est maintenant GET /participants)
const searchCall = () =>
  (globalThis.fetch as jest.Mock).mock.calls.find(([url]) => String(url).includes('/users/search'));

beforeEach(() => {
  mockNavigation.navigate.mockClear();
  mockParams = {
    eventId: 'evt1',
    title: 'Rooftop d’hiver',
    visibility: 'private',
    inviteToken: 'tok123',
  };
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

// ---------- En-tête et lien d'invitation ----------

// Lien partagé : https vers la page /join du backend (cliquable partout), qui renvoie vers l'app.
// ?app = le lien vers l'app (dans les tests, createURL donne exp://test/--/<chemin>)
const INVITE_LINK = `http://backend.test/join/tok123?app=${encodeURIComponent('exp://test/--/event/tok123')}`;
const SHOWN_LINK = INVITE_LINK.replace('http://', ''); // le champ n'affiche pas le http(s)://

test('affiche le titre de l’event, sa visibilité et le lien d’invitation', async () => {
  mockBackend();
  await renderScreen();

  expect(screen.getByText('Rooftop d’hiver · privé')).toBeOnTheScreen();
  expect(screen.getByDisplayValue(SHOWN_LINK)).toBeOnTheScreen();
});

test('icône Copier → copie le lien complet', async () => {
  mockBackend();
  await renderScreen();

  await fireEvent.press(button(/Copier le lien/));

  expect(mockSetString).toHaveBeenCalledWith(INVITE_LINK);
  expect(await screen.findByRole('button', { name: 'Lien copié' })).toBeOnTheScreen();
  expect(screen.getByText('Lien copié')).toBeOnTheScreen(); // petite notif
});

test('appui sur le texte du lien → copie aussi le lien', async () => {
  mockBackend();
  await renderScreen();

  await fireEvent.press(screen.getByDisplayValue(SHOWN_LINK));

  expect(mockSetString).toHaveBeenCalledWith(INVITE_LINK);
});

test('Partager → ouvre le partage du téléphone avec le lien', async () => {
  mockBackend();
  const shareSpy = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  await renderScreen();

  await fireEvent.press(button(/Partager le lien/));

  expect(shareSpy).toHaveBeenCalledWith({
    message: `Rejoins « Rooftop d’hiver » sur myEvent : ${INVITE_LINK}`,
  });
});

// ---------- Recherche ----------

test('recherche : appelle /users/search avec le token et affiche les résultats', async () => {
  mockBackend();
  await renderScreen();

  await search('ma');

  expect(screen.getByText('Béa Morel')).toBeOnTheScreen();
  const [url, options] = searchCall();
  expect(String(url)).toMatch(/\/users\/search\?q=ma$/);
  expect(options?.headers).toMatchObject({ Authorization: 'Bearer token-alice' });
  expect(buttons(/Ajouter/)).toHaveLength(2);
});

test('dès la 1re lettre → appel au backend', async () => {
  mockBackend();
  await renderScreen();

  await search('b');

  expect(String(searchCall()[0])).toMatch(/\/users\/search\?q=b$/);
});

test('champ vide (ou seulement des espaces) → pas d’appel au backend', async () => {
  mockBackend();
  await renderScreen();

  await fireEvent.changeText(screen.getByPlaceholderText('Chercher un nom…'), '   ');
  await new Promise((r) => setTimeout(r, 400));

  expect(searchCall()).toBeUndefined();
});

test('affiche le prénom puis le nom', async () => {
  mockBackend();
  await renderScreen();

  await search('ma');

  expect(screen.getByText('Bob Martin')).toBeOnTheScreen(); // firstname: Bob, lastname: Martin
  expect(screen.queryByText('Martin Bob')).toBeNull();
});

test('10 résultats au maximum', async () => {
  const many = Array.from({ length: 12 }, (_, i) => ({
    _id: `u${i}`,
    firstname: 'Bob',
    lastname: `Martin${i}`,
  }));
  mockBackend(undefined, [BOB, ...many]);
  await renderScreen();

  await search('bo');

  expect(buttons(/Ajouter/)).toHaveLength(10);
});

// ---------- Liste d'invitation ----------

test('Ajouter → la personne passe dans la liste à envoyer et le bouton devient « Ajouté »', async () => {
  mockBackend();
  await renderScreen();
  await search('ma');

  expect(sendButton()).toBeDisabled();
  expect(screen.queryByText('Liste d’invitation à envoyer')).toBeNull();

  await fireEvent.press(buttons(/Ajouter/)[0]); // Bob

  expect(screen.getByText('Liste d’invitation à envoyer')).toBeOnTheScreen();
  expect(screen.getAllByText('Bob Martin')).toHaveLength(2); // résultat + liste à envoyer
  expect(button(/Ajouté/)).toBeOnTheScreen();
  expect(sendButton()).toBeEnabled();
});

test('Retirer (ou appui sur « Ajouté ») → la personne sort de la liste', async () => {
  mockBackend();
  await renderScreen();
  await search('ma');

  const [bob, bea] = buttons(/Ajouter/);
  await fireEvent.press(bob);
  await fireEvent.press(bea);
  expect(buttons(/Retirer/)).toHaveLength(2);

  await fireEvent.press(buttons(/Retirer/)[0]); // retire Bob
  expect(screen.getAllByText('Bob Martin')).toHaveLength(1);

  await fireEvent.press(button(/Ajouté/)); // retire Béa depuis la recherche
  expect(screen.queryByText('Liste d’invitation à envoyer')).toBeNull();
  expect(sendButton()).toBeDisabled();
});

// ---------- Envoi ----------

test('Envoyer → POST /events/:id/invite, liste et champ vidés, boutons « Invité » bloqués', async () => {
  mockBackend({ result: true, invited: ['u-bob', 'u-bea'], alreadyParticipants: [] });
  await renderScreen();
  await search('ma');

  const [bob, bea] = buttons(/Ajouter/);
  await fireEvent.press(bob);
  await fireEvent.press(bea);
  await fireEvent.press(sendButton());

  expect(await screen.findByText('2 invitations envoyées.')).toBeOnTheScreen();
  const [, options] = inviteCall();
  expect(options.method).toBe('POST');
  expect(options.headers.Authorization).toBe('Bearer token-alice');
  expect(JSON.parse(options.body)).toEqual({ userIds: ['u-bob', 'u-bea'] });

  expect(screen.queryByText('Liste d’invitation à envoyer')).toBeNull();
  expect(sendButton()).toBeDisabled();

  // le champ de recherche est vidé, les résultats disparaissent
  expect(screen.getByPlaceholderText('Chercher un nom…')).toHaveDisplayValue('');
  expect(screen.queryByText('Bob Martin')).toBeNull();

  // en recherchant à nouveau, les personnes invitées sont en « Invité »
  await search('ma');
  const invited = buttons(/Invité/);
  expect(invited).toHaveLength(2);
  invited.forEach((b) => expect(b).toBeDisabled());

  // confettis par-dessus l'écran, sans fond, puis retour sur la page de modif de l'event
  expect(explosionShown(false)).toBe(true);
  expect(mockNavigation.navigate).toHaveBeenCalledWith('MyEvent', { eventId: 'evt1' });
});

test('personne déjà participante → signalée et bloquée en « Invité »', async () => {
  mockBackend({ result: true, invited: [], alreadyParticipants: ['u-bob'] });
  await renderScreen();
  await search('ma');

  await fireEvent.press(buttons(/Ajouter/)[0]);
  await fireEvent.press(sendButton());

  expect(await screen.findByText('1 déjà invité(s).')).toBeOnTheScreen();
  await search('ma'); // le champ a été vidé : on recherche à nouveau
  expect(button(/Invité/)).toBeDisabled();
  expect(explosionShown(false)).toBe(false); // personne de nouveau : pas de confettis
  expect(mockNavigation.navigate).not.toHaveBeenCalled(); // on reste sur l'écran pour lire le message
});

test('à l’ouverture : les personnes déjà invitées en base sont en « Invité »', async () => {
  mockBackend(undefined, [BOB, BEA], [{ user: BOB, role: 'guest', status: 'invited' }]);
  await renderScreen();
  await search('ma');

  expect(String((globalThis.fetch as jest.Mock).mock.calls[0][0])).toMatch(
    /\/events\/evt1\/participants$/,
  );
  expect(button(/Invité/)).toBeDisabled();
  expect(buttons(/Ajouter/)).toHaveLength(1); // seule Béa reste à ajouter
});

test("le backend refuse (guest) → message d'erreur, la liste est gardée", async () => {
  mockBackend({
    result: false,
    error: "Seuls l'organisateur et les coorganisateurs peuvent inviter.",
  });
  await renderScreen();
  await search('ma');

  await fireEvent.press(buttons(/Ajouter/)[0]);
  await fireEvent.press(sendButton());

  expect(
    await screen.findByText("Seuls l'organisateur et les coorganisateurs peuvent inviter."),
  ).toBeOnTheScreen();
  expect(button(/Retirer/)).toBeOnTheScreen();
  expect(sendButton()).toBeEnabled();
});

// ---------- Terminé ----------

test('Terminé avec une liste vide → retour direct, sans alerte', async () => {
  mockBackend();
  const alertSpy = jest.spyOn(Alert, 'alert');
  await renderScreen();

  await fireEvent.press(button(/Terminé/));

  expect(alertSpy).not.toHaveBeenCalled();
  expect(mockNavigation.goBack).toHaveBeenCalled();
});

// Ajoute Bob et Béa à la liste, appuie sur Terminé et renvoie les boutons de l'alerte
const pressDoneWithUnsentList = async () => {
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await renderScreen();
  await search('ma');
  const [bob, bea] = buttons(/Ajouter/);
  await fireEvent.press(bob);
  await fireEvent.press(bea);

  await fireEvent.press(button(/Terminé/));

  expect(alertSpy).toHaveBeenCalledTimes(1);
  const [title, text, alertButtons] = alertSpy.mock.calls[0];
  return { title, text, alertButtons: alertButtons ?? [] };
};

test('Terminé avec une liste non envoyée → alerte, pas de retour', async () => {
  mockBackend();
  const { title, text, alertButtons } = await pressDoneWithUnsentList();

  expect(title).toBe('Invitations non envoyées');
  expect(text).toContain('2'); // nombre de personnes dans la liste
  expect(alertButtons.map((b) => b.text)).toEqual(['Revenir à la liste', 'Quitter sans envoyer']);
  expect(mockNavigation.dispatch).not.toHaveBeenCalled(); // on reste tant qu'on n'a pas choisi
});

test('glissement du doigt (retour) avec une liste non envoyée → même alerte', async () => {
  mockBackend();
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await renderScreen();
  await search('ma');
  await fireEvent.press(buttons(/Ajouter/)[0]);

  await act(async () => mockSwipeBack());

  expect(alertSpy).toHaveBeenCalledWith(
    'Invitations non envoyées',
    expect.any(String),
    expect.any(Array),
  );
  expect(mockNavigation.dispatch).not.toHaveBeenCalled();
});

test('alerte → « Revenir à la liste » : on reste, la liste est gardée', async () => {
  mockBackend();
  const { alertButtons } = await pressDoneWithUnsentList();

  await act(() => alertButtons[0].onPress?.());

  expect(mockNavigation.dispatch).not.toHaveBeenCalled();
  expect(buttons(/Retirer/)).toHaveLength(2);
  expect(sendButton()).toBeEnabled();
});

test('alerte → « Quitter sans envoyer » : retour, aucune invitation envoyée', async () => {
  mockBackend();
  const { alertButtons } = await pressDoneWithUnsentList();

  await act(() => alertButtons[1].onPress?.());

  expect(mockNavigation.dispatch).toHaveBeenCalledWith({ type: 'GO_BACK' });
  expect(inviteCall()).toBeUndefined();
});
