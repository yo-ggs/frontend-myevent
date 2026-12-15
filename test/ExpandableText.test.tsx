import { fireEvent, render, screen } from '@testing-library/react-native';
import { ExpandableText } from '../components/ui';

const LONG = 'Chacun apporte son fromage et une bouteille. '.repeat(6); // 270 caractères

test('texte court → affiché en entier, sans « Voir plus »', async () => {
  await render(<ExpandableText>Raclette entre amis.</ExpandableText>);

  expect(screen.getByText('Raclette entre amis.').props.numberOfLines).toBeUndefined();
  expect(screen.queryByText('Voir plus')).toBeNull();
});

test('texte long → replié sur 4 lignes ; « Voir plus » le déplie, « Voir moins » le replie', async () => {
  await render(<ExpandableText>{LONG}</ExpandableText>);

  expect(screen.getByText(LONG).props.numberOfLines).toBe(4);

  await fireEvent.press(screen.getByRole('button', { name: 'Voir plus' }));
  expect(screen.getByText(LONG).props.numberOfLines).toBeUndefined();

  await fireEvent.press(screen.getByRole('button', { name: 'Voir moins' }));
  expect(screen.getByText(LONG).props.numberOfLines).toBe(4);
});

test('plus de 4 retours à la ligne → replié, même si le texte est court', async () => {
  const lines = 'Lundi\nMardi\nMercredi\nJeudi\nVendredi';
  await render(<ExpandableText>{lines}</ExpandableText>);

  expect(screen.getByText(lines).props.numberOfLines).toBe(4);
});
