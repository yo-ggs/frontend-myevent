import { act, render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert, AppState } from 'react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import app from '../reducers/app';
import ProfileScreen from '../screens/ProfileScreen';

// Fausse navigation : on vérifie seulement que l'écran l'appelle correctement.
// useFocusEffect devient un useEffect : il charge GET /users/me au montage, comme à l'arrivée sur l'onglet
const mockNavigation = {
  reset: jest.fn(),
  navigate: jest.fn(),
  goBack: jest.fn(),
};
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useNavigation: () => mockNavigation,
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
  };
});

// Fausse galerie photo
const mockPickImage = jest.fn();
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: () => mockPickImage(),
}));

// La photo part avec File (expo-file-system) : faux fichier qui garde son uri
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
  },
}));

// PUT /users/me/avatar passe par le fetch d'expo/fetch (formulaire avec fichier) : on le remplace par un faux
const mockExpoFetch = jest.fn();
jest.mock('expo/fetch', () => ({
  fetch: (...args: unknown[]) => mockExpoFetch(...args),
}));

// Faux backend : GET /users/me renvoie les compteurs passés en paramètre
function mockMe(body: object) {
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ result: true, ...body }),
  }) as jest.Mock;
}

// Utilisateur connecté (comme après un signin) : nom, email et avatar viennent de Redux
async function renderProfile() {
  const store = configureStore({
    reducer: { user, app },
    preloadedState: {
      user: {
        value: {
          token: 'abc123',
          email: 'sam.laurent@gmail.com',
          photos: [],
          profile: {
            id: '1',
            firstname: 'Sam',
            lastname: 'Laurent',
            email: 'sam.laurent@gmail.com',
          },
        },
      },
      app: { value: { onboardingDone: true, pendingInviteToken: null } },
    },
  });
  await render(
    <Provider store={store}>
      <ProfileScreen />
    </Provider>,
  );
  return store;
}

beforeEach(() => {
  mockMe({ stats: { created: 7, participations: 23 } });
});

afterEach(() => {
  jest.clearAllMocks();
});

test('affiche le nom et l’email du user connecté (depuis Redux)', async () => {
  await renderProfile();

  expect(await screen.findByText('Sam Laurent')).toBeTruthy();
  expect(screen.getByText('sam.laurent@gmail.com')).toBeTruthy();
});

test('affiche les compteurs renvoyés par GET /users/me, sur 2 chiffres', async () => {
  await renderProfile();

  expect(await screen.findByText('07')).toBeTruthy();
  expect(screen.getByText('23')).toBeTruthy();
  // L'appel part bien avec le token
  expect(globalThis.fetch).toHaveBeenCalledWith(
    'http://backend.test/users/me',
    expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer abc123' }),
    }),
  );
});

test('le back ne renvoie pas encore de stats → les compteurs restent à 00', async () => {
  mockMe({ user: { id: '1' } }); // réponse actuelle de GET /users/me, sans stats
  await renderProfile();

  expect(await screen.findAllByText('00')).toHaveLength(2);
});

test('Confidentialité → ouvre la page Confidentialité', async () => {
  await renderProfile();

  await fireEvent.press(screen.getByRole('button', { name: /Confidentialité/ }));

  expect(mockNavigation.navigate).toHaveBeenCalledWith('Privacy');
});

test('Revoir les explications → les bulles d’aide reviendront sur chaque écran', async () => {
  const store = await renderProfile();
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

  await fireEvent.press(screen.getByRole('button', { name: /Revoir les explications/ }));

  expect(store.getState().app.value.tipsSeen).toEqual([]);
  expect(alertSpy).toHaveBeenCalledWith('C’est noté', expect.any(String));
});

// Se déconnecter ouvre une alerte de confirmation : on récupère ses boutons pour appuyer dessus
async function pressLogoutAndGetAlertButtons() {
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  // Regex : le nom du bouton contient aussi le caractère de l'icône (voir docs/architecture.md)
  await fireEvent.press(screen.getByRole('button', { name: /Se déconnecter/ }));
  expect(alertSpy).toHaveBeenCalledWith('Se déconnecter', expect.any(String), expect.any(Array));
  const buttons = alertSpy.mock.calls[0][2] as { text: string; onPress?: () => void }[];
  alertSpy.mockRestore();
  return buttons;
}

