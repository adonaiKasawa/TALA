import React from 'react';
import Renderer from 'react-test-renderer';
import { FlatList, TextInput } from 'react-native';
import { MessagesScreen } from '../src/screens/MessagesScreen';
import { Action, Button } from '../src/components/ui';
import { request } from '../src/services/session';
import { VideoPicker } from '../src/messages/VideoPicker';
jest.mock('../src/services/session', () => ({ request: jest.fn() }));
jest.mock('../src/screens/VideoGrid', () => ({ VideoSheet: () => null }));
jest.mock('../src/messages/VideoPicker', () => ({ VideoPicker: () => null }));
jest.setTimeout(30000);
const thread = {
  id: 'thread-a',
  peer: { username: 'nadia', displayName: 'Nadia' },
  last: { text: 'Bonjour' },
  unread: 1,
  incomingRequest: true,
  status: 'pending',
};
let accepted = false;
beforeEach(() => {
  jest.clearAllMocks();
  accepted = false;
  jest.mocked(request).mockImplementation(async (path, _service, method) => {
    if (path === '/me/conversations') return { items: [thread] };
    if (path.endsWith('/request')) {
      accepted = true;
      return { status: 'accepted' };
    }
    if (path.endsWith('/messages') && method !== 'POST')
      return {
        me: 'me',
        peer: thread.peer,
        status: accepted ? 'accepted' : 'pending',
        incomingRequest: !accepted,
        canSend: accepted,
        items: [],
        nextCursor: null,
      };
    return {};
  });
});
async function open(renderer: Renderer.ReactTestRenderer) {
  await Renderer.act(async () =>
    renderer.root
      .findAllByType(Button)
      .find(node => node.props.title === 'Demandes · 1')!
      .props.onPress(),
  );
  const list = renderer.root.findByType(FlatList);
  expect(list.props.data).toHaveLength(1);
  await Renderer.act(async () =>
    list.props
      .renderItem({ item: list.props.data[0], index: 0 })
      .props.onPress(),
  );
}
test('une demande ne marque pas les messages lus et ne permet de répondre qu’après acceptation', async () => {
  let renderer!: Renderer.ReactTestRenderer;
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(<MessagesScreen />);
    });
    await open(renderer);
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Votre message' }),
    ).toHaveLength(0);
    expect(
      jest.mocked(request).mock.calls.some(call => call[0].endsWith('/read')),
    ).toBe(false);
    await Renderer.act(async () =>
      renderer.root
        .findAllByType(Action)
        .find(node => node.props.title === 'Accepter la demande')!
        .props.work(),
    );
    expect(request).toHaveBeenCalledWith(
      '/conversations/thread-a/request',
      'api',
      'PUT',
      { accept: true },
    );
    expect(
      renderer.root.findByProps({ accessibilityLabel: 'Votre message' }),
    ).toBeTruthy();
    expect(request).toHaveBeenCalledWith(
      '/conversations/thread-a/read',
      'api',
      'PUT',
    );
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
  }
});
test('partager une vidéo conserve le texte et la même clé après un échec puis vide le composer au succès', async () => {
  accepted = true;
  let renderer!: Renderer.ReactTestRenderer,
    failed = true;
  const implementation = jest.mocked(request).getMockImplementation()!;
  jest.mocked(request).mockImplementation(async (...args) => {
    if (args[0].endsWith('/messages') && args[2] === 'POST' && failed) {
      failed = false;
      throw new Error('Réseau');
    }
    return implementation(...args);
  });
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(<MessagesScreen />);
    });
    await open(renderer);
    await Renderer.act(async () =>
      renderer.root
        .findAllByType(Button)
        .find(node => node.props.title === 'Vidéo')!
        .props.onPress(),
    );
    await Renderer.act(async () =>
      renderer.root
        .findByType(VideoPicker)
        .props.choose({ id: 'video-a', title: 'Un regard', kind: 'short' }),
    );
    await Renderer.act(async () =>
      renderer.root.findByType(TextInput).props.onChangeText('À regarder'),
    );
    const send = () =>
      renderer.root
        .findAllByType(Action)
        .find(node => node.props.title === 'Envoyer')!
        .props.work();
    await Renderer.act(async () => {
      await expect(send()).rejects.toThrow('Réseau');
    });
    expect(renderer.root.findByType(TextInput).props.value).toBe('À regarder');
    await Renderer.act(async () => send());
    const posts = jest
      .mocked(request)
      .mock.calls.filter(call => call[2] === 'POST');
    expect(posts).toHaveLength(2);
    expect(posts[0][3]).toEqual(posts[1][3]);
    expect(posts[0][3]).toMatchObject({
      text: 'À regarder',
      videoId: 'video-a',
    });
    expect(renderer.root.findByType(TextInput).props.value).toBe('');
    expect(
      renderer.root.findAllByProps({ title: 'Retirer la vidéo jointe' }),
    ).toHaveLength(0);
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
  }
});
