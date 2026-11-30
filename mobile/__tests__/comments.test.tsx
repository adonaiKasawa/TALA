import React from 'react';
import Renderer from 'react-test-renderer';
import { TextInput } from 'react-native';
import { CommentSheet } from '../src/feed/CommentSheet';
import type { FeedItem, Send } from '../src/feed/api';
jest.setTimeout(30000);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/components/useReducedMotion', () => ({
  useReducedMotion: () => true,
}));
const item: FeedItem = {
  id: 'video-a',
  title: 'TALA',
  description: '',
  kind: 'short',
  duration: 20,
  hashtags: [],
  creator: { id: 'author', username: 'nadia', displayName: 'Nadia' },
  audio: { label: 'Son original', creator: 'nadia' },
};
const comment = {
  id: 'comment-a',
  text: 'Une question',
  parentId: null,
  author: { username: 'nadia' },
  canDelete: false,
  liked: false,
  likes: 2,
};
async function mount(send: Send) {
  let renderer!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    renderer = Renderer.create(
      <CommentSheet item={item} send={send} visible close={jest.fn()} />,
    );
  });
  await Renderer.act(async () => {
    jest.advanceTimersByTime(1);
  });
  return renderer;
}
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
test('les commentaires et réponses partagent le vrai curseur et dédupliquent les pages', async () => {
  const child = {
    ...comment,
    id: 'reply-a',
    parentId: comment.id,
    text: 'Une réponse',
  };
  const send = jest.fn(async (path: string) =>
    path.includes('?cursor=')
      ? { items: [comment, child], nextCursor: null }
      : { items: [comment], nextCursor: 'page 2' },
  );
  const renderer = await mount(send as Send);
  try {
    const more = renderer.root.findByProps({
      accessibilityLabel: 'Voir plus de commentaires',
    });
    await Renderer.act(async () => {
      more.props.onPress();
      more.props.onPress();
    });
    expect(
      send.mock.calls.filter(([path]) => path.includes('?cursor=page%202')),
    ).toHaveLength(1);
    expect(
      renderer.root
        .findByType(require('react-native').FlatList)
        .props.data.map((row: { id: string }) => row.id),
    ).toEqual(['comment-a', 'reply-a']);
  } finally {
    await Renderer.act(async () => renderer.unmount());
  }
});
test('un double appui ne publie qu’une fois et un échec conserve le brouillon', async () => {
  let reject!: (error: Error) => void;
  const send = jest.fn((_: string, method?: string) =>
    method === 'POST'
      ? new Promise((resolveUnused, no) => {
          reject = no;
        })
      : Promise.resolve({ items: [], nextCursor: null }),
  );
  const renderer = await mount(send as Send);
  try {
    await Renderer.act(async () =>
      renderer.root.findByType(TextInput).props.onChangeText('Mon commentaire'),
    );
    await Renderer.act(async () => {
      const publish = renderer.root.findByProps({
        accessibilityLabel: 'Publier le commentaire',
      });
      publish.props.onPress();
      publish.props.onPress();
    });
    expect(
      send.mock.calls.filter(([, method]) => method === 'POST'),
    ).toHaveLength(1);
    await Renderer.act(async () => reject(new Error('Connexion interrompue')));
    expect(renderer.root.findByType(TextInput).props.value).toBe(
      'Mon commentaire',
    );
    expect(
      renderer.root.findByProps({ accessibilityRole: 'alert' }).props.children,
    ).toBe('Connexion interrompue');
  } finally {
    await Renderer.act(async () => renderer.unmount());
  }
});
test('le like utilise le contrat communautaire et affiche la confirmation serveur', async () => {
  const send = jest.fn(async () => ({ items: [comment], nextCursor: null }));
  const renderer = await mount(send as Send);
  try {
    await Renderer.act(async () =>
      renderer.root
        .findByProps({ accessibilityLabel: 'Aimer le commentaire de @nadia' })
        .props.onPress(),
    );
    expect(send).toHaveBeenCalledWith('/comments/comment-a/like', 'PUT');
    expect(
      renderer.root.findByProps({
        accessibilityLabel: 'Retirer le like du commentaire de @nadia',
      }).props.accessibilityState.selected,
    ).toBe(true);
  } finally {
    await Renderer.act(async () => renderer.unmount());
  }
});
test('la suppression contextuelle attend une confirmation et retire le fil de réponses', async () => {
  const owner = { ...comment, canDelete: true };
  const child = { ...comment, id: 'reply-a', parentId: comment.id };
  const send = jest.fn(async () => ({
    items: [owner, child],
    nextCursor: null,
  }));
  const renderer = await mount(send as Send);
  const press = (accessibilityLabel: string) =>
    renderer.root.findByProps({ accessibilityLabel }).props.onPress();
  try {
    await Renderer.act(async () => press('Options du commentaire de @nadia'));
    await Renderer.act(async () => press('Supprimer le commentaire'));
    await Renderer.act(async () => press('Annuler'));
    expect(send).not.toHaveBeenCalledWith(
      '/videos/video-a/comments/comment-a',
      'DELETE',
    );
    await Renderer.act(async () => press('Options du commentaire de @nadia'));
    await Renderer.act(async () => press('Supprimer le commentaire'));
    await Renderer.act(async () => press('Confirmer la suppression'));
    expect(send).toHaveBeenCalledWith(
      '/videos/video-a/comments/comment-a',
      'DELETE',
    );
    expect(
      renderer.root.findByType(require('react-native').FlatList).props.data,
    ).toEqual([]);
  } finally {
    await Renderer.act(async () => renderer.unmount());
  }
});
test('une réponse réseau ancienne ne remplace pas les commentaires de la vidéo suivante', async () => {
  let resolve!: (value: unknown) => void;
  const send = jest.fn((path: string) =>
    path.includes('video-a')
      ? new Promise(yes => {
          resolve = yes;
        })
      : Promise.resolve({
          items: [
            { ...comment, id: 'video-b-comment', text: 'Sur la vidéo B' },
          ],
          nextCursor: null,
        }),
  );
  const renderer = await mount(send as Send);
  try {
    await Renderer.act(async () =>
      renderer.update(
        <CommentSheet
          item={{ ...item, id: 'video-b' }}
          send={send as Send}
          visible
          close={jest.fn()}
        />,
      ),
    );
    await Renderer.act(async () => {
      jest.advanceTimersByTime(1);
    });
    await Renderer.act(async () =>
      resolve({ items: [comment], nextCursor: null }),
    );
    expect(
      renderer.root
        .findByType(require('react-native').FlatList)
        .props.data.map((row: { id: string }) => row.id),
    ).toEqual(['video-b-comment']);
  } finally {
    await Renderer.act(async () => renderer.unmount());
  }
});
