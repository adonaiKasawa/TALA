import React from 'react';
import Renderer from 'react-test-renderer';
import { CreatorComments } from '../src/creator/CreatorComments';
import { Button, confirm } from '../src/components/ui';
import { request } from '../src/services/session';
jest.mock('../src/services/session', () => ({ request: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/components/ui', () => ({
  ...jest.requireActual('../src/components/ui'),
  confirm: jest.fn(async () => false),
}));
jest.setTimeout(30000);
const row = {
  id: 'comment-a',
  text: 'Question',
  parentId: null,
  pinned: false,
  restricted: false,
  own: false,
  createdAt: '2026-11-30T12:00:00Z',
  replies: 1,
  video: { id: 'video-a', title: 'Mon regard' },
  author: { username: 'nadia', displayName: 'Nadia' },
};
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(request).mockResolvedValue({ items: [row], nextCursor: null });
});
test('épingler utilise une mutation propriétaire sans publication ; le filtre restreint est réellement envoyé', async () => {
  let renderer!: Renderer.ReactTestRenderer;
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(<CreatorComments close={jest.fn()} />);
    });
    await Renderer.act(async () =>
      renderer.root
        .findAllByType(Button)
        .find(node => node.props.title === 'Épingler')!
        .props.onPress(),
    );
    expect(request).toHaveBeenCalledWith(
      '/me/creator/comments/comment-a',
      'api',
      'PUT',
      { pinned: true },
    );
    await Renderer.act(async () =>
      renderer.root
        .findAllByType(Button)
        .find(node => node.props.title === 'Auteurs restreints')!
        .props.onPress(),
    );
    expect(request).toHaveBeenCalledWith(
      '/me/creator/comments?filter=restricted&q=',
    );
    expect(
      jest
        .mocked(request)
        .mock.calls.some(call => call[0].includes('/publish')),
    ).toBe(false);
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
  }
});
test('la suppression attend la confirmation et la restriction conserve son contrat existant', async () => {
  let renderer!: Renderer.ReactTestRenderer;
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(<CreatorComments close={jest.fn()} />);
    });
    const button = (title: string) =>
      renderer.root
        .findAllByType(Button)
        .find(node => node.props.title === title)!;
    await Renderer.act(async () =>
      button('Supprimer le commentaire').props.onPress(),
    );
    expect(
      jest.mocked(request).mock.calls.some(call => call[2] === 'DELETE'),
    ).toBe(false);
    jest.mocked(confirm).mockResolvedValueOnce(true);
    await Renderer.act(async () =>
      button('Supprimer le commentaire').props.onPress(),
    );
    expect(request).toHaveBeenCalledWith(
      '/me/creator/comments/comment-a',
      'api',
      'DELETE',
      undefined,
    );
    jest.mocked(confirm).mockResolvedValueOnce(true);
    await Renderer.act(async () =>
      button('Restreindre cet auteur').props.onPress(),
    );
    expect(request).toHaveBeenCalledWith(
      '/creators/nadia/relations/restrict',
      'api',
      'PUT',
    );
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
  }
});
