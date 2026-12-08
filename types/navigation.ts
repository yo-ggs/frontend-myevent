import { NavigatorScreenParams } from '@react-navigation/native';

// Les 5 onglets de la barre du bas (une fois connecté)
export type TabParams = {
  Home: undefined;
  ExploreTab: undefined;
  Create: undefined;
  Notifications: undefined;
  Profile: undefined;
};

// Tous les écrans de la pile principale, avec leurs paramètres
export type RootStackParams = {
  // Sans compte
  Explore: undefined;
  ExploreMap: undefined;
  Login: undefined;
  SignUp: undefined;
  VerifyEmail: { email: string };
  // Première connexion
  Onboarding: undefined; // les 3 pages défilent dans un seul écran
  // Connecté
  TabNavigator: NavigatorScreenParams<TabParams> | undefined;
  EventDetail: { eventId: string };
  Chat: { eventId: string };
  Publications: { eventId: string }; // fil des publications
  CreatePost: { eventId: string }; // formulaire de post
  MyEvent: { eventId: string };
  Invite: { eventId: string };
};

// Permet à useNavigation() de connaître toutes les routes sans les retaper
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParams {}
  }
}
