import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import user from '../reducers/user';
import PostReactions from '../components/publications/PostReactions';
import { Comment } from '../types/event';

const jen = { _id: 'u-jen', firstname: 'Jennifer', lastname: 'R' };
const me = { _id: 'u-me', firstname: 'Sam', lastname: 'Laurent' };
const comments: Comment[] = [
  {
    _id: 'c1',
    author: jen,
    content: 'Trop bien !',
    likes: ['u-lou'],
    createdAt: '2026-12-08T15:00:00.000Z',
  },
  {
    _id: 'c2',
    author: me,
    content: 'House et disco',
    likes: [],
    createdAt: '2026-12-08T16:00:00.000Z',
  },
];

// Utilisateur connecté (id "u-me", token "abc")
const renderReactions = (props: Partial<Parameters<typeof PostReactions>[0]> = {}) => {
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: {
        value: {
          token: 'abc',
          email: 'sam@test.fr',
          photos: [],
          profile: { id: 'u-me', firstname: 'Sam', lastname: 'Laurent', email: 'sam@test.fr' },
        },
      },
    },
  });
  return render(
    <Provider store={store}>
      <PostReactions
        publicationId="pub1"
        likes={['u-lou']}
        comments={comments}
        myId="u-me"
        canReact
        {...props}
      />
    </Provider>,
  );
};

// Simule le backend et garde l'historique des appels de ce test
const mockFetch = (body: object) => {
  const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ result: true, ...body }),
  } as Response);
  spy.mockClear();
  return spy;
};
const lastCall = (spy: jest.SpyInstance) => {
  const [url, init] = spy.mock.calls.at(-1)!;
  const request = init as RequestInit;
  return {
    url: String(url),
    method: request.method,
    body: request.body ? JSON.parse(String(request.body)) : undefined,
  };
};

afterEach(() => jest.restoreAllMocks());

test('cœur : j’aime → POST /publications/:id/like, cœur rose et compteur à jour', async () => {
  const spy = mockFetch({ liked: true, likes: ['u-lou', 'u-me'] });
  await renderReactions();
  expect(screen.getByLabelText('J’aime · 1 j’aime')).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('J’aime · 1 j’aime'));

  expect(await screen.findByLabelText('Je n’aime plus · 2 j’aime')).toBeOnTheScreen();
  expect(lastCall(spy)).toEqual({
    url: 'http://backend.test/publications/pub1/like',
    method: 'POST',
    body: undefined,
  });
});

test('cœur : je n’aime plus ; si le backend refuse, le compteur revient', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status: 403,
    json: async () => ({ result: false, error: 'Refusé' }),
  } as Response);
  const alert = jest.spyOn(Alert, 'alert');
  await renderReactions({ likes: ['u-me'] });

  await fireEvent.press(screen.getByLabelText('Je n’aime plus · 1 j’aime'));

  await waitFor(() => expect(alert).toHaveBeenCalledWith('Like impossible', 'Refusé'));
  expect(screen.getByLabelText('Je n’aime plus · 1 j’aime')).toBeOnTheScreen();
});

test('la bulle déplie les commentaires ; « Moi » et la poubelle sur mon commentaire seulement', async () => {
  await renderReactions();
  expect(screen.queryByText('Trop bien !')).toBeNull();

  await fireEvent.press(screen.getByLabelText('Voir les commentaires · 2'));

  expect(screen.getByText('Trop bien !')).toBeOnTheScreen();
  expect(screen.getByText('Moi')).toBeOnTheScreen();
  expect(screen.getByLabelText('Supprimer le commentaire de Moi')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Supprimer le commentaire de Jennifer R')).toBeNull();
});

test('organisateur / coorganisateur : poubelle sur tous les commentaires', async () => {
  await renderReactions({ canModerate: true });
  await fireEvent.press(screen.getByLabelText('Voir les commentaires · 2'));
  expect(screen.getByLabelText('Supprimer le commentaire de Jennifer R')).toBeOnTheScreen();
  expect(screen.getByLabelText('Supprimer le commentaire de Moi')).toBeOnTheScreen();
});

test('commenter → POST /publications/:id/comments, le commentaire s’ajoute en bas', async () => {
  const spy = mockFetch({
    comment: {
      _id: 'c3',
      author: me,
      content: 'Hâte !',
      likes: [],
      createdAt: new Date().toISOString(),
    },
  });
  await renderReactions();
  await fireEvent.press(screen.getByLabelText('Voir les commentaires · 2'));

  await fireEvent.changeText(screen.getByLabelText('Ajouter un commentaire'), '  Hâte !  ');
  await fireEvent.press(screen.getByLabelText('Envoyer le commentaire'));

  expect(await screen.findByText('Hâte !')).toBeOnTheScreen();
  expect(lastCall(spy)).toEqual({
    url: 'http://backend.test/publications/pub1/comments',
    method: 'POST',
    body: { content: 'Hâte !' },
  });
  expect(screen.getByLabelText('Masquer les commentaires · 3')).toBeOnTheScreen();
  expect(screen.getByLabelText('Ajouter un commentaire')).toHaveDisplayValue('');
});

test('supprimer mon commentaire → confirmation puis DELETE /publications/:id/comments/:commentId', async () => {
  const spy = mockFetch({});
  const alert = jest.spyOn(Alert, 'alert');
  await renderReactions();
  await fireEvent.press(screen.getByLabelText('Voir les commentaires · 2'));

  await fireEvent.press(screen.getByLabelText('Supprimer le commentaire de Moi'));
  expect(spy).not.toHaveBeenCalled(); // rien avant de confirmer
  const buttons = alert.mock.calls.at(-1)![2]!;
  await buttons.find((b) => b.text === 'Supprimer')!.onPress!();

  await waitFor(() => expect(screen.queryByText('House et disco')).toBeNull());
  expect(lastCall(spy)).toEqual({
    url: 'http://backend.test/publications/pub1/comments/c2',
    method: 'DELETE',
    body: undefined,
  });
});

test('j’aime un commentaire → POST /publications/:id/comments/:commentId/like', async () => {
  const spy = mockFetch({ liked: true, likes: ['u-lou', 'u-me'] });
  await renderReactions();
  await fireEvent.press(screen.getByLabelText('Voir les commentaires · 2'));

  await fireEvent.press(screen.getByLabelText('J’aime le commentaire de Jennifer R · 1'));

  expect(
    await screen.findByLabelText('Je n’aime plus le commentaire de Jennifer R · 2'),
  ).toBeOnTheScreen();
  expect(lastCall(spy).url).toBe('http://backend.test/publications/pub1/comments/c1/like');
});

test('sans participation confirmée : on voit les likes et commentaires, sans pouvoir réagir', async () => {
  const spy = mockFetch({});
  await renderReactions({ canReact: false });
  await fireEvent.press(screen.getByLabelText('J’aime · 1 j’aime'));
  expect(spy).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByLabelText('Voir les commentaires · 2'));
  expect(screen.getByText('Trop bien !')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Ajouter un commentaire')).toBeNull();
  expect(screen.getByText('Participe à l’event pour aimer et commenter.')).toBeOnTheScreen();
});
