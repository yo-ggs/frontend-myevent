import { useDispatch } from 'react-redux';
import { resetOnboarding } from '../reducers/app';
import { logout } from '../reducers/user';
import { useNavigation } from '@react-navigation/native';
import { AppText, Button, Screen } from '../components/ui';

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function ProfileScreen() {
  const navigation = useNavigation();
  const dispatch = useDispatch();

  return (
    <Screen withTabBar style={{ flexGrow: 1, justifyContent: 'center' }}>
      <AppText variant="titleL" style={{ textAlign: 'center' }}>
        ProfileScreen
      </AppText>
      <Button
        label="Mon event"
        variant="verre"
        onPress={() => navigation.navigate('MyEvent', { eventId: 'e1' })}
      />
      {/* On vide d'abord le token (redux-persist enregistre l'état vide), sinon on reste connecté au redémarrage */}
      <Button
        label="Se déconnecter"
        variant="plein"
        onPress={() => {
          dispatch(logout());
          navigation.reset({ index: 0, routes: [{ name: 'Explore' }] });
        }}
      />
      {/* Pour le développement : à retirer avant la démo */}
      <Button
        label="Revoir l’onboarding"
        variant="verre"
        onPress={() => {
          dispatch(resetOnboarding());
          navigation.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
        }}
      />
    </Screen>
  );
}
