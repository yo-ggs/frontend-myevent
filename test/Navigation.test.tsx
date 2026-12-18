import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Alert, AppState } from 'react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import { BURST, CONFETTI } from '../components/ui/logoShapes';
import app from '../reducers/app';
import { StackNavigator } from '../App';

// Simule l'état rechargé par redux-persist au redémarrage de l'app
const renderWithState = async (token: string | null, onboardingDone: boolean) => {
  const store = configureStore({
    reducer: { user, app },
    preloadedState: {
      user: { value: { token, email: 'alice@test.fr', photos: [], profile: null } },
      app: { value: { onboardingDone, pendingInviteToken: null } },
    },
  });
  await render(
    <Provider store={store}>
      <StackNavigator />
    </Provider>,
  );
  return store;
};

test("token sauvegardé → reste connecté et ouvre l'Accueil", async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ result: true, notifications: [], events: [] }),
  } as Response);
  try {
    await renderWithState('abc123', true);
    expect(await screen.findByText('Salut !')).toBeOnTheScreen();
  } finally {
    fetchMock.mockRestore();
  }
});

test('token refusé par le back (expiré) → déconnecté, retour sur Explorer avec un message', async () => {
  // Le token sauvegardé a plus de 30 jours : le back répond 401 à toutes les routes protégées
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const expired = String(url).includes('/notifications') || String(url).includes('/users/');
    const body = expired ? { result: false, error: 'Non connecté.' } : { result: true, events: [] };
    return { ok: !expired, status: expired ? 401 : 200, json: async () => body } as Response;
  });
  const alertMock = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  try {
    const store = await renderWithState('ancien-token', true);

    // Explorer en visiteur : le bouton « Se connecter » est affiché
    expect(await screen.findByRole('button', { name: 'Se connecter' })).toBeOnTheScreen();
    expect(store.getState().user.value.token).toBeNull();
    expect(alertMock).toHaveBeenCalledWith('Session expirée', expect.any(String));
  } finally {
    fetchMock.mockRestore();
    alertMock.mockRestore();
  }
});

test('une autre erreur du back (500) ne déconnecte pas', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status: 500,
    json: async () => ({ result: false, error: 'Erreur serveur.' }),
  } as Response);
  try {
    const store = await renderWithState('abc123', true);

    expect(await screen.findByText('Salut !')).toBeOnTheScreen();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(store.getState().user.value.token).toBe('abc123');
  } finally {
    fetchMock.mockRestore();
  }
});

test('un visiteur peut rechercher des événements dans Explorer', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const query = new URL(String(url)).searchParams.get('q');
    const event = {
      _id: 'event-1', title: 'Concert jazz', type: 'concert',
      location: { city: 'Lyon', coordinates: [4.83, 45.76] },
      distanceMeters: 800, participantsCount: 2,
    };
    const events = query === 'jazz' ? [event] : [];
    return { ok: true, json: async () => ({ result: true, events }) } as Response;
  });

  try {
    await renderWithState(null, true);
    expect(await screen.findByText('Explorer')).toBeOnTheScreen();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Rechercher un événement'), 'jazz');
    expect(await screen.findByText('Concert jazz')).toBeOnTheScreen();
    // la carte de l'event est cliquable en entier (pas de bouton « Voir »)
    expect(screen.getByRole('button', { name: 'Concert jazz' })).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledWith(
      'http://backend.test/events/explore?q=jazz',
      expect.objectContaining({ headers: {} }),
    );
    expect(screen.getByText(/800 m.*2 participants/)).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Type' }));
    for (const name of ['Anniv', 'Mariage', 'Apéro', 'Concert', 'Autre']) {
      expect(await screen.findByRole('button', { name })).toBeOnTheScreen();
    }
    await user.press(screen.getByRole('button', { name: 'Concert' }));
    // le filtre choisi s'ajoute en pastille qu'on peut retirer
    expect(await screen.findByRole('button', { name: 'Concert ×' })).toBeOnTheScreen();
    expect(await screen.findByText('Concert jazz')).toBeOnTheScreen();
    // La carte reçoit les critères de la liste (type Concert, recherche « jazz »)
    await user.press(screen.getByRole('button', { name: 'Carte' }));
    expect(await screen.findByText('Concert · « jazz »')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Retour à la liste' }));
    expect(await screen.findByDisplayValue('jazz')).toBeOnTheScreen();
  } finally {
    fetchMock.mockRestore();
  }
});

