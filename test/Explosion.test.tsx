import { act, render } from '@testing-library/react-native';

// Le VRAI composant Explosion (jest.setup.js le remplace par un faux pour les autres tests) :
// on vérifie que la fenêtre → le logo animé → onFinish s'enchaînent bien.
const { default: Explosion } = jest.requireActual('../components/ui/Explosion');

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const wait = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

test.each([true, false])(
  'visible (withBackground = %s) → onFinish appelé une seule fois, à la fin (~2 s)',
  async (withBackground) => {
    const onFinish = jest.fn();
    await render(<Explosion visible withBackground={withBackground} onFinish={onFinish} />);

    await wait(1000);
    expect(onFinish).not.toHaveBeenCalled();

    await wait(2000);
    expect(onFinish).toHaveBeenCalledTimes(1);
  },
);

test('cachée → rien ne se joue, onFinish jamais appelé', async () => {
  const onFinish = jest.fn();
  await render(<Explosion visible={false} onFinish={onFinish} />);
  await wait(4000);
  expect(onFinish).not.toHaveBeenCalled();
});
