import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// navigation

import {
  createNavigationContainerRef,
  DefaultTheme,
  LinkingOptions,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { RootStackParams, TabParams } from './types/navigation';
import TabBar from './components/TabBar';
import { NotificationsProvider } from './utils/NotificationsProvider';
import NotificationBanner from './components/NotificationBanner';
import * as Linking from 'expo-linking';

// UI kit

import { useAppFonts } from './styles/fonts';
import { colors } from './styles/theme';
import { AppText, LogoMark, Prune } from './components/ui';

// screens

import ExploreScreen from './screens/explore/ExploreScreen';
import LoginScreen from './screens/auth/LoginScreen';
import SignUpScreen from './screens/auth/SignUpScreen';
import VerifyEmailScreen from './screens/auth/VerifyEmailScreen';
import ForgotPasswordScreen from './screens/auth/ForgotPasswordScreen';
import OnboardingScreen from './screens/onboarding/OnboardingScreen';
import HomeScreen from './screens/HomeScreen';
import CreateEventScreen from './screens/event/CreateEventScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import ProfileScreen from './screens/ProfileScreen';
import EventDetailScreen from './screens/event/EventDetailScreen';
import ChatScreen from './screens/event/ChatScreen';
import MyEventScreen from './screens/event/MyEventScreen';
import GuestListScreen from './screens/event/GuestListScreen';
import InviteScreen from './screens/event/InviteScreen';
import CoorganisersScreen from './screens/event/CoorganisersScreen';
import PrivacyScreen from './screens/legal/PrivacyScreen';
import JoinScreen from './screens/event/JoinScreen';

// redux

import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { persistStore, persistReducer } from 'redux-persist';
import { PersistGate } from 'redux-persist/integration/react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from './reducers/app';
import { logout, UserState } from './reducers/user';

const reducers = combineReducers({
  user: require('./reducers/user').default,
  app: require('./reducers/app').default,
});
const persistConfig = { key: 'applicationName', storage: AsyncStorage };

const store = configureStore({
  reducer: persistReducer(persistConfig, reducers),
  middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
});

const persistor = persistStore(store);

// navigation

const Stack = createNativeStackNavigator<RootStackParams>();
const Tab = createBottomTabNavigator<TabParams>();

// Fond de navigation = couleur de page du Figma (évite un flash blanc pendant les transitions)
const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.page, primary: colors.rose },
};

// Onglet « Créer » : jamais affiché (voir son tabPress)
const EmptyTab = () => null;

// Les 5 onglets du bas, dessinés par TabBar (barre prune du Figma)
const TabNavigator = () => {
  return (
    <Tab.Navigator
      initialRouteName='Home'
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name='Home' component={HomeScreen} options={{ title: 'Accueil' }} />
      <Tab.Screen name='ExploreTab' component={ExploreScreen} options={{ title: 'Explorer' }} />
      {/* « Créer » n'affiche rien ici : l'appui ouvre le formulaire CreateEvent par-dessus les onglets
          (il repart vide à chaque fois, et on peut le quitter avec une confirmation) */}
      <Tab.Screen
        name='Create'
        component={EmptyTab}
        options={{ title: 'Créer' }}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            navigation.navigate('CreateEvent');
          },
        })}
      />
      <Tab.Screen
        name='Notifications'
        component={NotificationsScreen}
        options={{ title: 'Notifs' }}
      />
      <Tab.Screen name='Profile' component={ProfileScreen} options={{ title: 'Profil' }} />
    </Tab.Navigator>
  );
};

// La pile d'écrans. Elle est dans sa propre fonction car elle lit Redux (useSelector),
// et useSelector ne marche qu'à l'intérieur du <Provider> qui est dans App.
// Pour que le bandeau des notifs (hors des écrans) sache où on est et puisse ouvrir l'onglet Notifs
const navigationRef = createNavigationContainerRef<RootStackParams>();

// Mode test (.env) : l'onboarding s'affiche à chaque ouverture de l'app, connecté ou non
const ONBOARDING_ALWAYS = process.env.EXPO_PUBLIC_ONBOARDING_ALWAYS === 'true';

