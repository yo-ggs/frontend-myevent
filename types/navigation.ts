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
  OnBoarding1: undefined;
  OnBoarding2: undefined;
  OnBoarding3: undefined;
  // Connecté
  TabNavigator: NavigatorScreenParams<TabParams> | undefined;
  EventDetail: { eventId: string };
  Chat: { eventId: string };
  MyEvent: { eventId: string };
  Invite: { eventId: string };
};

// Permet à useNavigation() de connaître toutes les routes sans les retaper
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParams {}
  }
}
