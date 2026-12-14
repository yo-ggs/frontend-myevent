import { formatTitle, momentOfDay, TITLE_MAX } from '../utils/eventFormat';

// Moment de la journée selon l'heure de l'event (carte Explorer)
describe('momentOfDay', () => {
  const at = (hour: number, minute = 0) => new Date(2026, 11, 19, hour, minute).toISOString();

  test.each([
    [5, 0, 'Matinée'],
    [11, 59, 'Matinée'],
    [12, 0, 'Journée'],
    [17, 59, 'Journée'],
    [18, 0, 'Soirée'],
    [23, 30, 'Soirée'],
    [2, 0, 'Soirée'],
    [4, 59, 'Soirée'],
  ])('%sh%s → %s', (hour, minute, moment) => {
    expect(momentOfDay(at(hour, minute))).toBe(moment);
  });
});

// Titre d'un event : 16 caractères par ligne, 2 lignes maximum (32 au total)
describe('formatTitle', () => {
  test('titre court : une seule ligne', () => {
    expect(formatTitle('Rooftop d’hiver')).toBe('Rooftop d’hiver');
  });

  test('coupe entre deux mots pour ne pas dépasser 16 caractères par ligne', () => {
    const result = formatTitle('Anniversaire de Lou au parc');
    expect(result.split('\n')).toEqual(['Anniversaire de', 'Lou au parc']);
    result.split('\n').forEach((line) => expect(line.length).toBeLessThanOrEqual(16));
  });

  test('un mot de plus de 16 lettres est coupé net', () => {
    expect(formatTitle('Anticonstitutionnellement')).toBe('Anticonstitution\nnellement');
  });

  test('ancien titre trop long : 2 lignes maximum, la 2e finit par « … »', () => {
    const lines = formatTitle('Une très longue soirée entre amis au bord du lac').split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith('…')).toBe(true);
  });

  test('la limite de saisie est de 32 caractères', () => {
    expect(TITLE_MAX).toBe(32);
  });
});
