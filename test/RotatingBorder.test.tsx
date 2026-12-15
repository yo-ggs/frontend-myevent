import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { RotatingBorder } from '../components/ui';

// Bordure qui tourne (panneau de l'organisateur IA) : un carré en dégradé, de la taille de
// la diagonale du cadre, tourne derrière le contenu
test('affiche le contenu, puis le dégradé qui tourne une fois la taille du cadre connue', async () => {
  await render(
    <RotatingBorder>
      <Text>Organisateur IA</Text>
    </RotatingBorder>,
  );

  expect(screen.getByText('Organisateur IA')).toBeOnTheScreen();
  expect(screen.queryByTestId('rotating-border')).toBeNull(); // taille pas encore connue

  // Cadre de 300 × 400 : diagonale de 500
  await fireEvent(screen.getByTestId('rotating-frame'), 'layout', {
    nativeEvent: { layout: { width: 300, height: 400 } },
  });

  const border = screen.getByTestId('rotating-border');
  expect(border).toHaveStyle({ width: 500, height: 500, marginLeft: -250, marginTop: -250 });
});
