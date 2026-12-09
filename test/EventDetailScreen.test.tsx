import { fireEvent, render, screen } from "@testing-library/react-native";
import EventDetailScreen from "../screens/event/EventDetailScreen";

// Fausse navigation : on vérifie seulement ce que l'écran affiche
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true, reset: jest.fn() }),
}));

// Rôle de l'utilisateur connecté, choisi dans chaque test (remplace getMyRole des données fictives)
let mockRole = "organiser";
jest.mock("../data/mockEvent", () => ({
  ...jest.requireActual("../data/mockEvent"),
  getMyRole: () => mockRole,
}));

test.each(["organiser", "admin", "editor"])("%s → voit Modifier et les 3 boutons d'ajout", async (role) => {
  mockRole = role;
  await render(<EventDetailScreen />);
  expect(screen.getByLabelText("Modifier l'event")).toBeOnTheScreen();
  expect(screen.getByLabelText("Ajouter : Post")).toBeOnTheScreen();
  expect(screen.getByLabelText("Ajouter : Sondage")).toBeOnTheScreen();
  expect(screen.getByLabelText("Ajouter : Compte à rebours")).toBeOnTheScreen();
});

test("invité (guest) → ne voit ni Modifier ni les boutons d'ajout", async () => {
  mockRole = "guest";
  await render(<EventDetailScreen />);
  expect(screen.queryByLabelText("Modifier l'event")).toBeNull();
  expect(screen.queryByLabelText("Ajouter : Post")).toBeNull();
  // mais il voit toujours l'event et la messagerie
  expect(screen.getByText("Rooftop d’hiver")).toBeOnTheScreen();
  expect(screen.getByText("Messagerie de l’event")).toBeOnTheScreen();
});

test("gestionnaire → peut épingler un post : il passe en premier avec le badge « Épinglé »", async () => {
  mockRole = "organiser";
  await render(<EventDetailScreen />);

  // 2 posts dans les données fictives → 2 punaises
  const pins = screen.getAllByLabelText("Épingler le post");
  expect(pins).toHaveLength(2);
  expect(screen.queryByText("Épinglé")).toBeNull();

  // On épingle le 2e post (le lien de la cagnotte)
  await fireEvent.press(pins[1]);

  expect(screen.getByText("Épinglé")).toBeOnTheScreen();
  expect(screen.getAllByLabelText("Désépingler le post")).toHaveLength(1);
  // il est maintenant affiché avant l'autre post
  const json = JSON.stringify(screen.toJSON());
  expect(json.indexOf("Le lien pour la cagnotte")).toBeLessThan(json.indexOf("Le DJ a confirmé"));
});

test("invité → ne voit pas les punaises", async () => {
  mockRole = "guest";
  await render(<EventDetailScreen />);
  expect(screen.queryByLabelText("Épingler le post")).toBeNull();
});

test("le compte à rebours est entre la description et « Ils participent »", async () => {
  mockRole = "guest";
  await render(<EventDetailScreen />);
  const json = JSON.stringify(screen.toJSON());
  const description = json.indexOf("Vin chaud, DJ set");
  const countdown = json.indexOf("jours");
  const participants = json.indexOf("Ils participent");
  expect(description).toBeLessThan(countdown);
  expect(countdown).toBeLessThan(participants);
});