test('Se déconnecter → demande confirmation, sans déconnecter tout de suite', async () => {
  const store = await renderProfile();

  const buttons = await pressLogoutAndGetAlertButtons();

  expect(buttons.map((button) => button.text)).toEqual(['Annuler', 'Se déconnecter']);
  expect(store.getState().user.value.token).toBe('abc123');
  expect(mockNavigation.reset).not.toHaveBeenCalled();
});

test('Se déconnecter → confirmé : efface le token et renvoie vers Explorer', async () => {
  const store = await renderProfile();

  const buttons = await pressLogoutAndGetAlertButtons();
  await act(async () => buttons.find((button) => button.text === 'Se déconnecter')?.onPress?.());

  // Sans token, App.tsx ouvrira Explorer au prochain lancement
  expect(store.getState().user.value.token).toBeNull();
  expect(store.getState().app.value.onboardingDone).toBe(true); // l'onboarding n'est pas remis
  expect(mockNavigation.reset).toHaveBeenCalledWith({
    index: 0,
    routes: [{ name: 'Explore' }],
  });
  // Le back est prévenu pour invalider l'ancien token
  expect(globalThis.fetch).toHaveBeenCalledWith(
    'http://backend.test/users/signout',
    expect.objectContaining({ method: 'POST' }),
  );
});

test('Se déconnecter → Annuler : on reste connecté et le back n’est pas appelé', async () => {
  const store = await renderProfile();

  const buttons = await pressLogoutAndGetAlertButtons();
  // Annuler n'a pas d'onPress : l'alerte se ferme simplement
  expect(buttons.find((button) => button.text === 'Annuler')?.onPress).toBeUndefined();

  expect(store.getState().user.value.token).toBe('abc123');
  expect(globalThis.fetch).not.toHaveBeenCalledWith(
    'http://backend.test/users/signout',
    expect.anything(),
  );
});

// Faux backend : GET /users/me renvoie les compteurs, PUT /users/me renvoie la réponse passée en paramètre
function mockPutMe(putResponse: { ok: boolean; status: number; body: object }) {
  globalThis.fetch = jest
    .fn()
    .mockImplementation(async (_url: string, options: { method: string }) =>
      options.method === 'PUT'
        ? {
            ok: putResponse.ok,
            status: putResponse.status,
            json: async () => putResponse.body,
          }
        : {
            ok: true,
            status: 200,
            json: async () => ({
              result: true,
              stats: { created: 0, participations: 0 },
            }),
          },
    ) as jest.Mock;
}

test('Modifier → ouvre la modale pré-remplie avec le prénom et le nom', async () => {
  await renderProfile();

  await fireEvent.press(screen.getByRole('button', { name: /^Modifier$/ }));

  expect(screen.getByText('Modifier mon profil')).toBeTruthy();
  expect(screen.getByPlaceholderText('Prénom').props.value).toBe('Sam');
  expect(screen.getByPlaceholderText('Nom').props.value).toBe('Laurent');
});

test('Modifier → Confirmer envoie PUT /users/me et met à jour le nom affiché', async () => {
  mockPutMe({
    ok: true,
    status: 200,
    body: {
      result: true,
      user: {
        id: '1',
        firstname: 'Samia',
        lastname: 'Durand',
        email: 'sam.laurent@gmail.com',
      },
    },
  });
  const store = await renderProfile();

  await fireEvent.press(screen.getByRole('button', { name: /^Modifier$/ }));
  await fireEvent.changeText(screen.getByPlaceholderText('Prénom'), 'Samia');
  await fireEvent.changeText(screen.getByPlaceholderText('Nom'), 'Durand');
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  expect(globalThis.fetch).toHaveBeenCalledWith(
    'http://backend.test/users/me',
    expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ firstname: 'Samia', lastname: 'Durand' }),
    }),
  );
  expect(await screen.findByText('Samia Durand')).toBeTruthy();
  expect(store.getState().user.value.profile?.firstname).toBe('Samia');
});

