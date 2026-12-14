/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { BackHandler } from 'react-native';
import App from '../App';
import { restore, request, signOut } from '../src/services/session';
import { Button } from '../src/components/ui';
import { FeedScreen } from '../src/screens/FeedScreen';
import { NotificationsScreen } from '../src/notifications/NotificationsScreen';
jest.mock('@react-native-documents/picker', () => ({}));
jest.mock('react-native-blob-util', () => ({}));
jest.mock('../src/notifications/push', () => ({
  disablePush: jest.fn(async () => {}),
  listenPush: jest.fn(async () => () => {}),
}));
jest.mock('../src/screens/VideosScreen', () => ({ VideosScreen: () => null }));
jest.mock('../src/screens/FeedScreen', () => ({ FeedScreen: () => null }));
jest.mock('../src/screens/SearchScreen', () => ({ SearchScreen: () => null }));
jest.mock('../src/screens/VideoGrid', () => ({ VideoGrid: () => null }));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'SvgMock',
  Path: 'PathMock',
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/services/session', () => ({
  restore: jest.fn(async () => false),
  request: jest.fn(),
  clearSession: jest.fn(),
  signIn: jest.fn(),
  signOut: jest.fn(),
  ClientError: class extends Error {},
}));

test('le retour Android retrouve la destination précédente avant de quitter le fil', async () => {
  let back: (() => boolean | null | undefined) | undefined;
  const listener = jest
    .spyOn(BackHandler, 'addEventListener')
    .mockImplementation((_event, handler) => {
      back = () => handler({} as Parameters<typeof handler>[0]);
      return { remove: jest.fn() };
    });
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    for (const label of ['Explorer', 'Profil']) {
      await ReactTestRenderer.act(async () => {
        renderer.root
          .findAllByProps({ accessibilityLabel: label })[0]
          .props.onPress();
      });
    }
    await ReactTestRenderer.act(async () => {
      expect(back?.()).toBe(true);
    });
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Explorer' })[0].props
        .accessibilityState.selected,
    ).toBe(true);
    await ReactTestRenderer.act(async () => {
      expect(back?.()).toBe(true);
    });
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Accueil' })[0].props
        .accessibilityState.selected,
    ).toBe(true);
    expect(back?.()).toBe(false);
  } finally {
    if (renderer) await ReactTestRenderer.act(async () => renderer.unmount());
    listener.mockRestore();
  }
});

test('présente les parcours natifs de connexion et inscription sans données techniques', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  await ReactTestRenderer.act(async () => {
    renderer!.root
      .findAllByProps({ accessibilityLabel: 'Profil' })[0]
      .props.onPress();
  });
  const tree = JSON.stringify(renderer!.toJSON());
  expect(tree).toContain('Se connecter');
  expect(tree).toContain('Créer un compte');
  expect(tree).not.toContain('refreshToken');
  await ReactTestRenderer.act(() => {
    renderer!.unmount();
  });
}, 30000);
test('se déconnecter revient au fil public ; seul le clic Profil ouvre les parcours de connexion', async () => {
  jest.mocked(restore).mockResolvedValueOnce(true);
  jest.mocked(request).mockImplementation(async path =>
    path.endsWith('/overview')
      ? { profile: { verified: false }, pinned: [], items: [] }
      : path === '/me/notifications'
      ? { items: [], unread: 0, nextCursor: null }
      : path === '/me/notification-settings'
      ? { items: [], push: { fcm: false, web: false } }
      : path.startsWith('/me/library')
      ? {
          items: [],
          stats: {
            videos: 0,
            reposts: 0,
            favorites: 0,
            followers: 0,
            following: 0,
          },
        }
      : path === '/account/me'
      ? { id: 'account', email: 'test@example.test', mfaEnabled: false }
      : {
          id: 'profile',
          username: 'nadia',
          displayName: 'Nadia',
          bio: '',
          avatarUrl: null,
          isPrivate: false,
          links: [],
          preferences: {
            country: 'CD',
            languages: ['fr'],
            interests: [],
            locale: 'fr',
          },
        },
  );
  jest.mocked(signOut).mockResolvedValue(undefined);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    const openLong = async () => {
      await ReactTestRenderer.act(async () =>
        renderer.root.findByType(FeedScreen).props.onNotifications(),
      );
      await ReactTestRenderer.act(async () =>
        renderer.root.findByType(NotificationsScreen).props.onOpen({
          video: { id: 'target-long', kind: 'long' },
          actor: null,
        }),
      );
      expect(renderer.root.findByType(FeedScreen).props.initialVideo).toBe(
        'target-long',
      );
    };
    await openLong();
    await ReactTestRenderer.act(async () =>
      renderer.root
        .findAllByProps({ accessibilityLabel: 'Accueil' })[0]
        .props.onPress(),
    );
    expect(
      renderer.root.findByType(FeedScreen).props.initialVideo,
    ).toBeUndefined();
    await openLong();
    await ReactTestRenderer.act(async () =>
      renderer.root
        .findAllByProps({ accessibilityLabel: 'Profil' })[0]
        .props.onPress(),
    );
    await ReactTestRenderer.act(async () =>
      renderer.root
        .findAllByProps({ accessibilityLabel: 'Paramètres du compte' })[0]
        .props.onPress(),
    );
    await ReactTestRenderer.act(async () =>
      renderer.root
        .findAllByType(Button)
        .find(button => button.props.title === 'Déconnexion')!
        .props.onPress(),
    );
    expect(signOut).toHaveBeenCalled();
    expect(
      renderer.root.findByType(FeedScreen).props.initialVideo,
    ).toBeUndefined();
    expect(renderer.root.findByType(FeedScreen).props.signedIn).toBe(false);
    expect(JSON.stringify(renderer.toJSON())).not.toContain('Créer un compte');
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Accueil' })[0].props
        .accessibilityState.selected,
    ).toBe(true);
    await ReactTestRenderer.act(async () =>
      renderer.root
        .findAllByProps({ accessibilityLabel: 'Profil' })[0]
        .props.onPress(),
    );
    expect(JSON.stringify(renderer.toJSON())).toContain('Créer un compte');
  } finally {
    if (renderer) await ReactTestRenderer.act(async () => renderer.unmount());
  }
});
