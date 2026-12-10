import { render, screen, fireEvent } from "@testing-library/react-native";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import user from "../reducers/user";
import app from "../reducers/app";
import ProfileScreen from "../screens/ProfileScreen";

// Fausse navigation : on vérifie seulement que l'écran l'appelle correctement
const mockNavigation = {
  reset: jest.fn(),
  navigate: jest.fn(),
  goBack: jest.fn(),
};
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNavigation,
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
          token: "abc123",
          email: "sam.laurent@gmail.com",
          photos: [],
          profile: {
            id: "1",
            firstname: "Sam",
            lastname: "Laurent",
            email: "sam.laurent@gmail.com",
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

test("affiche le nom et l’email du user connecté (depuis Redux)", async () => {
  await renderProfile();

  expect(await screen.findByText("Sam Laurent")).toBeTruthy();
  expect(screen.getByText("sam.laurent@gmail.com")).toBeTruthy();
});

test("affiche les compteurs renvoyés par GET /users/me, sur 2 chiffres", async () => {
  await renderProfile();

  expect(await screen.findByText("07")).toBeTruthy();
  expect(screen.getByText("23")).toBeTruthy();
  // L'appel part bien avec le token
  expect(globalThis.fetch).toHaveBeenCalledWith(
    "http://backend.test/users/me",
    expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "Bearer abc123" }),
    }),
  );
});

test("le back ne renvoie pas encore de stats → les compteurs restent à 00", async () => {
  mockMe({ user: { id: "1" } }); // réponse actuelle de GET /users/me, sans stats
  await renderProfile();

  expect(await screen.findAllByText("00")).toHaveLength(2);
});

test("Se déconnecter → efface le token et renvoie vers Explorer", async () => {
  const store = await renderProfile();

  // Regex : le nom du bouton contient aussi le caractère de l'icône (voir docs/architecture.md)
  await fireEvent.press(screen.getByRole("button", { name: /Se déconnecter/ }));

  // Sans token, App.tsx ouvrira Explorer au prochain lancement
  expect(store.getState().user.value.token).toBeNull();
  expect(store.getState().app.value.onboardingDone).toBe(true); // l'onboarding n'est pas remis
  expect(mockNavigation.reset).toHaveBeenCalledWith({
    index: 0,
    routes: [{ name: "Explore" }],
  });
  // Le back est prévenu pour invalider l'ancien token
  expect(globalThis.fetch).toHaveBeenCalledWith(
    "http://backend.test/users/signout",
    expect.objectContaining({ method: "POST" }),
  );
});

// Faux backend : GET /users/me renvoie les compteurs, PUT /users/me renvoie la réponse passée en paramètre
function mockPutMe(putResponse: { ok: boolean; status: number; body: object }) {
  globalThis.fetch = jest
    .fn()
    .mockImplementation(async (_url: string, options: { method: string }) =>
      options.method === "PUT"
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

test("Modifier → ouvre la modale pré-remplie avec le prénom et le nom", async () => {
  await renderProfile();

  await fireEvent.press(screen.getByRole("button", { name: /^Modifier$/ }));

  expect(screen.getByText("Modifier mon profil")).toBeTruthy();
  expect(screen.getByPlaceholderText("Prénom").props.value).toBe("Sam");
  expect(screen.getByPlaceholderText("Nom").props.value).toBe("Laurent");
});

test("Modifier → Confirmer envoie PUT /users/me et met à jour le nom affiché", async () => {
  mockPutMe({
    ok: true,
    status: 200,
    body: {
      result: true,
      user: {
        id: "1",
        firstname: "Samia",
        lastname: "Durand",
        email: "sam.laurent@gmail.com",
      },
    },
  });
  const store = await renderProfile();

  await fireEvent.press(screen.getByRole("button", { name: /^Modifier$/ }));
  await fireEvent.changeText(screen.getByPlaceholderText("Prénom"), "Samia");
  await fireEvent.changeText(screen.getByPlaceholderText("Nom"), "Durand");
  await fireEvent.press(screen.getByRole("button", { name: /Confirmer/ }));

  expect(globalThis.fetch).toHaveBeenCalledWith(
    "http://backend.test/users/me",
    expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({ firstname: "Samia", lastname: "Durand" }),
    }),
  );
  expect(await screen.findByText("Samia Durand")).toBeTruthy();
  expect(store.getState().user.value.profile?.firstname).toBe("Samia");
});

test("Modifier → erreur du back : le message s’affiche et le nom ne change pas", async () => {
  mockPutMe({
    ok: false,
    status: 400,
    body: { result: false, error: "Prénom et nom obligatoires." },
  });
  const store = await renderProfile();

  await fireEvent.press(screen.getByRole("button", { name: /^Modifier$/ }));
  await fireEvent.changeText(screen.getByPlaceholderText("Prénom"), "");
  await fireEvent.press(screen.getByRole("button", { name: /Confirmer/ }));

  expect(await screen.findByText("Prénom et nom obligatoires.")).toBeTruthy();
  expect(store.getState().user.value.profile?.firstname).toBe("Sam");
});

test("Modifier → Annuler ferme la modale sans appeler le back", async () => {
  await renderProfile();

  await fireEvent.press(screen.getByRole("button", { name: /^Modifier$/ }));
  await fireEvent.press(screen.getByRole("button", { name: /Annuler/ }));

  expect(screen.queryByText("Modifier mon profil")).toBeNull();
  expect(globalThis.fetch).not.toHaveBeenCalledWith(
    "http://backend.test/users/me",
    expect.objectContaining({ method: "PUT" }),
  );
});