test('Modifier → erreur du back : le message s’affiche et le nom ne change pas', async () => {
  mockPutMe({
    ok: false,
    status: 400,
    body: { result: false, error: 'Prénom et nom obligatoires.' },
  });
  const store = await renderProfile();

  await fireEvent.press(screen.getByRole('button', { name: /^Modifier$/ }));
  await fireEvent.changeText(screen.getByPlaceholderText('Prénom'), '');
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  expect(await screen.findByText('Prénom et nom obligatoires.')).toBeTruthy();
  expect(store.getState().user.value.profile?.firstname).toBe('Sam');
});

test('Modifier → Annuler ferme la modale sans appeler le back', async () => {
  await renderProfile();

  await fireEvent.press(screen.getByRole('button', { name: /^Modifier$/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Annuler/ }));

  expect(screen.queryByText('Modifier mon profil')).toBeNull();
  expect(globalThis.fetch).not.toHaveBeenCalledWith(
    'http://backend.test/users/me',
    expect.objectContaining({ method: 'PUT' }),
  );
});

// --- Photo de profil (PUT /users/me/avatar) ---

const newAvatar = {
  url: 'https://res.cloudinary.com/demo/nouvelle.jpg',
  publicId: 'myevent/nouvelle',
};

// PUT /users/me (prénom, nom) répond toujours OK
const okPutMe = () =>
  mockPutMe({
    ok: true,
    status: 200,
    body: {
      result: true,
      user: {
        id: '1',
        firstname: 'Sam',
        lastname: 'Laurent',
        email: 'sam.laurent@gmail.com',
      },
    },
  });

// Réponse de PUT /users/me/avatar
const mockAvatarResponse = (status: number, body: object) =>
  mockExpoFetch.mockResolvedValue({
    ok: status === 200,
    status,
    json: async () => body,
  });

const pickPhoto = () =>
  mockPickImage.mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///avatar.jpg' }],
  });

// Champs du formulaire envoyé à PUT /users/me/avatar
const sentAvatarFields = () => {
  const body = mockExpoFetch.mock.calls[0][1].body;
  const entries =
    typeof body.getParts === 'function'
      ? body.getParts().map((part: any) => [part.fieldName, part]) // FormData de React Native
      : Array.from(body.entries());
  return Object.fromEntries(entries);
};

