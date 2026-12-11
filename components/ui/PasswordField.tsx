import { ComponentProps, useState } from 'react';
import Field from './Field';

// Champ de mot de passe avec un œil pour afficher / masquer la saisie.
// Accepte les mêmes props que Field (placeholder, value, onChangeText, onDark…).
type Props = Omit<ComponentProps<typeof Field>, 'secureTextEntry' | 'actionIcon' | 'onAction'>;

export default function PasswordField(props: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <Field
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!visible}
      actionIcon={visible ? 'eyeOff' : 'eye'}
      actionLabel={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
      onAction={() => setVisible(!visible)}
    />
  );
}
