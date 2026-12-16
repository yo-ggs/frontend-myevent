import { Alert } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import PollCard from '../components/publications/PollCard';
import { Publication } from '../types/event';

// Sondage à 3 options : u-me a voté Pizzas ; u-lou a voté Pizzas et Raclette (si choix multiple)
const pollWith = ({
  multipleChoice = false,
  closesAt,
  votes = [['u-me', 'u-lou'], ['u-noa'], []],
}: {
  multipleChoice?: boolean;
  closesAt?: string;
  votes?: string[][];
} = {}): Publication =>
  ({
    _id: 'poll1',
    event: 'ev1',
    author: { _id: 'u-me', firstname: 'Sam', lastname: 'Laurent' },
    kind: 'poll',
    createdAt: '2026-12-08T15:00:00.000Z',
    poll: {
      question: 'On mange quoi ?',
      options: ['Pizzas', 'Raclette', 'Sushis'].map((label, i) => ({
        _id: `o${i + 1}`,
        label,
        votes: votes[i],
      })),
      multipleChoice,
      closesAt,
    },
  }) as unknown as Publication;

afterEach(() => jest.restoreAllMocks());

test('affiche la question, les pourcentages et le nombre de votes à tout le monde', async () => {
  await render(<PollCard publication={pollWith()} myId="u-autre" />);
  expect(screen.getByText('On mange quoi ?')).toBeOnTheScreen();
  expect(screen.getByLabelText('Pizzas, 67 %')).toBeOnTheScreen();
  expect(screen.getByLabelText('Raclette, 33 %')).toBeOnTheScreen();
  expect(screen.getByLabelText('Sushis, 0 %')).toBeOnTheScreen();
  expect(screen.getByText('3 votes · un seul choix')).toBeOnTheScreen();
});

test('choix multiple : pourcentage par rapport au nombre de votants', async () => {
  const publication = pollWith({ multipleChoice: true, votes: [['u-me', 'u-lou'], ['u-lou'], []] });
  await render(<PollCard publication={publication} myId="u-me" />);
  expect(screen.getByLabelText('Pizzas, 100 %')).toBeOnTheScreen(); // 2 votants sur 2
  expect(screen.getByLabelText('Raclette, 50 %')).toBeOnTheScreen();
  expect(screen.getByText('2 votants · plusieurs choix possibles')).toBeOnTheScreen();
});

test('choix unique : mon choix est coché ; je change de vote, ou je le retire', async () => {
  const onVote = jest.fn();
  await render(<PollCard publication={pollWith()} myId="u-me" canVote onVote={onVote} />);
  expect(screen.getByRole('radio', { name: 'Pizzas, 67 %' })).toBeChecked();

  await fireEvent.press(screen.getByLabelText('Raclette, 33 %'));
  expect(onVote).toHaveBeenLastCalledWith(['o2']); // je change

  await fireEvent.press(screen.getByLabelText('Pizzas, 67 %'));
  expect(onVote).toHaveBeenLastCalledWith([]); // je retire mon vote
});

test('choix multiple : je coche et décoche plusieurs options', async () => {
  const onVote = jest.fn();
  await render(
    <PollCard
      publication={pollWith({ multipleChoice: true })}
      myId="u-me"
      canVote
      onVote={onVote}
    />,
  );
  await fireEvent.press(screen.getByRole('checkbox', { name: /^Sushis/ }));
  expect(onVote).toHaveBeenLastCalledWith(['o1', 'o3']);

  await fireEvent.press(screen.getByRole('checkbox', { name: /^Pizzas/ }));
  expect(onVote).toHaveBeenLastCalledWith([]);
});

test('sans droit de vote (invitation pas acceptée), appuyer ne vote pas', async () => {
  const onVote = jest.fn();
  await render(<PollCard publication={pollWith()} myId="u-autre" onVote={onVote} />);
  await fireEvent.press(screen.getByLabelText('Sushis, 0 %'));
  expect(onVote).not.toHaveBeenCalled();
});

test('sondage clos : badge « Clos », plus de vote possible', async () => {
  const onVote = jest.fn();
  const publication = pollWith({ closesAt: '2000-01-01T10:00:00.000Z' });
  await render(<PollCard publication={publication} myId="u-me" canVote onVote={onVote} />);
  expect(screen.getByText('Clos')).toBeOnTheScreen();
  expect(screen.getByText('3 votes · un seul choix · clos')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Sushis, 0 %'));
  expect(onVote).not.toHaveBeenCalled();
});

test('« ⋯ » seulement si on peut supprimer, avec « Supprimer le sondage » (pas de Modifier)', async () => {
  const onDelete = jest.fn();
  const alertSpy = jest.spyOn(Alert, 'alert');
  const { rerender } = await render(<PollCard publication={pollWith()} myId="u-me" />);
  expect(screen.queryByLabelText('Options du sondage')).toBeNull();

  await rerender(<PollCard publication={pollWith()} myId="u-me" canDelete onDelete={onDelete} />);
  await fireEvent.press(screen.getByLabelText('Options du sondage'));
  const buttons = alertSpy.mock.calls.at(-1)![2]!;
  expect(buttons.map((b) => b.text)).toEqual(['Supprimer le sondage', 'Annuler']);
  buttons[0].onPress!();
  expect(onDelete).toHaveBeenCalled();
});

test('le sondage passe tout seul en « Clos » à l’heure de clôture', async () => {
  jest.useFakeTimers();
  try {
    const onVote = jest.fn();
    const closesAt = new Date(Date.now() + 60 * 1000).toISOString(); // dans 1 minute
    await render(
      <PollCard publication={pollWith({ closesAt })} myId="u-me" canVote onVote={onVote} />,
    );
    expect(screen.queryByText('Clos')).toBeNull();

    await act(() => jest.advanceTimersByTime(61 * 1000));

    expect(screen.getByText('Clos')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Sushis, 0 %'));
    expect(onVote).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
});

test('sans droit de vote (pas participant) → message « Participe à l’événement pour voter. »', async () => {
  const { rerender } = await render(<PollCard publication={pollWith()} myId="u-autre" />);
  expect(screen.getByText('Participe à l’événement pour voter.')).toBeOnTheScreen();

  await rerender(<PollCard publication={pollWith()} myId="u-me" canVote onVote={jest.fn()} />);
  expect(screen.queryByText('Participe à l’événement pour voter.')).toBeNull();
});