test('Changer la photo puis Confirmer → envoie la photo à PUT /users/me/avatar et met à jour Redux', async () => {
  okPutMe();
  pickPhoto();
  mockAvatarResponse(200, {
    result: true,
    user: {
      id: '1',
      firstname: 'Sam',
      lastname: 'Laurent',
      email: 'sam.laurent@gmail.com',
      avatar: newAvatar,
    },
  });
  const store = await renderProfile();

  await fireEvent.press(screen.getByRole('button', { name: /^Modifier$/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Changer la photo/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  await waitFor(() => expect(store.getState().user.value.profile?.avatar).toEqual(newAvatar));
  expect(mockExpoFetch).toHaveBeenCalledWith(
    'http://backend.test/users/me/avatar',
    expect.objectContaining({
      method: 'PUT',
      headers: { Authorization: 'Bearer abc123' },
    }),
  );
  expect(sentAvatarFields().photo).toBeDefined(); // même nom de champ qu'à l'inscription
  expect(screen.queryByText('Modifier mon profil')).toBeNull(); // la modale se ferme
});

test('Confirmer sans changer la photo → aucun envoi de photo', async () => {
  okPutMe();
  await renderProfile();

  await fireEvent.press(screen.getByRole('button', { name: /^Modifier$/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  await waitFor(() => expect(screen.queryByText('Modifier mon profil')).toBeNull());
  expect(mockExpoFetch).not.toHaveBeenCalled();
});

test('galerie fermée sans choisir → Confirmer n’envoie aucune photo', async () => {
  okPutMe();
  mockPickImage.mockResolvedValue({ canceled: true, assets: null });
  await renderProfile();

  await fireEvent.press(screen.getByRole('button', { name: /^Modifier$/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Changer la photo/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  await waitFor(() => expect(screen.queryByText('Modifier mon profil')).toBeNull());
  expect(mockExpoFetch).not.toHaveBeenCalled();
});

test('photo choisie puis Annuler → rien n’est envoyé, et la photo est oubliée à la réouverture', async () => {
  okPutMe();
  pickPhoto();
  await renderProfile();

  await fireEvent.press(screen.getByRole('button', { name: /^Modifier$/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Changer la photo/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Annuler/ }));
  expect(mockExpoFetch).not.toHaveBeenCalled();

  // on rouvre et on confirme sans rechoisir : l'ancienne sélection ne part pas
  await fireEvent.press(screen.getByRole('button', { name: /^Modifier$/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  await waitFor(() => expect(screen.queryByText('Modifier mon profil')).toBeNull());
  expect(mockExpoFetch).not.toHaveBeenCalled();
});

test('le back refuse la photo → message dans la modale, qui reste ouverte', async () => {
  okPutMe();
  pickPhoto();
  mockAvatarResponse(400, {
    result: false,
    error: 'Une image est obligatoire.',
  });
  const store = await renderProfile();

  await fireEvent.press(screen.getByRole('button', { name: /^Modifier$/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Changer la photo/ }));
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  expect(await screen.findByText('Une image est obligatoire.')).toBeTruthy();
  expect(screen.getByText('Modifier mon profil')).toBeTruthy();
  expect(store.getState().user.value.profile?.avatar).toBeUndefined();
});

// --- Mot de passe (PUT /users/me/password) ---

const openPasswordModal = () =>
  fireEvent.press(screen.getByRole('button', { name: /Modifier mon mot de passe/ }));

const fillPasswords = async (current: string, next: string, confirm: string) => {
  await fireEvent.changeText(screen.getByPlaceholderText('Mot de passe actuel'), current);
  await fireEvent.changeText(screen.getByPlaceholderText('Nouveau mot de passe'), next);
  await fireEvent.changeText(
    screen.getByPlaceholderText('Confirmer le nouveau mot de passe'),
    confirm,
  );
};

// Y a-t-il eu un appel à PUT /users/me/password ?
const passwordCalls = () =>
  (globalThis.fetch as jest.Mock).mock.calls.filter(([url]) =>
    String(url).endsWith('/users/me/password'),
  );

test('Modifier mon mot de passe → ouvre la modale avec 3 champs vides et masqués', async () => {
  await renderProfile();

  await openPasswordModal();

  // le titre reprend le texte du bouton : on vérifie les champs plutôt que le titre
  for (const placeholder of [
    'Mot de passe actuel',
    'Nouveau mot de passe',
    'Confirmer le nouveau mot de passe',
  ]) {
    const field = screen.getByPlaceholderText(placeholder);
    expect(field.props.value).toBe('');
    expect(field.props.secureTextEntry).toBe(true);
  }
});

test('mot de passe → Confirmer envoie PUT /users/me/password, ferme la modale et affiche une confirmation', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockPutMe({ ok: true, status: 200, body: { result: true } });
  await renderProfile();

  await openPasswordModal();
  await fillPasswords('ancien-mdp', 'nouveau-mdp', 'nouveau-mdp');
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  await waitFor(() =>
    expect(alertSpy).toHaveBeenCalledWith('Mot de passe modifié', expect.any(String)),
  );
  expect(globalThis.fetch).toHaveBeenCalledWith(
    'http://backend.test/users/me/password',
    expect.objectContaining({
      method: 'PUT',
      // la confirmation n'est pas envoyée au back
      body: JSON.stringify({ currentPassword: 'ancien-mdp', newPassword: 'nouveau-mdp' }),
    }),
  );
  expect(screen.queryByPlaceholderText('Mot de passe actuel')).toBeNull(); // modale fermée
  alertSpy.mockRestore();
});

test('mot de passe → confirmation différente : message, et rien n’est envoyé au back', async () => {
  mockPutMe({ ok: true, status: 200, body: { result: true } });
  await renderProfile();

  await openPasswordModal();
  await fillPasswords('ancien-mdp', 'nouveau-mdp', 'nouveau-mdpp');
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  expect(
    await screen.findByText('Les deux nouveaux mots de passe ne sont pas identiques.'),
  ).toBeTruthy();
  expect(passwordCalls()).toHaveLength(0);
});

test('mot de passe → mauvais mot de passe actuel : message du back, la modale reste ouverte', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockPutMe({
    ok: false,
    status: 403,
    body: { result: false, error: 'Mot de passe actuel incorrect.' },
  });
  await renderProfile();

  await openPasswordModal();
  await fillPasswords('mauvais-mdp', 'nouveau-mdp', 'nouveau-mdp');
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  expect(await screen.findByText('Mot de passe actuel incorrect.')).toBeTruthy();
  expect(screen.getByPlaceholderText('Mot de passe actuel')).toBeTruthy();
  expect(alertSpy).not.toHaveBeenCalled();
  alertSpy.mockRestore();
});

test('mot de passe → Annuler n’envoie rien, et les champs sont vidés à la réouverture', async () => {
  await renderProfile();

  await openPasswordModal();
  await fillPasswords('ancien-mdp', 'nouveau-mdp', 'nouveau-mdp');
  await fireEvent.press(screen.getByRole('button', { name: /Annuler/ }));

  expect(screen.queryByPlaceholderText('Mot de passe actuel')).toBeNull();
  expect(passwordCalls()).toHaveLength(0);

  await openPasswordModal();
  expect(screen.getByPlaceholderText('Mot de passe actuel').props.value).toBe('');
  expect(screen.getByPlaceholderText('Nouveau mot de passe').props.value).toBe('');
});

// --- Adresse email (PUT /users/me/email) ---

// Faux backend : GET /users/me renvoie `me`, PUT /users/me/email renvoie `put`
function mockEmailBackend(
  me: object,
  put: { ok: boolean; status: number; body: object } = { ok: true, status: 200, body: {} },
) {
  globalThis.fetch = jest
    .fn()
    .mockImplementation(async (_url: string, options: { method: string }) =>
      options.method === 'PUT'
        ? { ok: put.ok, status: put.status, json: async () => put.body }
        : {
            ok: true,
            status: 200,
            json: async () => ({ result: true, stats: { created: 0, participations: 0 }, ...me }),
          },
    ) as jest.Mock;
}

const openEmailModal = () =>
  fireEvent.press(screen.getByRole('button', { name: /Modifier mon adresse email/ }));

const pendingMessage = /Un lien a été envoyé à nouvelle@test.fr/;

test('demande en cours (pendingEmail renvoyé par GET /users/me) → rappel en haut de la modale', async () => {
  mockEmailBackend({ user: { email: 'sam.laurent@gmail.com', pendingEmail: 'nouvelle@test.fr' } });
  await renderProfile();
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());

  await openEmailModal();

  expect(await screen.findByText(pendingMessage)).toBeTruthy();
  // on peut quand même saisir une autre adresse
  expect(screen.getByPlaceholderText('Nouvelle adresse email').props.value).toBe('');
});

test('pas de demande en cours → pas de rappel dans la modale', async () => {
  mockEmailBackend({ user: { email: 'sam.laurent@gmail.com' } });
  await renderProfile();
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());

  await openEmailModal();

  expect(screen.getByPlaceholderText('Nouvelle adresse email')).toBeTruthy();
  expect(screen.queryByText(/Un lien a été envoyé/)).toBeNull();
});

test('lien validé entre-temps → GET /users/me renvoie la nouvelle adresse, Redux et l’écran sont mis à jour', async () => {
  mockEmailBackend({ user: { email: 'nouvelle@test.fr' } });
  const store = await renderProfile();

  expect(await screen.findByText('nouvelle@test.fr')).toBeTruthy();
  expect(store.getState().user.value.profile?.email).toBe('nouvelle@test.fr');
});

test('email → Confirmer envoie PUT /users/me/email, affiche le message et ferme la modale', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockEmailBackend(
    { user: { email: 'sam.laurent@gmail.com' } },
    { ok: true, status: 200, body: { result: true, pendingEmail: 'nouvelle@test.fr' } },
  );
  const store = await renderProfile();

  await openEmailModal();
  await fireEvent.changeText(
    screen.getByPlaceholderText('Nouvelle adresse email'),
    'nouvelle@test.fr',
  );
  await fireEvent.changeText(screen.getByPlaceholderText('Mot de passe'), 'motdepasse');
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  await waitFor(() =>
    expect(alertSpy).toHaveBeenCalledWith(
      'Vérifie ta boîte mail',
      expect.stringMatching(pendingMessage),
    ),
  );
  expect(globalThis.fetch).toHaveBeenCalledWith(
    'http://backend.test/users/me/email',
    expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ newEmail: 'nouvelle@test.fr', password: 'motdepasse' }),
    }),
  );
  expect(screen.queryByPlaceholderText('Nouvelle adresse email')).toBeNull(); // modale fermée
  // l'adresse ne change qu'au clic sur le lien
  expect(store.getState().user.value.profile?.email).toBe('sam.laurent@gmail.com');

  // à la réouverture, la demande en cours est rappelée
  await openEmailModal();
  expect(screen.getByText(pendingMessage)).toBeTruthy();
  alertSpy.mockRestore();
});

test('email → adresse déjà utilisée : message du back, la modale reste ouverte', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockEmailBackend(
    { user: { email: 'sam.laurent@gmail.com' } },
    { ok: false, status: 409, body: { result: false, error: 'Cet email est déjà utilisé.' } },
  );
  await renderProfile();

  await openEmailModal();
  await fireEvent.changeText(screen.getByPlaceholderText('Nouvelle adresse email'), 'bob@test.fr');
  await fireEvent.changeText(screen.getByPlaceholderText('Mot de passe'), 'motdepasse');
  await fireEvent.press(screen.getByRole('button', { name: /Confirmer/ }));

  expect(await screen.findByText('Cet email est déjà utilisé.')).toBeTruthy();
  expect(screen.getByPlaceholderText('Nouvelle adresse email')).toBeTruthy();
  expect(alertSpy).not.toHaveBeenCalled();
  alertSpy.mockRestore();
});

test('email → Annuler n’envoie rien', async () => {
  mockEmailBackend({ user: { email: 'sam.laurent@gmail.com' } });
  await renderProfile();

  await openEmailModal();
  await fireEvent.changeText(
    screen.getByPlaceholderText('Nouvelle adresse email'),
    'nouvelle@test.fr',
  );
  await fireEvent.press(screen.getByRole('button', { name: /Annuler/ }));

  expect(screen.queryByPlaceholderText('Nouvelle adresse email')).toBeNull();
  expect(globalThis.fetch).not.toHaveBeenCalledWith(
    'http://backend.test/users/me/email',
    expect.anything(),
  );
});

// --- Rechargement au retour dans l'app (AppState) ---

test('retour dans l’app après avoir validé le lien → la nouvelle adresse s’affiche sans relancer l’app', async () => {
  // On capture la fonction que l'écran donne à AppState, pour simuler le retour dans l'app
  let onAppStateChange: (status: string) => void = () => {};
  // AppState est déjà un faux de React Native : mockImplementationOnce ne remplace que le prochain appel,
  // sans casser le faux pour les tests suivants (mockRestore lui ferait renvoyer undefined)
  jest.mocked(AppState.addEventListener).mockImplementationOnce((_type, listener) => {
    onAppStateChange = listener as (status: string) => void;
    return { remove: jest.fn() } as any;
  });
  // 1er appel : demande en cours, adresse inchangée
  mockEmailBackend({ user: { email: 'sam.laurent@gmail.com', pendingEmail: 'nouvelle@test.fr' } });
  const store = await renderProfile();
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(1));

  // l'utilisateur clique sur le lien dans sa boîte mail, puis revient dans MyEvent
  mockEmailBackend({ user: { email: 'nouvelle@test.fr' } });
  await act(async () => onAppStateChange('active'));

  expect(await screen.findByText('nouvelle@test.fr')).toBeTruthy();
  expect(store.getState().user.value.profile?.email).toBe('nouvelle@test.fr');
});

test('l’app passe en arrière-plan → pas de rechargement', async () => {
  let onAppStateChange: (status: string) => void = () => {};
  // AppState est déjà un faux de React Native : mockImplementationOnce ne remplace que le prochain appel,
  // sans casser le faux pour les tests suivants (mockRestore lui ferait renvoyer undefined)
  jest.mocked(AppState.addEventListener).mockImplementationOnce((_type, listener) => {
    onAppStateChange = listener as (status: string) => void;
    return { remove: jest.fn() } as any;
  });
  mockEmailBackend({ user: { email: 'sam.laurent@gmail.com' } });
  await renderProfile();
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(1));

  await act(async () => onAppStateChange('background'));

  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});