test('pas de token, premier lancement → onboarding', async () => {
  await renderWithState(null, false);
  expect(await screen.findByText('Passer')).toBeOnTheScreen();
});

test('Notifs synchronise les lectures et ouvre l’événement associé', async () => {
  const notifications = [1, 2].map((id) => ({
    _id: String(id),
    type: 'reminder',
    isRead: false,
    createdAt: '2026-01-01T10:00:00Z',
    sender: null,
    event: { _id: String(id), title: 'Événement ' + id },
  }));
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
    if (options?.method === 'PUT' || options?.method === 'PATCH') {
      for (const notification of notifications) {
        if (
          (options.method === 'PATCH' && String(url).endsWith('/read-all')) ||
          (options.method === 'PUT' && String(url).endsWith('/' + notification._id + '/read'))
        ) {
          notification.isRead = true;
        }
        if (
          options.method === 'PATCH' &&
          String(url).endsWith('/' + notification._id + '/unread')
        ) {
          notification.isRead = false;
        }
      }
    }
    return {
      ok: true,
      json: async () => ({
        result: true,
        notifications: notifications.map((item) => ({ ...item })),
        publications: [],
        event: {
          _id: '1',
          title: 'Fiche de l’événement 1',
          type: 'concert',
          date: '2026-01-01T10:00:00Z',
          format: 'virtual',
          visibility: 'public',
          showGuestList: false,
          organiser: { _id: 'host', firstname: 'Sam', lastname: 'Test' },
        },
        myRole: 'guest',
        myStatus: 'accepted',
        participants: null,
        participantsCount: 1,
      }),
    } as Response;
  });

  try {
    await renderWithState('abc123', true);
    const user = userEvent.setup();
    await user.press(await screen.findByLabelText('Notifs, notifications non lues : 2'));
    expect(
      await screen.findByRole('button', { name: 'Nouvelles notifs', selected: true }),
    ).toBeOnTheScreen();
    await user.press(await screen.findByLabelText('Marquer comme vue : Rappel · Événement 1'));
    expect(await screen.findByLabelText('Notifs, notifications non lues : 1')).toBeOnTheScreen();
    await user.press(screen.getByText('Vues'));
    await user.press(await screen.findByLabelText('Marquer comme non lue : Rappel · Événement 1'));
    expect(await screen.findByLabelText('Notifs, notifications non lues : 2')).toBeOnTheScreen();
    expect(screen.queryByText('Rappel · Événement 1')).toBeNull();
    await user.press(screen.getByText('Nouvelles notifs'));
    expect(
      await screen.findByLabelText('Marquer comme vue : Rappel · Événement 1'),
    ).toBeOnTheScreen();
    await user.press(screen.getByText('Tout marquer vu'));
    expect(await screen.findByLabelText('Notifs')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/notifications non lues/)).toBeNull();
    await user.press(screen.getByText('Vues'));
    await user.press(await screen.findByLabelText('Ouvrir l’événement : Événement 1'));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('http://backend.test/events/1', expect.anything()),
    );
    expect((await screen.findAllByText('Fiche de l’événement 1')).length).toBeGreaterThan(0);
    expect(
      fetchMock.mock.calls.filter(([, options]) =>
        ['PUT', 'PATCH'].includes(options?.method ?? ''),
      ),
    ).toHaveLength(3);
  } finally {
    fetchMock.mockRestore();
  }
});

