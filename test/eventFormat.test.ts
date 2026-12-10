import { formatTitle, TITLE_MAX } from '../utils/eventFormat';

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
