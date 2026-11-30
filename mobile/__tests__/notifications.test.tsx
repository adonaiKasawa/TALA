import React from 'react';
import Renderer from 'react-test-renderer';
import { Switch } from 'react-native';
import { NotificationsScreen } from '../src/notifications/NotificationsScreen';
import { request } from '../src/services/session';
import { Button } from '../src/components/ui';
jest.mock('../src/services/session', () => ({ request: jest.fn() }));
jest.mock('../src/notifications/push', () => ({
  enablePush: jest.fn(),
  disablePush: jest.fn(),
}));
const notification = {
  id: 'one',
  kind: 'mentions',
  action: 'mention',
  createdAt: '2026-11-18T11:00:00Z',
  readAt: null,
  actor: { username: 'nadia', displayName: 'Nadia' },
  video: { id: 'video', title: 'Son histoire', kind: 'long' },
};
const preferences = ['comments', 'mentions', 'follows', 'payments'].map(
  kind => ({ kind, inApp: true, push: true }),
);
beforeEach(() => {
  (request as jest.Mock)
    .mockReset()
    .mockImplementation(
      async (
        path: string,
        _service?: string,
        method?: string,
        body?: { items: { kind: string; inApp: boolean; push: boolean }[] },
      ) => {
        if (path === '/me/notification-settings')
          return {
            items: body?.items
              ? preferences.map(
                  item =>
                    body.items.find(update => update.kind === item.kind) ||
                    item,
                )
              : preferences,
            push: { fcm: false, web: false },
          };
        if (path === '/me/notifications/one') return notification;
        if (method === 'PUT') return { read: true };
        return { items: [notification], unread: 1, nextCursor: null };
      },
    );
});
test('activité : affichage, préférences séparées, push désactivé sans configuration et cible protégée', async () => {
  let renderer!: Renderer.ReactTestRenderer;
  const opened = jest.fn(),
    changed = jest.fn();
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(
        <NotificationsScreen changed={changed} onOpen={opened} />,
      );
    });
    const button = (title: string) =>
      renderer.root
        .findAllByType(Button)
        .find(node => node.props.title === title)!;
    await Renderer.act(async () => button('Préférences').props.onPress());
    expect(button('Activer sur cet appareil').props.disabled).toBe(true);
    expect(renderer.root.findAllByType(Switch)).toHaveLength(8);
    await Renderer.act(async () =>
      renderer.root.findAllByType(Switch)[0].props.onValueChange(false),
    );
    expect(request).toHaveBeenCalledWith(
      '/me/notification-settings',
      'api',
      'PUT',
      { items: [{ kind: 'comments', inApp: false, push: true }] },
    );
    await Renderer.act(async () =>
      button('Tout marquer comme lu').props.onPress(),
    );
    expect(request).toHaveBeenCalledWith(
      '/me/notifications/read',
      'api',
      'PUT',
    );
    expect(changed).toHaveBeenCalled();
    const item = renderer.root
      .findAllByProps({ accessibilityRole: 'button' })
      .find(node => node.findAllByProps({ children: 'Son histoire' }).length)!;
    await Renderer.act(async () => item.props.onPress());
    expect(request).toHaveBeenCalledWith('/me/notifications/one');
    expect(request).toHaveBeenCalledWith(
      '/me/notifications/one/read',
      'api',
      'PUT',
    );
    expect(opened).toHaveBeenCalledWith(notification);
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
  }
});
test('une notification inaccessible affiche une erreur et ne déclenche aucune navigation', async () => {
  (request as jest.Mock).mockRejectedValue(
    new Error('Notification indisponible.'),
  );
  let renderer!: Renderer.ReactTestRenderer;
  const opened = jest.fn();
  await Renderer.act(async () => {
    renderer = Renderer.create(
      <NotificationsScreen
        initialId="one"
        changed={jest.fn()}
        onOpen={opened}
      />,
    );
  });
  expect(opened).not.toHaveBeenCalled();
  expect(
    renderer.root.findAllByProps({ accessibilityRole: 'alert' }).length,
  ).toBeGreaterThan(0);
  await Renderer.act(async () => renderer.unmount());
});
