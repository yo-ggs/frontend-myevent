import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Avatar } from './ui';

// Les avatars sans photo alternent rose / prune / verre, comme dans la maquette
const PALETTE = ['rose', 'prune', 'verre'] as const;

// Hauteur d'une ligne : avatar 40 px + 2 × 8 px de marge (sert à limiter la hauteur des listes)
export const USER_ROW_HEIGHT = 56;

// Une ligne de liste : avatar + « Prénom Nom » + action à droite (bouton « Ajouter », « Retirer »…)
export default function UserRow({
  firstname,
  lastname,
  avatarUrl,
  index = 0,
  subtitle,
  children,
}: {
  firstname: string;
  lastname: string;
  avatarUrl?: string;
  index?: number; // position dans la liste, pour la couleur de l'avatar
  subtitle?: string; // petite ligne sous le nom (ex. « Coorganisateur »)
  children?: ReactNode;
}) {
  const name = `${firstname} ${lastname}`; // toujours dans cet ordre : prénom puis nom
  return (
    <View style={styles.row}>
      <Avatar name={name} uri={avatarUrl} color={PALETTE[index % PALETTE.length]} />
      <View style={styles.name}>
        <AppText variant='cardTitle' numberOfLines={1}>
          {name}
        </AppText>
        {subtitle && (
          <AppText variant='micro' numberOfLines={1}>
            {subtitle}
          </AppText>
        )}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: USER_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
  },
  name: { flex: 1 },
});
