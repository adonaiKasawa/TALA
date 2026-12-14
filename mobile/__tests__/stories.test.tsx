import React from 'react';
import Renderer from 'react-test-renderer';
import { Image, TextInput } from 'react-native';
import { keepLocalCopy, pick } from '@react-native-documents/picker';
import { ProfileStories } from '../src/social/ProfileStories';
import { feedRequest } from '../src/feed/api';
import { storyMediaSource, uploadStoryMedia } from '../src/services/session';

jest.mock('../src/feed/api', () => ({ feedRequest: jest.fn() }));
jest.mock('../src/services/session', () => ({
  storyByteLimit: 6 * 1024 * 1024,
  storyMediaSource: jest.fn(),
  uploadStoryMedia: jest.fn(),
}));
jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(),
  keepLocalCopy: jest.fn(),
  types: { images: 'image/*', video: 'video/*' },
  isErrorWithCode: () => false,
  errorCodes: {},
}));
jest.mock('react-native-blob-util', () => ({
  fs: { unlink: jest.fn(async () => {}) },
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.setTimeout(30000);

const active = {
  id: 'd13665bf-d8b0-4e93-8604-72ac776004e7',
  caption: 'Photo test',
  mime: 'image/jpeg',
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
};
const expired = {
  ...active,
  id: '6cba7eda-132f-4df5-bbba-63124eccdf71',
  caption: 'Archive test',
  expiresAt: new Date(Date.now() - 1000).toISOString(),
};

async function press(tree: Renderer.ReactTestRenderer, name: string) {
  const target = tree.root
    .findAllByProps({ accessibilityLabel: name })
    .find(node => node.props.onPress);
  expect(target).toBeDefined();
  await Renderer.act(async () => target!.props.onPress());
}

afterEach(() => jest.resetAllMocks());

test('publier depuis le sélecteur Android puis créer un album avec une story expirée', async () => {
  let published = false;
  jest.mocked(feedRequest).mockImplementation(async (_signedIn, path) => {
    if (path === '/me/stories')
      return {
        active: published ? [active] : [],
        archive: published ? [active, expired] : [expired],
        highlights: [],
      };
    return { id: 'album' };
  });
  jest
    .mocked(pick)
    .mockResolvedValue([
      {
        uri: 'content://fixture/photo',
        name: 'photo.png',
        size: 120,
        type: 'image/png',
      },
    ] as never);
  jest
    .mocked(keepLocalCopy)
    .mockResolvedValue([
      { status: 'success', localUri: 'file:///cache/story.bin' },
    ] as never);
  jest.mocked(uploadStoryMedia).mockImplementation(async () => {
    published = true;
  });
  jest
    .mocked(storyMediaSource)
    .mockResolvedValue({
      uri: 'http://localhost/media',
      headers: { Authorization: 'Bearer fixture' },
    });
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(<ProfileStories username="qa" signedIn owner />);
  });
  try {
    await press(tree, 'Ajouter une story');
    await press(tree, 'Choisir une photo ou une vidéo');
    await Renderer.act(async () =>
      tree.root.findByType(TextInput).props.onChangeText('Légende test'),
    );
    await press(tree, 'Publier la story');
    expect(uploadStoryMedia).toHaveBeenCalledWith(
      '/cache/story.bin',
      'image/png',
      'Légende test',
    );
    await press(tree, 'Stories récentes');
    await press(tree, 'Fermer les stories');
    await press(tree, 'Gérer mes stories et albums');
    await press(tree, 'Créer un album à la une');
    await Renderer.act(async () =>
      tree.root.findByType(TextInput).props.onChangeText('Voyage'),
    );
    await press(tree, 'Archive test');
    await press(tree, 'Enregistrer l’album');
    expect(feedRequest).toHaveBeenCalledWith(
      true,
      '/me/story-highlights',
      'POST',
      {
        title: 'Voyage',
        storyIds: [expired.id],
      },
    );
  } finally {
    await Renderer.act(async () => tree.unmount());
  }
});

test('un visiteur lit un album sans obtenir l’archive ni les commandes du propriétaire', async () => {
  jest
    .mocked(feedRequest)
    .mockResolvedValue({
      active: [expired],
      highlights: [{ id: 'album', title: 'Souvenirs', stories: [expired] }],
    });
  jest
    .mocked(storyMediaSource)
    .mockResolvedValue({ uri: 'http://localhost/media', headers: undefined });
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(<ProfileStories username="qa" signedIn={false} />);
  });
  try {
    expect(
      tree.root.findAllByProps({ accessibilityLabel: 'Ajouter une story' }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({ accessibilityLabel: 'Stories récentes' }),
    ).toHaveLength(0);
    expect(feedRequest).toHaveBeenCalledWith(false, '/profiles/qa/stories');
    await press(tree, 'Souvenirs');
    expect(storyMediaSource).toHaveBeenCalledWith(expired.id, false);
    expect(
      tree.root
        .findAllByType(Image)
        .some(node => node.props.accessibilityLabel === 'Archive test'),
    ).toBe(true);
  } finally {
    await Renderer.act(async () => tree.unmount());
  }
});

test('l’accueil ouvre les stories des abonnements et suspend le fil pendant la lecture', async () => {
  const onOverlayChange = jest.fn();
  jest.mocked(feedRequest).mockResolvedValue({
    groups: [
      { id: 'viewer', own: true, displayName: 'Compte QA', avatarUrl: null, stories: [active] },
      { id: 'author', own: false, displayName: 'Créatrice QA', avatarUrl: null, stories: [expired, active] },
      { id: 'archive', own: false, displayName: 'Archive seule', avatarUrl: null, stories: [expired] },
    ],
  });
  jest.mocked(storyMediaSource).mockResolvedValue({ uri: 'http://localhost/media', headers: undefined });
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(<ProfileStories signedIn owner onOverlayChange={onOverlayChange} />);
  });
  try {
    expect(feedRequest).toHaveBeenCalledWith(true, '/feed/stories');
    expect(tree.root.findAllByProps({ accessibilityLabel: 'Stories de Archive seule' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ accessibilityLabel: 'Gérer mes stories et albums' })).toHaveLength(0);
    await press(tree, 'Stories de Créatrice QA');
    expect(storyMediaSource).toHaveBeenCalledWith(active.id, true);
    expect(storyMediaSource).not.toHaveBeenCalledWith(expired.id, true);
    expect(onOverlayChange).toHaveBeenLastCalledWith(true);
    await press(tree, 'Fermer les stories');
    expect(onOverlayChange).toHaveBeenLastCalledWith(false);
    await press(tree, 'Ajouter une story');
    expect(onOverlayChange).toHaveBeenLastCalledWith(true);
  } finally {
    await Renderer.act(async () => tree.unmount());
  }
});
