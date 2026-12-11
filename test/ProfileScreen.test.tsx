import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import app from '../reducers/app';
import ProfileScreen from '../screens/ProfileScreen';

// Fausse navigation : on vérifie seulement que l'écran l'appelle correctement
const mockNavigation = {
  reset: jest.fn(),
  navigate: jest.fn(),
  goBack: jest.fn(),
};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
}));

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
      app: { value: { onboardingDone: true } },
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

test('Se déconnecter → efface le token et renvoie vers Explorer', async () => {
  const store = await renderProfile();

  // Regex : le nom du bouton contient aussi le caractère de l'icône (voir docs/architecture.md)
  await fireEvent.press(screen.getByRole('button', { name: /Se déconnecter/ }));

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
