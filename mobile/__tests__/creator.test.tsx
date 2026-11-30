import React from 'react';
import Renderer from 'react-test-renderer';
import { Text } from 'react-native';
import { CreatorScreen } from '../src/creator/CreatorScreen';
import { request } from '../src/services/session';
import { Button, Field, confirm } from '../src/components/ui';
jest.mock('../src/services/session', () => ({ request: jest.fn() }));
jest.mock('../src/components/ui', () => ({
  ...jest.requireActual('../src/components/ui'),
  confirm: jest.fn(async () => false),
}));
const video = {
  id: 'mine',
  title: 'Un regard sur Kinshasa',
  description: 'Une histoire',
  kind: 'long',
  status: 'published',
  visibility: 'public',
  createdAt: '2026-11-20T12:00:00Z',
  publishedAt: '2026-11-20T12:00:00Z',
  duration: 120,
  lifetimeViews: 49,
  periodViews: 7,
  watchSeconds: 30,
  thumbnail: null,
  uploadedBytes: 1000,
  size: 1000,
};
const totals = { videos: 1, lifetimeViews: 49, views: 7, watchSeconds: 30 };
const overview = {
  period: {
    days: 28,
    start: '2026-10-24T00:00:00Z',
    end: '2026-11-20T12:00:00Z',
    trackingStartedAt: '2026-11-20T10:00:00Z',
    timeZone: 'UTC',
  },
  totals: { ...totals, followers: 8, followersGained: 2 },
  formats: {
    short: { videos: 0, lifetimeViews: 0, views: 0, watchSeconds: 0 },
    long: totals,
  },
  statuses: { drafts: 0, processing: 0, ready: 0, published: 1, failed: 0 },
  series: [{ day: '2026-11-20', views: 7, watchSeconds: 30 }],
  monetization: { available: false },
  moderation: { available: false },
};
beforeEach(() => {
  jest
    .mocked(request)
    .mockReset()
    .mockImplementation(async path =>
      path.includes('/overview')
        ? overview
        : { items: [video], total: 1, nextCursor: null },
    );
  jest.mocked(confirm).mockReset().mockResolvedValue(false);
});
test('les statistiques et formats viennent de l’API ; la période et la bibliothèque restent accessibles', async () => {
  let renderer!: Renderer.ReactTestRenderer;
  const library = jest.fn(),
    opened = jest.fn();
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(
        <CreatorScreen openVideo={opened} openLibrary={library} />,
      );
    });
    const text = renderer.root
      .findAllByType(Text)
      .map(node =>
        [node.props.children]
          .flat(Infinity)
          .filter(
            value => typeof value === 'string' || typeof value === 'number',
          )
          .join(''),
      )
      .join('\n');
    expect(text).toContain('Vues sur la période');
    expect(text).toContain('49 vues cumulées');
    expect(text).toContain('La monétisation n’est pas encore activée.');
    await Renderer.act(async () =>
      renderer.root
        .findByProps({ accessibilityLabel: '7 jours' })
        .props.onPress(),
    );
    expect(request).toHaveBeenCalledWith('/me/creator/overview?days=7');
    await Renderer.act(async () =>
      renderer.root
        .findAllByType(Button)
        .find(node => node.props.title === 'Bibliothèque des imports')!
        .props.onPress(),
    );
    expect(library).toHaveBeenCalledTimes(1);
    await Renderer.act(async () =>
      renderer.root
        .findAllByType(Button)
        .find(node => node.props.title.startsWith('Voir «'))!
        .props.onPress(),
    );
    expect(opened).toHaveBeenCalledWith(video);
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
  }
});
test('modifier les informations conserve le format et ne déclenche ni création ni publication', async () => {
  let renderer!: Renderer.ReactTestRenderer;
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(
        <CreatorScreen openVideo={jest.fn()} openLibrary={jest.fn()} />,
      );
    });
    await Renderer.act(async () =>
      renderer.root
        .findAllByType(Button)
        .find(node => node.props.title.startsWith('Modifier «'))!
        .props.onPress(),
    );
    await Renderer.act(async () =>
      renderer.root
        .findAllByType(Field)
        .find(node => node.props.label === 'Titre de la vidéo')!
        .props.onChangeText('Titre corrigé'),
    );
    await Renderer.act(async () =>
      renderer.root
        .findByProps({ accessibilityLabel: 'Privée' })
        .props.onPress(),
    );
    await Renderer.act(async () =>
      renderer.root
        .findAllByType(Button)
        .find(node => node.props.title === 'Enregistrer les informations')!
        .props.onPress(),
    );
    expect(request).toHaveBeenCalledWith('/videos/mine', 'api', 'PATCH', {
      title: 'Titre corrigé',
      description: 'Une histoire',
      visibility: 'private',
    });
    expect(
      jest
        .mocked(request)
        .mock.calls.some(
          call => call[2] === 'POST' || call[0].includes('/publish'),
        ),
    ).toBe(false);
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
  }
});
test('supprimer demande confirmation ; une annulation ne modifie aucun contenu', async () => {
  let renderer!: Renderer.ReactTestRenderer;
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(
        <CreatorScreen openVideo={jest.fn()} openLibrary={jest.fn()} />,
      );
    });
    const remove = () =>
      renderer.root
        .findAllByType(Button)
        .find(node => node.props.title.startsWith('Supprimer «'))!;
    await Renderer.act(async () => remove().props.onPress());
    expect(
      jest.mocked(request).mock.calls.some(call => call[2] === 'DELETE'),
    ).toBe(false);
    jest.mocked(confirm).mockResolvedValueOnce(true);
    await Renderer.act(async () => remove().props.onPress());
    expect(request).toHaveBeenCalledWith('/videos/mine', 'api', 'DELETE');
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
  }
});
