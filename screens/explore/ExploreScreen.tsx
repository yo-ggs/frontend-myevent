import { useNavigation, useRoute } from '@react-navigation/native';
import { AppText, Button, Screen } from '../../components/ui';

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function ExploreScreen() {
  const navigation = useNavigation();
  // Dans l'onglet "ExploreTab" on est connecté, dans la pile "Explore" non
  const isLogged = useRoute().name === 'ExploreTab';

  return (
    <Screen withTabBar={isLogged} style={{ flexGrow: 1, justifyContent: 'center' }}>
      <AppText variant="titleL" style={{ textAlign: 'center' }}>
        ExploreScreen
      </AppText>
      <Button label="Carte" variant="verre" onPress={() => navigation.navigate('ExploreMap')} />
      <Button
        label="Voir un event"
        onPress={() =>
          isLogged
            ? navigation.navigate('EventDetail', { eventId: 'e1' })
            : navigation.navigate('Login')
        }
      />
      {!isLogged && (
        <Button label="Se connecter" variant="plein" onPress={() => navigation.navigate('Login')} />
      )}
    </Screen>
  );
}