// --- Modale « Supprimer mon compte » ---

// Faux backend : GET /users/me renvoie les compteurs, DELETE /users/me la réponse passée en paramètre
function mockDeleteMe(deleteResponse: { ok: boolean; status: number; body: object }) {
  globalThis.fetch = jest
    .fn()
    .mockImplementation(async (_url: string, options: { method: string }) =>
      options.method === 'DELETE'
        ? {
            ok: deleteResponse.ok,
            status: deleteResponse.status,
            json: async () => deleteResponse.body,
          }
        : {
            ok: true,
            status: 200,
            json: async () => ({ result: true, stats: { created: 0, participations: 0 } }),
          },
    ) as jest.Mock;
}

const openDeleteModal = () =>
  fireEvent.press(screen.getByRole('button', { name: /Supprimer mon compte/ }));

// Le bouton de la modale s'appelle seulement « Supprimer »
const pressDelete = () => fireEvent.press(screen.getByRole('button', { name: /^Supprimer$/ }));

// Y a-t-il eu un appel à DELETE /users/me ?
const deleteCalls = () =>
  (globalThis.fetch as jest.Mock).mock.calls.filter(([, options]) => options?.method === 'DELETE');

test('Supprimer mon compte → modale avec l’avertissement et un mot de passe vide et masqué', async () => {
  await renderProfile();

  await openDeleteModal();

  expect(screen.getByText(/les events que tu organises/)).toBeTruthy();
  const field = screen.getByPlaceholderText('Mot de passe');
  expect(field.props.value).toBe('');
  expect(field.props.secureTextEntry).toBe(true);
});

