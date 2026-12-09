import { Alert } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import user from "../reducers/user";
import MyEventScreen from "../screens/event/MyEventScreen";

// Fausse navigation : l'écran reçoit eventId, useFocusEffect charge les données au montage
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true, reset: jest.fn() };
jest.mock("@react-navigation/native", () => {
  const React = require("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNavigation,
    useRoute: () => ({ params: { eventId: "ev1" } }),
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
  };
});

const creator = { _id: "u-createur", firstname: "Sam", lastname: "Laurent" };

// Simule le backend. myId = l'utilisateur connecté, myRole = son rôle dans l'event
const fetchMock = (myRole: string) =>
  jest.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    let body: object;
    if (init?.method === "DELETE") body = { result: true };
    else if (url.endsWith("/publications")) body = { result: true, publications: [] };
    else
      body = {
        result: true,
        event: {
          _id: "ev1", title: "Rooftop d’hiver", type: "autre", date: "2026-12-12T21:00:00.000Z", format: "virtual",
          visibility: "private", showGuestList: true, organiser: creator,
        },
        myRole, myStatus: "accepted", participants: [], participantsCount: 1, lastPublication: null,
      };
    return { ok: true, status: 200, json: async () => body } as Response;
  });

const renderAs = async (myId: string) => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: { value: { token: "abc", email: "x@test.fr", photos: [], profile: { id: myId, firstname: "X", lastname: "Y", email: "x@test.fr" } } },
    },
  });
  await render(
    <Provider store={store}>
      <MyEventScreen />
    </Provider>,
  );
  await screen.findByText("Rooftop d’hiver");
};

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test("même contenu que le détail, avec « Voir comme un invité » en haut", async () => {
  fetchMock("organiser");
  await renderAs("u-createur");
  expect(screen.getByLabelText("Voir comme un invité")).toBeOnTheScreen();
  expect(screen.queryByLabelText("Modifier l'event")).toBeNull();
  expect(screen.getByLabelText("Ajouter : Post")).toBeOnTheScreen();
});

test("créateur → bouton « Supprimer mon événement » à la place de la messagerie", async () => {
  fetchMock("organiser");
  await renderAs("u-createur");
  expect(screen.getByText("Supprimer mon événement")).toBeOnTheScreen();
  expect(screen.queryByText("Messagerie de l’event")).toBeNull();
});

test("admin (pas le créateur) → pas de bouton Supprimer, la messagerie reste", async () => {
  fetchMock("admin");
  await renderAs("u-admin");
  expect(screen.queryByText("Supprimer mon événement")).toBeNull();
  expect(screen.getByText("Messagerie de l’event")).toBeOnTheScreen();
});

test("supprimer → confirmation, DELETE /events/:id, puis retour à l'Accueil", async () => {
  const spy = fetchMock("organiser");
  // Simule l'appui sur « Supprimer » dans la fenêtre de confirmation
  const alertSpy = jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
    buttons?.find((b) => b.style === "destructive")?.onPress?.();
  });
  await renderAs("u-createur");

  await fireEvent.press(screen.getByText("Supprimer mon événement"));

  expect(alertSpy).toHaveBeenCalledWith("Supprimer cet événement ?", expect.any(String), expect.any(Array));
  await waitFor(() => expect(mockNavigation.reset).toHaveBeenCalledWith({ index: 0, routes: [{ name: "TabNavigator" }] }));
  const deleteCall = spy.mock.calls.find(([, init]) => init?.method === "DELETE");
  expect(String(deleteCall?.[0])).toBe("http://backend.test/events/ev1");
});
