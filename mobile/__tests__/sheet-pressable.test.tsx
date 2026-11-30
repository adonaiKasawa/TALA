import React from 'react';
import Renderer from 'react-test-renderer';
import { SheetPressable } from '../src/feed/SheetPressable';

jest.setTimeout(30000);

async function mount(props: React.ComponentProps<typeof SheetPressable>) {
  let renderer!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    renderer = Renderer.create(<SheetPressable testID="probe" {...props} />);
  });
  return renderer;
}

function touch(x: number, y: number) {
  return { nativeEvent: { pageX: x, pageY: y } };
}

function probe(renderer: Renderer.ReactTestRenderer) {
  return renderer.root
    .findAllByProps({ testID: 'probe' })
    .find(node => typeof node.props.onTouchStart === 'function')!;
}

test('un relâchement tactile natif déclenche onPress même sans négociation de responder', async () => {
  const onPress = jest.fn();
  const renderer = await mount({ onPress });
  try {
    await Renderer.act(async () => {
      probe(renderer).props.onTouchStart(touch(20, 20));
      probe(renderer).props.onTouchEnd();
    });
    expect(onPress).toHaveBeenCalledTimes(1);
  } finally {
    await Renderer.act(async () => renderer.unmount());
  }
});

test('un déplacement au-delà de la tolérance annule l’activation', async () => {
  const onPress = jest.fn();
  const renderer = await mount({ onPress });
  try {
    await Renderer.act(async () => {
      probe(renderer).props.onTouchStart(touch(20, 20));
      probe(renderer).props.onTouchMove(touch(20, 80));
      probe(renderer).props.onTouchEnd();
    });
    expect(onPress).not.toHaveBeenCalled();
  } finally {
    await Renderer.act(async () => renderer.unmount());
  }
});

test('un bouton désactivé ignore le relâchement tactile', async () => {
  const onPress = jest.fn();
  const renderer = await mount({ onPress, disabled: true });
  try {
    await Renderer.act(async () => {
      probe(renderer).props.onTouchStart(touch(20, 20));
      probe(renderer).props.onTouchEnd();
    });
    expect(onPress).not.toHaveBeenCalled();
  } finally {
    await Renderer.act(async () => renderer.unmount());
  }
});
