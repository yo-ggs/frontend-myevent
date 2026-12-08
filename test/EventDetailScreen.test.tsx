import { render, screen } from "@testing-library/react-native";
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
