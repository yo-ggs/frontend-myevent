import { useState } from 'react';
import { Pressable, StyleProp, TextStyle, View } from 'react-native';
import AppText from './AppText';
import { colors, fonts, type } from '../../styles/theme';

// Au-delà de 4 lignes, le texte est replié : « Voir plus » le déplie, « Voir moins » le replie.
// Un texte « long » : plus de 180 caractères (environ 4 lignes sur un téléphone) ou plus de 4 lignes.
const MAX_LINES = 4;
const LONG_TEXT = 180;

// Un texte qui peut être long (la description d'un event) : replié pour ne pas allonger l'écran
export default function ExpandableText({
  children,
  variant,
  style,
}: {
  children: string;
  variant?: keyof typeof type;
  style?: StyleProp<TextStyle>;
}) {
  const [open, setOpen] = useState(false);
  const long = children.length > LONG_TEXT || children.split('\n').length > MAX_LINES;

  return (
    <View style={{ gap: 4 }}>
      <AppText variant={variant} style={style} numberOfLines={long && !open ? MAX_LINES : undefined}>
        {children}
      </AppText>
      {long && (
        <Pressable onPress={() => setOpen(!open)} hitSlop={8} accessibilityRole='button'>
          <AppText variant='small' style={{ color: colors.rose, fontFamily: fonts.bodyMedium }}>
            {open ? 'Voir moins' : 'Voir plus'}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
