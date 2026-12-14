import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useDispatch, useSelector } from 'react-redux';

import { AppText, Button } from '../../components/ui';
import { UserState } from '../../reducers/user';
import { setPendingInvite, clearPendingInvite } from '../../reducers/app';
import { RootStackParams } from '../../types/navigation';
import { colors } from '../../styles/theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Ouvert par un lien d'invitation : ajoute l'utilisateur à l'event puis ouvre la fiche
export default function JoinScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { inviteToken } = useRoute<RouteProp<RootStackParams, 'Join'>>().params;
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const dispatch = useDispatch();
  const [error, setError] = useState('');

  useEffect(() => {
    // Pas connecté : on garde le lien et on passe par la connexion
    if (!token) {
      dispatch(setPendingInvite(inviteToken));
      navigation.replace('Login');
      return;
    }
    dispatch(clearPendingInvite());

    const join = async () => {
      try {
        const response = await fetch(`${BACKEND_URL}/events/join/${inviteToken}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!data.result) return setError(data.error ?? 'Invitation impossible.');
        navigation.replace('EventDetail', { eventId: data.eventId });
      } catch {
        setError('Impossible de joindre le serveur. Vérifie ta connexion.');
      }
    };
    join();
  }, []);

  return (
    <View style={styles.container}>
      <AppText variant="titleL" style={styles.text}>
        {error || "Ouverture de l'invitation…"}
      </AppText>
      {error !== '' && (
        <Button
          label="Retour à l'accueil"
          onPress={() => navigation.reset({ index: 0, routes: [{ name: 'TabNavigator' }] })}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 24,
    backgroundColor: colors.page,
  },
  text: { textAlign: 'center' },
});