test('Accueil : un appui sur le petit logo lui fait jeter ses confettis, sans bloquer la page', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ result: true, notifications: [], events: [] }),
  } as Response);
  // Nombre de morceaux du logo : cornet + confettis, et les billes en plus pendant l'explosion
  const logoPieces = () => screen.getByRole('image', { name: 'myEvent' }).children.length;
  try {
    await renderWithState('abc123', true);
    await screen.findByText('Salut !');
    expect(logoPieces()).toBe(1 + CONFETTI.length);

    const user = userEvent.setup();
    await user.press(screen.getByRole('button', { name: 'Confettis' }));
    expect(logoPieces()).toBe(1 + CONFETTI.length + BURST.length); // les billes jaillissent

    // Pas de fenêtre par-dessus : les autres boutons de la page marchent toujours
    await user.press(screen.getByText('Rechercher un event'));
    expect(await screen.findByPlaceholderText(/Rechercher/)).toBeOnTheScreen();
  } finally {
    fetchMock.mockRestore();
  }
});

test('Accueil affiche tous les événements et les filtre par rôle', async () => {
  const events = [
    { _id: '1', title: 'Événement organisé', myRole: 'organiser', myStatus: 'accepted' },
    { _id: '2', title: 'Invitation en attente', myRole: 'guest', myStatus: 'invited' },
    { _id: '3', title: 'Invitation acceptée', myRole: 'coorganiser', myStatus: 'accepted' },
  ];
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ result: true, events, notifications: [] }),
  } as Response);

  try {
    await renderWithState('abc123', true);
    const user = userEvent.setup();
    expect(await screen.findByText('Invitation acceptée')).toBeOnTheScreen();
    expect(screen.getByText('Événement organisé')).toBeOnTheScreen();
    expect(screen.getByText('Invitation en attente')).toBeOnTheScreen();

    await user.press(screen.getByText('Je participe'));
    expect(screen.queryByText('Événement organisé')).toBeNull();
    expect(screen.getByText('Invitation en attente')).toBeOnTheScreen();
    expect(screen.getByText('Invitation acceptée')).toBeOnTheScreen();

    await user.press(screen.getByText('J’organise'));
    expect(screen.getByText('Événement organisé')).toBeOnTheScreen();
    expect(screen.queryByText('Invitation en attente')).toBeNull();
    expect(screen.queryByText('Invitation acceptée')).toBeNull();
  } finally {
    fetchMock.mockRestore();
  }
});

test('Accueil sépare les événements du jour et les archives par rôle', async () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  // Un event dont l'heure est passée part dans les archives (HomeScreen) : celui du jour est à 23 h 59
  const laterToday = new Date(today);
  laterToday.setHours(23, 59, 0, 0);
  const events = [
    {
      _id: 'today',
      title: 'Événement du jour',
      date: laterToday.toISOString(),
      myRole: 'organiser',
      myStatus: 'accepted',
    },
    {
      _id: 'host',
      title: 'Ancien événement organisé',
      date: yesterday.toISOString(),
      myRole: 'organiser',
      myStatus: 'accepted',
    },
    {
      _id: 'guest',
      title: 'Ancien événement accepté',
      date: yesterday.toISOString(),
      myRole: 'guest',
      myStatus: 'accepted',
    },
    {
      _id: 'pending',
      title: 'Ancienne invitation en attente',
      date: yesterday.toISOString(),
      myRole: 'guest',
      myStatus: 'invited',
    },
  ];
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ result: true, events, notifications: [] }),
  } as Response);

  try {
    await renderWithState('abc123', true);
    const user = userEvent.setup();
    // À venir : affiché dans la carte « prochain event » (compte à rebours) et dans la liste
    expect(await screen.findAllByText('Événement du jour')).toHaveLength(2);
    expect(screen.getByText('Tous mes events')).toBeOnTheScreen();
    expect(screen.queryByText('Ancien événement organisé')).toBeNull();

    await user.press(screen.getByLabelText('Ouvrir les archives'));
    expect(await screen.findByText('Ancien événement organisé')).toBeOnTheScreen();
    expect(screen.getByText('Terminé : j’ai organisé')).toBeOnTheScreen();
    expect(screen.queryByText('Ancien événement accepté')).toBeNull();

    await user.press(screen.getByText('J’ai participé'));
    expect(await screen.findByText('Ancien événement accepté')).toBeOnTheScreen();
    expect(screen.getByText('Terminé : j’ai participé')).toBeOnTheScreen();
    expect(screen.queryByText('Ancienne invitation en attente')).toBeNull();

    await user.press(screen.getByLabelText('Fermer les archives'));
    expect(screen.queryByText('Archives')).toBeNull();
    expect(screen.getAllByText('Événement du jour')).toHaveLength(2);
  } finally {
    fetchMock.mockRestore();
  }
});

