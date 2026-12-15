import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';

import { AppText, Glass, Header, Icon, Screen } from '../../components/ui';
import { IconName } from '../../components/ui/Icon';
import { RootStackParams } from '../../types/navigation';
import { colors, radius } from '../../styles/theme';

// Les deux façons de créer un event
const CHOICES: {
  screen: keyof Pick<RootStackParams, 'CreateEvent' | 'EventAssistant'>;
  icon: IconName;
  title: string;
  hint: string;
}[] = [
  {
    screen: 'CreateEvent',
    icon: 'edit',
    title: 'Manuellement',
    hint: 'Tu remplis le formulaire toi-même.',
  },
  {
    screen: 'EventAssistant',
    icon: 'sparkle',
    title: 'Avec l’assistant IA',
    hint: 'Décris ton idée : l’assistant prépare l’event avec toi.',
  },
];

// Onglet « Créer » (et bouton « Créer nouvel event » de l'accueil) : choisir comment créer l'event
export default function CreateChoiceScreen() {
  const navigation = useNavigation();

  return (
    <Screen withTabBar>
      <Header title="Nouvel event" />
      <AppText style={styles.intro}>Comment veux-tu créer ton event ?</AppText>

      {CHOICES.map((choice) => (
        <Pressable
          key={choice.screen}
          onPress={() => navigation.navigate(choice.screen)}
          accessibilityRole="button"
          accessibilityLabel={choice.title}
        >
          <Glass rounded={radius.l} style={styles.card}>
            <Icon name={choice.icon} size={28} />
            <View style={styles.text}>
              <AppText variant="cardTitle" style={styles.title}>
                {choice.title}
              </AppText>
              <AppText variant="small" style={styles.hint}>
                {choice.hint}
              </AppText>
            </View>
            <View style={styles.chevron}>
              <Icon name="back" size={18} color={colors.textSecondary} />
            </View>
          </Glass>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.textSecondary },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  text: { flex: 1, gap: 4 },
  title: { fontSize: 18, lineHeight: 22 },
  hint: { color: colors.textSecondary },
  chevron: { transform: [{ rotate: '180deg' }] }, // chevron « < » retourné : « > »
});
