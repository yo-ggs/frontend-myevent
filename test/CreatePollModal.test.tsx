import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import CreatePollModal from '../components/publications/CreatePollModal';

// Le sélecteur de date est un module natif : « Valider date/time » choisit le 15/01/2030 à 19h30
jest.mock('react-native-modal-datetime-picker', () => {
  const { Pressable, Text } = require('react-native');
  return ({
    isVisible,
    mode,
    onConfirm,
  }: {
    isVisible: boolean;
    mode: string;
    onConfirm: Function;
  }) =>
    isVisible ? (
      <Pressable onPress={() => onConfirm(new Date(2030, 0, 15, 19, 30))}>
        <Text>{`Valider ${mode}`}</Text>
      </Pressable>
    ) : null;
});

const onPublished = jest.fn();
const onClose = jest.fn();

const okFetch = () => {
  const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 201,
    json: async () => ({ result: true, publication: { _id: 'poll1', kind: 'poll' } }),
  } as Response);
  spy.mockClear();
  return spy;
};
const sentBody = (spy: jest.SpyInstance) =>
  JSON.parse(String((spy.mock.calls[0][1] as RequestInit).body));

const renderModal = () =>
  render(<CreatePollModal eventId="ev1" token="abc" onClose={onClose} onPublished={onPublished} />);

afterEach(() => {
  jest.restoreAllMocks();
  onPublished.mockClear();
  onClose.mockClear();
});

test('texte de fond de la question : « Question ? »', async () => {
  await renderModal();
  expect(screen.getByPlaceholderText('Question ?')).toBeOnTheScreen();
});

test('retirer la date de clôture → le sondage reste ouvert (pas de closesAt envoyé)', async () => {
  const spy = okFetch();
  await renderModal();
  await fireEvent.press(screen.getByLabelText('Choisir la date'));
  await fireEvent.press(screen.getByText('Valider date'));
  await fireEvent.press(screen.getByLabelText('Retirer la date de clôture'));
  expect(screen.getByText('Sans date, le sondage reste ouvert.')).toBeOnTheScreen();

  await fireEvent.changeText(screen.getByLabelText('Question du sondage'), 'Q ?');
  await fireEvent.changeText(screen.getByLabelText('Option 1'), 'A');
  await fireEvent.changeText(screen.getByLabelText('Option 2'), 'B');
  await fireEvent.press(screen.getByText('Publier'));
  await waitFor(() => expect(onPublished).toHaveBeenCalled());
  expect(sentBody(spy).poll.closesAt).toBeUndefined();
});

test('2 options au départ, « Ajouter une option » en ajoute, la croix en retire (2 minimum)', async () => {
  await renderModal();
  expect(screen.getByText('Nouveau sondage')).toBeOnTheScreen();
  expect(screen.getByLabelText('Option 2')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Retirer l’option 1')).toBeNull(); // 2 minimum

  await fireEvent.press(screen.getByLabelText('Ajouter une option'));
  expect(screen.getByLabelText('Option 3')).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Retirer l’option 3'));
  expect(screen.queryByLabelText('Option 3')).toBeNull();
});

test('jusqu’à 20 options : le « + » disparaît ensuite', async () => {
  await renderModal();
  for (let i = 0; i < 18; i++) await fireEvent.press(screen.getByLabelText('Ajouter une option'));
  expect(screen.getByLabelText('Option 20')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Ajouter une option')).toBeNull();
});

test.each([
  ['sans question', { question: '', options: ['A', 'B'] }, 'Écris une question.'],
  [
    'avec une option vide',
    { question: 'Q ?', options: ['A', ''] },
    'Remplis chaque option ou retire celles en trop.',
  ],
  [
    'avec deux options identiques',
    { question: 'Q ?', options: ['Pizzas', ' pizzas'] },
    'Deux options sont identiques.',
  ],
])('refuse de publier %s', async (_label, form, message) => {
  const spy = okFetch();
  await renderModal();
  await fireEvent.changeText(screen.getByLabelText('Question du sondage'), form.question);
  await fireEvent.changeText(screen.getByLabelText('Option 1'), form.options[0]);
  await fireEvent.changeText(screen.getByLabelText('Option 2'), form.options[1]);
  await fireEvent.press(screen.getByText('Publier'));
  expect(screen.getByText(message)).toBeOnTheScreen();
  expect(spy).not.toHaveBeenCalled();
});

test('publie : POST /events/:id/publications avec la question, les options et le choix multiple', async () => {
  const spy = okFetch();
  await renderModal();
  await fireEvent.changeText(screen.getByLabelText('Question du sondage'), ' On mange quoi ? ');
  await fireEvent.changeText(screen.getByLabelText('Option 1'), 'Pizzas');
  await fireEvent.changeText(screen.getByLabelText('Option 2'), ' Raclette ');
  await fireEvent.press(screen.getByRole('switch')); // plusieurs choix possibles
  await fireEvent.press(screen.getByText('Publier'));

  await waitFor(() => expect(onPublished).toHaveBeenCalledWith({ _id: 'poll1', kind: 'poll' }));
  expect(String(spy.mock.calls[0][0])).toBe('http://backend.test/events/ev1/publications');
  expect(sentBody(spy)).toEqual({
    kind: 'poll',
    poll: {
      question: 'On mange quoi ?',
      options: [{ label: 'Pizzas' }, { label: 'Raclette' }],
      multipleChoice: true,
    },
  });
});

test('date de clôture facultative : choisie avec Date et Heure, puis envoyée', async () => {
  const spy = okFetch();
  await renderModal();
  expect(screen.getByText('Sans date, le sondage reste ouvert.')).toBeOnTheScreen();
  expect(screen.getByText('Date')).toBeOnTheScreen(); // champs vides
  expect(screen.getByText('Heure')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Choisir la date'));
  await fireEvent.press(screen.getByText('Valider date'));
  await fireEvent.press(screen.getByLabelText("Choisir l'heure"));
  await fireEvent.press(screen.getByText('Valider time'));
  expect(screen.getByText('15/01/2030')).toBeOnTheScreen(); // même affichage que la modification d'un event
  expect(screen.getByText('19:30')).toBeOnTheScreen();
  expect(screen.queryByText('Sans date, le sondage reste ouvert.')).toBeNull();
  expect(screen.getByLabelText('Retirer la date de clôture')).toBeOnTheScreen();

  await fireEvent.changeText(screen.getByLabelText('Question du sondage'), 'Q ?');
  await fireEvent.changeText(screen.getByLabelText('Option 1'), 'A');
  await fireEvent.changeText(screen.getByLabelText('Option 2'), 'B');
  await fireEvent.press(screen.getByText('Publier'));

  await waitFor(() => expect(onPublished).toHaveBeenCalled());
  expect(sentBody(spy).poll.closesAt).toBe(new Date(2030, 0, 15, 19, 30).toISOString());
});
