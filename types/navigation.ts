import { NavigatorScreenParams } from '@react-navigation/native';
import { Publication } from './event';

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
  Explore: undefined; // la carte s'affiche dans ce même écran (bouton « Liste / Carte »)
  Login: undefined;
  SignUp: undefined;
  VerifyEmail: { email: string };
  ForgotPassword: { email?: string }; // email déjà tapé sur « Se connecter »
  Privacy: undefined; // politique de confidentialité (depuis l'inscription et le Profil)
  // Première connexion
  Onboarding: undefined; // les 3 pages défilent dans un seul écran
  // Connecté
  TabNavigator: NavigatorScreenParams<TabParams> | undefined;
  // Onglet « Créer » = choix : formulaire (CreateEvent) ou assistant IA (EventAssistant)
  CreateEvent: undefined;
  EventAssistant: undefined;
  EventDetail: { eventId: string };
  Chat: { eventId: string };
  CreatePost: { eventId: string; eventTitle?: string; publication?: Publication }; // formulaire de post (publication : mode modification)
  // fromCreation : ouvert juste après la création (04a → 04b) → pas de retour arrière vers le formulaire
  MyEvent: { eventId: string; fromCreation?: boolean };
  // Écran « Les invités » (liste par statut). title / visibility : pour l'en-tête « Rooftop d'hiver · privé »
  Guests: { eventId: string; title?: string; visibility?: 'public' | 'private' };

  // Écran « Coorganisateur » (depuis 04b). title / visibility : pour l'en-tête « Rooftop d'hiver · privé »
  Coorganisers: { eventId: string; title: string; visibility: 'public' | 'private' };

  // MyEventScreen passe l'event déjà chargé : pas besoin de le redemander au backend
  Invite: {
    eventId: string;
    title: string;
    visibility: 'public' | 'private';
    inviteToken: string; // chaque event a un lien d'invitation
  };

  // Ouvert par un lien d'invitation (exp://…/--/event/<token> dans Expo Go)
  Join: { inviteToken: string };
};

// Permet à useNavigation() de connaître toutes les routes sans les retaper
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParams {}
  }
}