test('Explorer vide la recherche après un changement d’onglet', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ result: true, events: [], notifications: [] }),
  } as Response);

  try {
    await renderWithState('abc123', true);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('tab', { name: 'Explorer' }));
    await user.type(await screen.findByLabelText('Rechercher un événement'), 'jazz');
    expect(screen.getByDisplayValue('jazz')).toBeOnTheScreen();
    await user.press(screen.getByRole('tab', { name: 'Accueil' }));
    await user.press(await screen.findByRole('tab', { name: 'Explorer' }));
    expect(await screen.findByLabelText('Rechercher un événement')).toHaveProp('value', '');
  } finally {
    fetchMock.mockRestore();
  }
});

// Bandeau des nouvelles notifs : la liste se recharge quand l'app revient au premier plan
// (et toutes les 30 s). On garde les écouteurs d'AppState pour simuler ce retour.
const invitation = {
  _id: 'n-new',
  type: 'invitation',
  isRead: false,
  createdAt: '2026-12-15T20:00:00Z',
  sender: { firstname: 'Sam', lastname: 'Laurent' },
  event: { _id: 'ev-1', title: 'Apéro' },
  participationStatus: 'invited',
};

const mockNotifications = (first: object[]) => {
  const list = { current: first };
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(
    async () =>
      ({
        ok: true,
        json: async () => ({ result: true, notifications: list.current, events: [] }),
      }) as Response,
  );
  const listeners: ((status: string) => void)[] = [];
  const appState = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    listeners.push(listener as (status: string) => void);
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  const backToApp = () => act(async () => listeners.forEach((listener) => listener('active')));
  const restore = () => {
    fetchMock.mockRestore();
    appState.mockRestore();
  };
  return { list, backToApp, restore };
};

test('une notif arrive pendant qu’on utilise l’app → bandeau en haut, un appui ouvre les notifs', async () => {
  const { list, backToApp, restore } = mockNotifications([]);
  try {
    await renderWithState('abc123', true);
    expect(await screen.findByText('Salut !')).toBeOnTheScreen();

    list.current = [invitation];
    await backToApp();
    const banner = await screen.findByRole('button', {
      name: 'Nouvelle notif : Sam Laurent t’invite à Apéro',
    });

    await userEvent.setup().press(banner);
    expect(
      await screen.findByRole('button', { name: 'Nouvelles notifs', selected: true }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Nouvelle notif :/ })).toBeNull();
  } finally {
    restore();
  }
});

test('les notifs déjà là à l’ouverture de l’app → pas de bandeau', async () => {
  const { backToApp, restore } = mockNotifications([invitation]);
  try {
    await renderWithState('abc123', true);
    expect(await screen.findByLabelText('Notifs, notifications non lues : 1')).toBeOnTheScreen();
    await backToApp(); // rechargée, mais rien de nouveau
    expect(screen.queryByRole('button', { name: /^Nouvelle notif :/ })).toBeNull();
  } finally {
    restore();
  }
});
