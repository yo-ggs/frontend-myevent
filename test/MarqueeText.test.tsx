import { act, fireEvent, render, screen } from '@testing-library/react-native';
import MarqueeText from '../components/ui/MarqueeText';

// Le titre qui défile (components/ui/MarqueeText.tsx). On simule les largeurs mesurées
// (onLayout, onContentSizeChange) et on avance le temps avec de fausses horloges.

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const wait = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

// Largeur disponible (boîte) et largeur réelle du texte
const measure = async (boxWidth: number, textWidth: number) => {
  await fireEvent(screen.getByTestId('marquee-box'), 'layout', {
    nativeEvent: { layout: { width: boxWidth, height: 30, x: 0, y: 0 } },
  });
  await fireEvent(screen.getByTestId('marquee-copy'), 'layout', {
    nativeEvent: { layout: { width: textWidth, height: 30, x: 0, y: 0 } },
  });
};

// Décalage horizontal actuel du texte
const translateX = () => {
  const { style } = screen.getByTestId('marquee-text').props;
  const transform = (Array.isArray(style) ? Object.assign({}, ...style) : style).transform;
  return transform[0].translateX;
};

test('affiche le texte en entier, sur une ligne', async () => {
  await render(<MarqueeText>Anniversaire surprise de Lou 30</MarqueeText>);
  expect(screen.getByText('Anniversaire surprise de Lou 30')).toBeOnTheScreen();
});

test('align : centré par défaut, à gauche avec align="left"', async () => {
  const justify = () =>
    screen.getByTestId('marquee-scroll').props.contentContainerStyle.justifyContent;

  const { rerender } = await render(<MarqueeText>Apéro</MarqueeText>);
  expect(justify()).toBe('center');

  await rerender(<MarqueeText align="left">Apéro</MarqueeText>);
  expect(justify()).toBe('flex-start');
});

test('texte qui tient dans la largeur → il ne bouge pas', async () => {
  const loop = jest.spyOn(require('react-native').Animated, 'loop');
  await render(<MarqueeText>Apéro</MarqueeText>);
  await measure(200, 80);

  await wait(10000);
  expect(loop).not.toHaveBeenCalled();
  expect(translateX()).toBe(0);
});

test('inset (largeur cachée sous des boutons) → défile dès que le texte dépasse la partie visible', async () => {
  const loop = jest.spyOn(require('react-native').Animated, 'loop');
  const { rerender } = await render(<MarqueeText inset={26}>Soirée électro</MarqueeText>);
  // boîte de 200 px, 26 px cachés de chaque côté → 148 px visibles : un texte de 140 px tient
  await measure(200, 140);
  await wait(10000);
  expect(loop).not.toHaveBeenCalled();
  expect(translateX()).toBe(0);

  // texte de 160 px : il tient dans la boîte, mais pas dans la partie visible → il défile
  await rerender(<MarqueeText inset={26}>Soirée électro</MarqueeText>);
  await measure(200, 160);
  await wait(10000);
  expect(loop).toHaveBeenCalled();
});

// Avec useNativeDriver, la position n'est pas visible dans les tests :
// on vérifie les étapes de l'animation demandée à Animated.
test('texte trop long → il part du centre, puis défile en continu vers la gauche (en boucle)', async () => {
  const { Animated } = require('react-native');
  const timing = jest.spyOn(Animated, 'timing');
  const loop = jest.spyOn(Animated, 'loop');
  const steps = () =>
    timing.mock.calls.map(([, config]) => {
      const { toValue, duration } = config as { toValue: number; duration: number };
      return [toValue, duration];
    });
  await render(<MarqueeText>Anniversaire surprise de Lou 30</MarqueeText>);
  // boîte de 200 px : départ au centre (100 px) ; texte de 300 px + espace de 48 px = 348 px
  await measure(200, 300);

  // entrée : du centre (100) jusqu'à -348 → 448 px en 8,96 s ; la boucle n'a pas encore démarré
  expect(steps()).toEqual([[-348, 8960]]);
  expect(loop).not.toHaveBeenCalled();

  // fin de l'entrée → boucle de 0 à -348 (348 px en 6,96 s), jamais de retour en arrière
  await wait(9000);
  expect(loop).toHaveBeenCalledTimes(1);
  expect(steps()).toEqual([
    [-348, 8960],
    [-348, 6960],
  ]);
});

test('texte trop long → une 2e copie suit la 1re (cachée aux lecteurs d’écran)', async () => {
  await render(<MarqueeText>Anniversaire surprise de Lou 30</MarqueeText>);
  expect(
    screen.getAllByText('Anniversaire surprise de Lou 30', { includeHiddenElements: true }),
  ).toHaveLength(1);

  await measure(200, 300);
  expect(
    screen.getAllByText('Anniversaire surprise de Lou 30', { includeHiddenElements: true }),
  ).toHaveLength(2);
  expect(screen.getAllByText('Anniversaire surprise de Lou 30')).toHaveLength(1);
});

test('l’animation s’arrête quand le composant disparaît', async () => {
  const stop = jest.spyOn(require('react-native').Animated.Value.prototype, 'stopAnimation');
  const { unmount } = await render(<MarqueeText>Anniversaire surprise de Lou 30</MarqueeText>);
  await measure(200, 300);

  stop.mockClear();
  await act(async () => unmount());
  expect(stop).toHaveBeenCalled();
});
