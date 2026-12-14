import { Alert } from 'react-native';
import { UNSTABLE_usePreventRemove, useNavigation } from '@react-navigation/native';

// Empêche de quitter l'écran tant qu'une liste n'est pas envoyée (invités, coorganisateurs) :
// bouton « Terminé », bouton retour, glissement du doigt (iOS) et bouton retour (Android)
// → message de confirmation. « Quitter sans envoyer » reprend le retour demandé.
export function useLeaveGuard(pending: boolean, title: string, message: string) {
  const navigation = useNavigation();
  UNSTABLE_usePreventRemove(pending, ({ data }) => {
    Alert.alert(title, message, [
      { text: 'Revenir à la liste', style: 'cancel' },
      {
        text: 'Quitter sans envoyer',
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]);
  });
}
