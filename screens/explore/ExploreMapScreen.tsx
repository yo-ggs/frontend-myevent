import { useNavigation } from '@react-navigation/native';
import { AppText, Button, Screen } from '../../components/ui';

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function ExploreMapScreen() {
  const navigation = useNavigation();

  return (
    <Screen style={{ flexGrow: 1, justifyContent: 'center' }}>
      <AppText variant="titleL" style={{ textAlign: 'center' }}>
        ExploreMapScreen
      </AppText>
      <Button label="Voir l’event" onPress={() => navigation.navigate('Login')} />
      <Button label="Retour à la liste" variant="verre" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