test('suppression → envoie DELETE /users/me avec le mot de passe, déconnecte et renvoie vers Explorer', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockDeleteMe({ ok: true, status: 200, body: { result: true } });
  const store = await renderProfile();

  await openDeleteModal();
  await fireEvent.changeText(screen.getByPlaceholderText('Mot de passe'), 'mon-mdp');
  await pressDelete();

  await waitFor(() =>
    expect(mockNavigation.reset).toHaveBeenCalledWith({
      index: 0,
      routes: [{ name: 'Explore' }],
    }),
  );
  expect(globalThis.fetch).toHaveBeenCalledWith(
    'http://backend.test/users/me',
    expect.objectContaining({
      method: 'DELETE',
      body: JSON.stringify({ password: 'mon-mdp' }),
      headers: expect.objectContaining({ Authorization: 'Bearer abc123' }),
    }),
  );
  expect(store.getState().user.value.token).toBeNull(); // déconnecté
  expect(alertSpy).toHaveBeenCalledWith('Compte supprimé', expect.any(String));
  // pas de signout : le compte n'existe plus, son token non plus
  expect(globalThis.fetch).not.toHaveBeenCalledWith(
    'http://backend.test/users/signout',
    expect.anything(),
  );
  alertSpy.mockRestore();
});

test('suppression → mauvais mot de passe : message du back, la modale reste ouverte et on reste connecté', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockDeleteMe({
    ok: false,
    status: 403,
    body: { result: false, error: 'Mot de passe incorrect.' },
  });
  const store = await renderProfile();

  await openDeleteModal();
  await fireEvent.changeText(screen.getByPlaceholderText('Mot de passe'), 'mauvais-mdp');
  await pressDelete();

  expect(await screen.findByText('Mot de passe incorrect.')).toBeTruthy();
  expect(screen.getByPlaceholderText('Mot de passe')).toBeTruthy();
  expect(store.getState().user.value.token).toBe('abc123');
  expect(mockNavigation.reset).not.toHaveBeenCalled();
  expect(alertSpy).not.toHaveBeenCalled();
  alertSpy.mockRestore();
});

test('suppression → Annuler n’envoie rien, et le mot de passe est vidé à la réouverture', async () => {
  mockDeleteMe({ ok: true, status: 200, body: { result: true } });
  await renderProfile();

  await openDeleteModal();
  await fireEvent.changeText(screen.getByPlaceholderText('Mot de passe'), 'mon-mdp');
  await fireEvent.press(screen.getByRole('button', { name: /Annuler/ }));

  expect(screen.queryByPlaceholderText('Mot de passe')).toBeNull();
  expect(deleteCalls()).toHaveLength(0);

  await openDeleteModal();
  expect(screen.getByPlaceholderText('Mot de passe').props.value).toBe('');
});
