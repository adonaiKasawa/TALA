import React from 'react';
import Renderer from 'react-test-renderer';
import { PublicProfileScreen } from '../src/screens/PublicProfileScreen';
import { Text } from 'react-native';
import { VideoGrid, VideoTile } from '../src/screens/VideoGrid';
import { feedRequest } from '../src/feed/api';
import { InboxScreen } from '../src/screens/InboxScreen';
import { request } from '../src/services/session';
import { PeopleSheet } from '../src/social/PeopleSheet';
import { PrivateCollections, ProfilePins } from '../src/social/ProfileTools';
import { Action, Button } from '../src/components/ui';
jest.mock('@react-native-documents/picker', () => ({}));
jest.mock('react-native-blob-util', () => ({}));
jest.mock('../src/feed/api', () => ({ feedRequest: jest.fn() }));
jest.mock('../src/services/session', () => ({ request: jest.fn() }));
jest.mock('../src/notifications/push', () => ({
  enablePush: jest.fn(),
  disablePush: jest.fn(),
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.setTimeout(30000);
const overview = {
  profile: {
    id: 'p',
    username: 'a.b',
    displayName: 'A B',
    avatarUrl: null,
    isPrivate: true,
  },
  own: false,
  canViewContent: false,
  canMessage: false,
  relation: {
    following: false,
    followRequested: true,
    blocked: false,
    muted: false,
    restricted: false,
  },
  counts: { videos: null, followers: null, following: null },
  pinned: [],
  items: [],
};
afterEach(() => jest.clearAllMocks());
test('épingler depuis le profil utilise la position libre et recharge le profil', async () => {
  jest
    .mocked(request)
    .mockResolvedValueOnce({
      items: [
        { id: 'draft', title: 'Brouillon', status: 'ready' },
        { id: 'published', title: 'Publication', status: 'published' },
      ],
    })
    .mockResolvedValue({});
  const close = jest.fn(),
    changed = jest.fn();
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(
      <ProfilePins
        pinned={[{ id: 'first', title: 'Première', pinnedRank: 1 }]}
        close={close}
        changed={changed}
      />,
    );
  });
  try {
    expect(
      tree.root
        .findAllByType(Text)
        .some(node => node.props.children === 'Brouillon'),
    ).toBe(false);
    const row = tree.root.findAll(
      node =>
        node.props.accessibilityRole === 'button' &&
        node.props.onPress &&
        node
          .findAllByType(Text)
          .some(text => text.props.children === 'Publication'),
    )[0];
    await Renderer.act(async () => row.props.onPress());
    const action = tree.root
      .findAllByType(Action)
      .find(node => node.props.title === 'Épingler la publication')!;
    await Renderer.act(async () => action.props.work());
    expect(request).toHaveBeenCalledWith(
      '/videos/published/pin',
      'api',
      'PUT',
      { rank: 2 },
    );
    expect(changed).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
  } finally {
    await Renderer.act(async () => tree.unmount());
  }
});

test('une collection ajoute et retire un favori puis actualise son contenu', async () => {
  const video = { id: 'film', title: 'Film' };
  let added = false;
  jest.mocked(request).mockImplementation(async (path, _target, method) => {
    if (path === '/me/collections') return [{ id: 'list', name: 'À revoir' }];
    if (path === '/me/collections/list')
      return { id: 'list', name: 'À revoir', items: added ? [video] : [] };
    if (path === '/me/library?tab=favorites') return { items: [video] };
    if (path === '/me/collections/list/videos/film') {
      added = method === 'PUT';
      return {};
    }
    throw new Error(path);
  });
  jest.mocked(feedRequest).mockResolvedValue({ thumbnail: '' });
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(<PrivateCollections close={jest.fn()} />);
  });
  const work = (title: string) =>
    tree.root
      .findAllByType(Action)
      .find(node => node.props.title === title)!
      .props.work();
  try {
    await Renderer.act(async () =>
      tree.root
        .findAllByProps({ accessibilityLabel: 'Ouvrir À revoir' })[0]
        .props.onPress(),
    );
    await Renderer.act(async () => work('Ajouter depuis mes favoris'));
    await Renderer.act(async () => work('Ajouter Film'));
    expect(tree.root.findByType(VideoGrid).props.items).toEqual([video]);
    await Renderer.act(async () => work('Retirer Film'));
    expect(tree.root.findByType(VideoGrid).props.items).toEqual([]);
    expect(request).toHaveBeenCalledWith(
      '/me/collections/list/videos/film',
      'api',
      'DELETE',
    );
    expect(
      tree.root
        .findAllByType(Button)
        .some(node => node.props.title === 'Supprimer la collection'),
    ).toBe(true);
  } finally {
    await Renderer.act(async () => tree.unmount());
  }
});
test('le propriétaire peut accepter ou refuser ses demandes via le service réel', async () => {
  jest
    .mocked(feedRequest)
    .mockResolvedValueOnce([
      { from: { id: 'a', username: 'amina', displayName: 'Amina' } },
      { from: { id: 'b', username: 'bilal', displayName: 'Bilal' } },
    ])
    .mockResolvedValue({});
  const changed = jest.fn();
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(
      <PeopleSheet
        username="proprietaire"
        kind="requests"
        signedIn
        close={jest.fn()}
        onFollowersChange={changed}
      />,
    );
  });
  try {
    await Renderer.act(async () =>
      tree.root
        .findAllByProps({ accessibilityLabel: 'Refuser Bilal' })[0]
        .props.onPress(),
    );
    expect(feedRequest).toHaveBeenCalledWith(
      true,
      '/me/follow-requests/b',
      'PUT',
      { accept: false },
    );
    expect(changed).not.toHaveBeenCalled();
    await Renderer.act(async () =>
      tree.root
        .findAllByProps({ accessibilityLabel: 'Accepter Amina' })[0]
        .props.onPress(),
    );
    expect(feedRequest).toHaveBeenCalledWith(
      true,
      '/me/follow-requests/a',
      'PUT',
      { accept: true },
    );
    expect(changed).toHaveBeenCalledTimes(1);
    expect(
      tree.root
        .findAllByType(Text)
        .some(node => node.props.children === 'Aucune demande en attente'),
    ).toBe(true);
  } finally {
    await Renderer.act(async () => tree.unmount());
  }
});
test('un profil public charge la suite des deux formats sans dupliquer les publications', async () => {
  jest.mocked(feedRequest).mockImplementation(async (_signedIn, path) => {
    if (path.includes('/overview'))
      return {
        ...overview,
        canViewContent: true,
        counts: { videos: 3, followers: 0, following: 0 },
        items: [{ id: 'first', title: 'Première', kind: 'short' }],
      } as never;
    return {
      items: path.includes('kind=short')
        ? [
            { id: 'first', title: 'Première', kind: 'short' },
            { id: 'second', title: 'Deuxième', kind: 'short' },
          ]
        : [{ id: 'long', title: 'Longue', kind: 'long' }],
      nextCursor: null,
    } as never;
  });
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(<PublicProfileScreen username="a.b" signedIn />);
  });
  try {
    const more = tree.root.findAllByProps({
      accessibilityLabel: 'Charger les publications suivantes',
    })[0];
    await Renderer.act(async () => more.props.onPress());
    expect(
      tree.root
        .findByType(VideoGrid)
        .props.items.map((item: { id: string }) => item.id),
    ).toEqual(['first', 'second', 'long']);
  } finally {
    await Renderer.act(async () => tree.unmount());
  }
});
test('un profil privé conserve les compteurs masqués et la demande réelle sans grille', async () => {
  jest.mocked(feedRequest).mockResolvedValue(overview);
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(<PublicProfileScreen username="a.b" signedIn />);
  });
  expect(tree.root.findAllByType(VideoGrid)).toHaveLength(0);
  expect(JSON.stringify(tree.toJSON())).toContain('Demande envoyée');
  expect(feedRequest).toHaveBeenCalledWith(true, '/profiles/a.b/overview');
  await Renderer.act(async () => tree.unmount());
});
test('une tuile ne demande que la miniature, sans jeton de lecture', async () => {
  jest
    .mocked(feedRequest)
    .mockResolvedValue({ thumbnail: 'https://example.test/thumb.jpg' });
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(
      <VideoTile
        item={{ id: 'exclusive', title: 'Vidéo', views: 14 }}
        signedIn
        width={100}
        open={jest.fn()}
      />,
    );
  });
  expect(feedRequest).toHaveBeenCalledWith(true, '/videos/exclusive/thumbnail');
  expect(
    jest
      .mocked(feedRequest)
      .mock.calls.some(call => call[1].includes('playback')),
  ).toBe(false);
  await Renderer.act(async () => tree.unmount());
});
test('réception unifiée : une panne messages conserve les activités et ne déclenche aucune écriture', async () => {
  jest.mocked(request).mockImplementation(async path => {
    if (path.startsWith('/me/conversations')) throw Error('Hors connexion');
    return {
      items: [
        {
          id: 'n',
          kind: 'likes',
          action: 'like',
          createdAt: '2026-12-01T12:00:00Z',
          readAt: null,
          actor: { username: 'a', displayName: 'A' },
          video: { id: 'v', title: 'Vidéo', kind: 'short' },
        },
      ],
      unread: 1,
      nextCursor: null,
    };
  });
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(
      <InboxScreen onOpen={jest.fn()} changed={jest.fn()} />,
    );
  });
  try {
    const output = tree.root
      .findAllByType(Text)
      .map(node => node.props.children)
      .join(' ');
    expect(output).toContain('Réception partiellement disponible');
    expect(output).toContain('aimé votre vidéo');
    expect(
      jest
        .mocked(request)
        .mock.calls.every(call => !call[2] || call[2] === 'GET'),
    ).toBe(true);
  } finally {
    await Renderer.act(async () => tree.unmount());
  }
});