export const StackNavigator = () => {
  // L'onboarding ne s'ouvre qu'au tout premier lancement, compte ou pas (sauvegardé par redux-persist)
  const onboardingDone = useSelector((state: { app: AppState }) => state.app.value.onboardingDone);
  // Token sauvegardé par redux-persist : l'utilisateur reste connecté au redémarrage
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const dispatch = useDispatch();
  const initialRoute = ONBOARDING_ALWAYS
    ? 'Onboarding'
    : token
      ? 'TabNavigator'
      : onboardingDone
        ? 'Explore'
        : 'Onboarding';

  // Lien d'invitation : event/<token> ouvre Join, par-dessus l'écran de départ habituel
  const linking: LinkingOptions<RootStackParams> = {
    prefixes: [Linking.createURL('/')],
    config: {
      initialRouteName: initialRoute,
      screens: { Join: 'event/:inviteToken' },
    },
  };

  // Token refusé par le back (expiré au bout de 30 jours) : on déconnecte l'appareil, comme « Se déconnecter »
  const handleSessionExpired = useCallback(() => {
    dispatch(logout());
    if (navigationRef.isReady()) {
      navigationRef.reset({ index: 0, routes: [{ name: 'Explore' }] });
    }
    Alert.alert('Session expirée', 'Reconnecte-toi pour retrouver tes événements.');
  }, [dispatch]);

  return (
    <NotificationsProvider token={token} onSessionExpired={handleSessionExpired}>
      <NavigationContainer ref={navigationRef} theme={theme} linking={linking}>
        <Stack.Navigator
          initialRouteName={initialRoute}
          screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
        >
          {/* Tout premier lancement */}
          <Stack.Screen name='Onboarding' component={OnboardingScreen} />
          {/* Sans compte */}
          <Stack.Screen name='Explore' component={ExploreScreen} />
          <Stack.Screen name='Login' component={LoginScreen} options={{ animation: 'fade' }} />
          <Stack.Screen name='SignUp' component={SignUpScreen} />
          <Stack.Screen name='VerifyEmail' component={VerifyEmailScreen} />
          <Stack.Screen name='ForgotPassword' component={ForgotPasswordScreen} />
          <Stack.Screen name='Privacy' component={PrivacyScreen} />
          {/* Connecté */}
          <Stack.Screen name='TabNavigator' component={TabNavigator} />
          <Stack.Screen name='CreateEvent' component={CreateEventScreen} />
          <Stack.Screen name='EventDetail' component={EventDetailScreen} />
          <Stack.Screen name='Chat' component={ChatScreen} />
          <Stack.Screen name='MyEvent' component={MyEventScreen} />
          <Stack.Screen name='Guests' component={GuestListScreen} />
          <Stack.Screen name='Invite' component={InviteScreen} />
          <Stack.Screen name='Coorganisers' component={CoorganisersScreen} />
          <Stack.Screen name='Join' component={JoinScreen} />
        </Stack.Navigator>
        {/* Nouvelle notif pendant qu'on utilise l'app : bandeau par-dessus tous les écrans */}
        <NotificationBanner navigation={navigationRef} />
      </NavigationContainer>
    </NotificationsProvider>
  );
};

export default function App() {
  const fontsLoaded = useAppFonts();
  // Ouverture de l'app : le logo reste affiché au moins 3 secondes
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIntroDone(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  if (!fontsLoaded || !introDone) {
    return (
      // Fond dégradé prune sur tout l'écran (rounded={0} : pas de coins arrondis)
      <Prune
        rounded={0}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}
      >
        <StatusBar style='light' />
        <LogoMark size={160} square={false} sound />
        {/* Le titre attend les polices, sinon il change de police en cours de route */}
        {fontsLoaded && (
          <AppText variant='titleXL' style={{ color: colors.white }}>
            myEvent
          </AppText>
        )}
      </Prune>
    );
  }

  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <SafeAreaProvider>
          <StatusBar style='dark' />
          <StackNavigator />
        </SafeAreaProvider>
      </PersistGate>
    </Provider>
  );
}
