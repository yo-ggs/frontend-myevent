import { render, screen, fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import app, { markTipsSeen, resetTips } from '../reducers/app';

// jest.setup.js remplace CoachMarks par un faux pour les tests des écrans : ici, on teste le vrai
const { default: CoachMarks, CoachTarget } = jest.requireActual('../components/CoachMarks');

const steps = [
  { title: 'Crée ton premier event', text: 'Appuie ici pour créer un événement.' },
  { title: 'Tes notifications', text: 'Les invitations arrivent ici.' },
];

function makeStore(tipsSeen: string[] = []) {
  return configureStore({
    reducer: { app },
    preloadedState: {
      app: { value: { onboardingDone: true, pendingInviteToken: null, tipsSeen } },
    },
  });
}

async function show(store = makeStore(), tips = steps) {
  await render(
    <Provider store={store}>
      <CoachMarks screen='home' steps={tips} />
    </Provider>,
  );
  return store;
}

test('les bulles s’enchaînent puis l’écran est marqué comme vu', async () => {
  const store = await show();

  // La 1re bulle arrive après un court délai (le temps que l'écran se place)
  expect(await screen.findByText('Crée ton premier event')).toBeTruthy();
  expect(screen.getByText('1 / 2')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: /Suivant/ }));
  expect(screen.getByText('Tes notifications')).toBeTruthy();
  expect(screen.getByText('2 / 2')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Passer/ })).toBeNull(); // dernière bulle

  await fireEvent.press(screen.getByRole('button', { name: /C’est compris/ }));
  expect(screen.queryByText('Tes notifications')).toBeNull();
  expect(store.getState().app.value.tipsSeen).toEqual(['home']);
});

test('Passer ferme les bulles et marque l’écran comme vu', async () => {
  const store = await show();

  await fireEvent.press(await screen.findByRole('button', { name: /Passer/ }));

  expect(screen.queryByText('Crée ton premier event')).toBeNull();
  expect(store.getState().app.value.tipsSeen).toEqual(['home']);
});

test('Précédent revient à la bulle d’avant (absent sur la 1re)', async () => {
  await show();

  await screen.findByText('Crée ton premier event');
  expect(screen.queryByRole('button', { name: /Précédent/ })).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: /Suivant/ }));
  expect(screen.getByText('Tes notifications')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: /Précédent/ }));
  expect(screen.getByText('Crée ton premier event')).toBeTruthy();
  expect(screen.getByText('1 / 2')).toBeTruthy();
});

test('un écran déjà vu n’affiche plus ses bulles', async () => {
  await show(makeStore(['home']));

  await new Promise((resolve) => setTimeout(resolve, 800)); // plus que le délai d'ouverture
  expect(screen.queryByText('Crée ton premier event')).toBeNull();
});

test('une étape dont l’élément n’est pas affiché est sautée', async () => {
  const store = makeStore();
  await render(
    <Provider store={store}>
      <CoachTarget id='test.visible'>
        <Text>Bouton</Text>
      </CoachTarget>
      <CoachMarks
        screen='home'
        steps={[
          { target: 'test.absent', title: 'Absent', text: 'Pas sur cet écran.' },
          { target: 'test.visible', title: 'Visible', text: 'Bien là.' },
        ]}
      />
    </Provider>,
  );

  expect(await screen.findByText('Visible')).toBeTruthy();
  expect(screen.getByText('1 / 1')).toBeTruthy();
  expect(screen.queryByText('Absent')).toBeNull();
});

test('reducer : un écran n’est enregistré qu’une fois, resetTips remet tout à zéro', () => {
  let state = app(undefined, markTipsSeen('home'));
  state = app(state, markTipsSeen('home'));
  expect(state.value.tipsSeen).toEqual(['home']);

  // État sauvegardé avant l'ajout des bulles : pas de tipsSeen
  const old = { value: { onboardingDone: true, pendingInviteToken: null } };
  expect(app(old, markTipsSeen('explore')).value.tipsSeen).toEqual(['explore']);

  expect(app(state, resetTips()).value.tipsSeen).toEqual([]);
});
