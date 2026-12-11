import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Image, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// navigation

import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { RootStackParams, TabParams } from './types/navigation';
import TabBar from './components/TabBar';
import { NotificationsProvider } from './utils/NotificationsProvider';

// UI kit

import { useAppFonts } from './styles/fonts';
import { colors } from './styles/theme';
import { AppText, LogoMark } from './components/ui';

// screens

import ExploreScreen from './screens/explore/ExploreScreen';
import ExploreMapScreen from './screens/explore/ExploreMapScreen';
import LoginScreen from './screens/auth/LoginScreen';
import SignUpScreen from './screens/auth/SignUpScreen';
import VerifyEmailScreen from './screens/auth/VerifyEmailScreen';
import OnboardingScreen from './screens/onboarding/OnboardingScreen';
import HomeScreen from './screens/HomeScreen';
import CreateEventScreen from './screens/event/CreateEventScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import ProfileScreen from './screens/ProfileScreen';
import EventDetailScreen from './screens/event/EventDetailScreen';
import ChatScreen from './screens/event/ChatScreen';
import CreatePostScreen from './screens/event/CreatePostScreen';
import MyEventScreen from './screens/event/MyEventScreen';
import GuestListScreen from './screens/event/GuestListScreen';
import InviteScreen from './screens/event/InviteScreen';
import CoorganisersScreen from './screens/event/CoorganisersScreen';

// redux

import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { Provider, useSelector } from 'react-redux';
import { persistStore, persistReducer } from 'redux-persist';
import { PersistGate } from 'redux-persist/integration/react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from './reducers/app';
import { UserState } from './reducers/user';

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
      <Tab.Screen name='Create' component={CreateEventScreen} options={{ title: 'Créer' }} />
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
export const StackNavigator = () => {
  // L'onboarding ne s'ouvre qu'au tout premier lancement, compte ou pas (sauvegardé par redux-persist)
  const onboardingDone = useSelector((state: { app: AppState }) => state.app.value.onboardingDone);
  // Token sauvegardé par redux-persist : l'utilisateur reste connecté au redémarrage
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const initialRoute = token ? 'TabNavigator' : onboardingDone ? 'Explore' : 'Onboarding';

  return (
    <NotificationsProvider token={token}>
      <NavigationContainer theme={theme}>
        <Stack.Navigator
          initialRouteName={initialRoute}
          screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
        >
          {/* Tout premier lancement */}
          <Stack.Screen name='Onboarding' component={OnboardingScreen} />
          {/* Sans compte */}
          <Stack.Screen name='Explore' component={ExploreScreen} />
          <Stack.Screen name='ExploreMap' component={ExploreMapScreen} />
          <Stack.Screen name='Login' component={LoginScreen} options={{ animation: 'fade' }} />
          <Stack.Screen name='SignUp' component={SignUpScreen} />
          <Stack.Screen name='VerifyEmail' component={VerifyEmailScreen} />
          {/* Connecté */}
          <Stack.Screen name='TabNavigator' component={TabNavigator} />
          <Stack.Screen name='EventDetail' component={EventDetailScreen} />
          <Stack.Screen name='Chat' component={ChatScreen} />
          <Stack.Screen name='CreatePost' component={CreatePostScreen} />
          <Stack.Screen name='MyEvent' component={MyEventScreen} />
          <Stack.Screen name='Guests' component={GuestListScreen} />
          <Stack.Screen name='Invite' component={InviteScreen} />
          <Stack.Screen name='Coorganisers' component={CoorganisersScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </NotificationsProvider>
  );
};

export default function App() {
  const fontsLoaded = useAppFonts();
  // Ouverture de l'app : le logo reste affiché au moins 4 secondes
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIntroDone(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  if (!fontsLoaded || !introDone) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        {/* Fond dégradé sur tout l'écran */}
        <Image
          source={require('./assets/android-icon-background.png')}
          resizeMode='stretch'
          style={StyleSheet.absoluteFill}
        />
        <StatusBar style='light' />
        <LogoMark size={160} square={false} />
        {/* Le titre attend les polices, sinon il change de police en cours de route */}
        {fontsLoaded && (
          <AppText variant='titleXL' style={{ color: colors.white }}>
            myEvent
          </AppText>
        )}
      </View>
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
