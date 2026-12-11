import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { PasswordField } from '../components/ui';

// Petit écran de test : un PasswordField branché sur un état, comme dans les vrais écrans
function Form({ onDark }: { onDark?: boolean }) {
  const [password, setPassword] = useState('');
  return (
    <PasswordField
      placeholder="Mot de passe"
      value={password}
      onChangeText={setPassword}
      onDark={onDark}
    />
  );
}

const field = () => screen.getByPlaceholderText('Mot de passe');

test('la saisie est masquée au départ, sans majuscule ni correction automatiques', async () => {
  await render(<Form />);

  expect(field().props.secureTextEntry).toBe(true);
  expect(field().props.autoCapitalize).toBe('none');
  expect(field().props.autoCorrect).toBe(false);
  expect(screen.getByRole('button', { name: 'Afficher le mot de passe' })).toBeTruthy();
});

test('l’œil affiche le mot de passe, puis le masque à nouveau', async () => {
  await render(<Form />);
  await fireEvent.changeText(field(), 'secret123');

  await fireEvent.press(screen.getByRole('button', { name: 'Afficher le mot de passe' }));
  expect(field().props.secureTextEntry).toBe(false);
  expect(field().props.value).toBe('secret123'); // la saisie est gardée

  await fireEvent.press(screen.getByRole('button', { name: 'Masquer le mot de passe' }));
  expect(field().props.secureTextEntry).toBe(true);
});

test('marche aussi sur fond sombre (écrans de connexion et d’inscription)', async () => {
  await render(<Form onDark />);

  await fireEvent.press(screen.getByRole('button', { name: 'Afficher le mot de passe' }));

  expect(field().props.secureTextEntry).toBe(false);
});

test('chaque champ a son propre œil : afficher l’un ne montre pas l’autre', async () => {
  await render(
    <>
      <PasswordField placeholder="Nouveau mot de passe" value="" onChangeText={() => {}} />
      <PasswordField placeholder="Confirmation" value="" onChangeText={() => {}} />
    </>,
  );

  await fireEvent.press(screen.getAllByRole('button', { name: 'Afficher le mot de passe' })[0]);

  expect(screen.getByPlaceholderText('Nouveau mot de passe').props.secureTextEntry).toBe(false);
  expect(screen.getByPlaceholderText('Confirmation').props.secureTextEntry).toBe(true);
});
