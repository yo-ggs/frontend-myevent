import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { TabParams } from './types';
import TabBar from './TabBar';
import HomeScreen from '../screens/HomeScreen';
import ExploreScreen from '../screens/explore/ExploreScreen';
import CreateEventScreen from '../screens/event/CreateEventScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Tab = createBottomTabNavigator<TabParams>();

export default function MainTabs() {
  return (
    <Tab.Navigator initialRouteName="Home" tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Accueil' }} />
      <Tab.Screen name="ExploreTab" component={ExploreScreen} options={{ title: 'Explorer' }} />
      <Tab.Screen name="Create" component={CreateEventScreen} options={{ title: 'Créer' }} />
      <Tab.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifs' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profil' }} />
    </Tab.Navigator>
  );
}
