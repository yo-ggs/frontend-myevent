import { formatExploreDistance } from '../utils/explore';

// Distance affichée dans Explorer (liste et carte) : en mètres sous 1 km, sinon en km avec une virgule
describe('formatExploreDistance', () => {
  test.each([
    [0, '0 m'],
    [42, '40 m'],
    [800, '800 m'],
    [843, '840 m'],
    [994, '990 m'],
    [995, '1 km'], // arrondi à 1000 m → on passe en km
    [1000, '1 km'],
    [1800, '1,8 km'],
    [3149, '3,1 km'],
    [12000, '12 km'],
  ])('%s m → %s', (meters, text) => {
    expect(formatExploreDistance(meters)).toBe(text);
  });
});
