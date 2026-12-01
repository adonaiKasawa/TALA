import React from 'react';
import Renderer from 'react-test-renderer';
import { Text } from 'react-native';
import { BillingScreen } from '../src/billing/BillingScreen';
import { Button } from '../src/components/ui';
import { request } from '../src/services/session';
jest.mock('../src/services/session', () => ({ request: jest.fn() }));
const summary = {
  enabled: false,
  adFree: true,
  adFreeUntil: '2026-12-31T12:00:00Z',
  wallet: {
    totalMinor: '40000',
    availableMinor: '20000',
    pendingMinor: '15000',
    reservedMinor: '5000',
    heldMinor: '0',
  },
  operations: [
    {
      id: 'one',
      reference: 'TALA_TEST',
      kind: 'withdrawal',
      status: 'unknown',
      amountMinor: '20000',
      createdAt: '2026-12-01T12:00:00Z',
    },
  ],
};
beforeEach(() => jest.mocked(request).mockReset());
test('native wallet reads actual balances and entitlements without initiating checkout', async () => {
  jest.mocked(request).mockResolvedValue(summary);
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(<BillingScreen />);
  });
  const text = tree.root
    .findAllByType(Text)
    .map(n => n.props.children)
    .flat(5)
    .join(' ');
  expect(text).toContain('Accès sans publicité actif');
  expect(text).toContain('48 heures supplémentaires');
  expect(text).toContain('Rapprochement nécessaire');
  expect(
    jest
      .mocked(request)
      .mock.calls.every(
        ([path, , method]) =>
          path === '/billing/me' && (!method || method === 'GET'),
      ),
  ).toBe(true);
  expect(tree.root.findAllByType(Button).map(n => n.props.title)).toEqual([
    'Actualiser',
  ]);
  await Renderer.act(async () => tree.unmount());
});
test('wallet can recover from a read failure without fabricating a balance', async () => {
  jest
    .mocked(request)
    .mockRejectedValueOnce(new Error('Lecture indisponible'))
    .mockResolvedValue(summary);
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(<BillingScreen />);
  });
  expect(
    tree.root
      .findAllByType(Text)
      .some(n => n.props.children === 'Lecture indisponible'),
  ).toBe(true);
  await Renderer.act(async () => tree.root.findByType(Button).props.onPress());
  expect(jest.mocked(request)).toHaveBeenCalledTimes(2);
  expect(
    tree.root
      .findAllByType(Text)
      .some(n => n.props.children === 'Lecture indisponible'),
  ).toBe(false);
  await Renderer.act(async () => tree.unmount());
});
