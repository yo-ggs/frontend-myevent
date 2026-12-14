import { ReactElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import PostCard from '../components/publications/PostCard';
import { Publication } from '../types/event';

// Les likes et commentaires lisent le token dans Redux : on rend la carte dans un store
const renderCard = (ui: ReactElement) =>
  render(<Provider store={configureStore({ reducer: { user } })}>{ui}</Provider>);

// Un post avec n photos
const photo = (n: number) => ({
  url: `https://res.cloudinary.com/test/photo${n}.jpg`,
  publicId: `photo${n}`,
});
const postWith = (count: number): Publication =>
  ({
    _id: 'pub1',
    event: 'ev1',
    author: { _id: 'u1', firstname: 'Lou', lastname: 'Martin' },
    kind: 'post',
    pinned: false,
    createdAt: '2026-12-08T15:00:00.000Z',
    post: {
      content: 'Les photos',
      media: Array.from({ length: count }, (_, i) => photo(i + 1)),
      likes: [],
      comments: [],
    },
  }) as unknown as Publication;

test.each([1, 2, 3, 4])('%i photo(s) → %i case(s) dans la galerie', async (count) => {
  await renderCard(<PostCard publication={postWith(count)} />);
  expect(screen.getAllByLabelText(/^Voir la photo \d sur \d$/)).toHaveLength(count);
});

test('plus de 4 photos (anciens posts) → 4 cases et « +N » sur la dernière', async () => {
  await renderCard(<PostCard publication={postWith(6)} />);
  expect(screen.getAllByLabelText(/^Voir la photo \d sur 6$/)).toHaveLength(4);
  expect(screen.getByText('+2')).toBeOnTheScreen();
});

test('un appui sur une photo l’ouvre en plein écran, la croix la ferme', async () => {
  await renderCard(<PostCard publication={postWith(3)} />);
  expect(screen.queryByLabelText('Fermer la photo')).toBeNull();

  await fireEvent.press(screen.getByLabelText('Voir la photo 2 sur 3'));
  expect(screen.getByText('2/3')).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Fermer la photo'));
  expect(screen.queryByLabelText('Fermer la photo')).toBeNull();
});

test('sans droit, pas de bouton « ⋯ »', async () => {
  await renderCard(<PostCard publication={postWith(1)} />);
  expect(screen.queryByLabelText('Options du post')).toBeNull();
});
