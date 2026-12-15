import { act, render, screen } from '@testing-library/react-native';
import { LogoMark } from '../components/ui/Logo';

// Le logo animé (components/ui/Logo.tsx). On avance le temps avec de fausses horloges,
// pour vérifier quand onEnd est appelé sans attendre les vraies animations.

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

// Avance le temps de ms millisecondes
const wait = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

test('le logo est une image nommée « myEvent » pour les lecteurs d’écran', async () => {
  await render(<LogoMark size={48} animation="none" />);
  expect(screen.getByRole('image', { name: 'myEvent' })).toBeOnTheScreen();
});

test('pop + flottement → onEnd appelé une fois le pop fini (~1,2 s), pas avant', async () => {
  const onEnd = jest.fn();
  await render(<LogoMark size={48} onEnd={onEnd} />);

  await wait(500);
  expect(onEnd).not.toHaveBeenCalled(); // les confettis sortent encore

  await wait(1500);
  expect(onEnd).toHaveBeenCalledTimes(1);

  // Le flottement tourne en boucle : onEnd n'est pas rappelé
  await wait(6000);
  expect(onEnd).toHaveBeenCalledTimes(1);
});

test('explosion → onEnd appelé une seule fois, après les billes et la pause (~2 s)', async () => {
  const onEnd = jest.fn();
  await render(<LogoMark size={160} square={false} animation="explosion" onEnd={onEnd} />);

  await wait(1200);
  expect(onEnd).not.toHaveBeenCalled();

  await wait(1500);
  expect(onEnd).toHaveBeenCalledTimes(1);
});

test('sans animation → tout est en place, onEnd jamais appelé', async () => {
  const onEnd = jest.fn();
  await render(<LogoMark size={48} animation="none" onEnd={onEnd} />);
  await wait(3000);
  expect(onEnd).not.toHaveBeenCalled();
});

// Le « pop » de confettis (expo-audio est simulé dans jest.setup.js : mockPlayer)
const { mockPlayer } = jest.requireMock('expo-audio');

test('sound → le pop part quand les billes jaillissent (300 ms), pas avant', async () => {
  mockPlayer.play.mockClear();
  await render(<LogoMark size={48} animation="explosion" sound />);

  await wait(250);
  expect(mockPlayer.play).not.toHaveBeenCalled();

  await wait(100);
  expect(mockPlayer.play).toHaveBeenCalledTimes(1);
});

test('sans sound → aucun son', async () => {
  mockPlayer.play.mockClear();
  await render(<LogoMark size={48} animation="explosion" />);
  await wait(2000);
  expect(mockPlayer.play).not.toHaveBeenCalled();
});
