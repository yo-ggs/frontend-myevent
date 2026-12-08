import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSelector } from 'react-redux';
import { AppState } from '../reducers/app';
import { UserState } from '../reducers/user';
import { colors } from '../styles/theme';
import { RootStackParams } from './types';
import MainTabs from './MainTabs';
import ExploreScreen from '../screens/explore/ExploreScreen';
import ExploreMapScreen from '../screens/explore/ExploreMapScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SignUpScreen from '../screens/auth/SignUpScreen';
import VerifyEmailScreen from '../screens/auth/VerifyEmailScreen';
import OnBoarding1 from '../screens/onboarding/OnBoarding1';
import OnBoarding2 from '../screens/onboarding/OnBoarding2';
import OnBoarding3 from '../screens/onboarding/OnBoarding3';
import EventDetailScreen from '../screens/event/EventDetailScreen';
import ChatScreen from '../screens/event/ChatScreen';
import MyEventScreen from '../screens/event/MyEventScreen';
import InviteScreen from '../screens/event/InviteScreen';

const Stack = createNativeStackNavigator<RootStackParams>();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.page, primary: colors.rose } };

// Pile simple : chaque écran navigue vers le suivant avec ses boutons.
// L'onboarding ne s'ouvre qu'au tout premier lancement (onboardingDone est sauvegardé par redux-persist).
// Plus tard : afficher les groupes selon le token Redux (connecté / pas connecté).
export default function RootNavigator() {
  const onboardingDone = useSelector((state: { app: AppState }) => state.app.value.onboardingDone);
  // Token sauvegardé par redux-persist : l'utilisateur reste connecté au redémarrage
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const initialRoute = token ? "Tabs" : onboardingDone ? "Explore" : "OnBoarding1";

  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator initialRouteName={initialRoute} screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        {/* Sans compte */}
        <Stack.Screen name="Explore" component={ExploreScreen} />
        <Stack.Screen name="ExploreMap" component={ExploreMapScreen} />
        <Stack.Screen name="Login" component={LoginScreen} options={{ animation: 'fade' }} />
        <Stack.Screen name="SignUp" component={SignUpScreen} />
        <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
        {/* Tout premier lancement */}
        <Stack.Screen name="OnBoarding1" component={OnBoarding1} />
        <Stack.Screen name="OnBoarding2" component={OnBoarding2} />
        <Stack.Screen name="OnBoarding3" component={OnBoarding3} />
        {/* Connecté */}
        <Stack.Screen name="Tabs" component={MainTabs} />
        <Stack.Screen name="EventDetail" component={EventDetailScreen} />
        <Stack.Screen name="Chat" component={ChatScreen} />
        <Stack.Screen name="MyEvent" component={MyEventScreen} />
        <Stack.Screen name="Invite" component={InviteScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
