import React from 'react';
import Renderer from 'react-test-renderer';
import { PixelRatio } from 'react-native';
import { StickerPicker } from '../src/video/StickerPicker';
test.each([[288, 5], [328, 5], [379, 6], [379.428571, 6]])('le catalogue de %s dp utiles tient sur %s colonnes', async (width, columns) => {
  let renderer!: Renderer.ReactTestRenderer;
  try {
    await Renderer.act(async () => { renderer = Renderer.create(<StickerPicker add={jest.fn()} />); });
    await Renderer.act(async () => renderer.root.findAllByProps({ testID: 'sticker-grid' })[0].props.onLayout({ nativeEvent: { layout: { width } } }));
    const grid = renderer.root.findAllByProps({ testID: 'sticker-grid' })[0];
    expect(grid.props.accessibilityLabel).toContain(columns + ' colonnes');
    const cell = grid.findAll(node => typeof node.props.accessibilityLabel === 'string' && node.props.accessibilityLabel.startsWith('Ajouter le sticker') && node.props.style?.width)[0];
    expect(cell.props.style.width).toBeGreaterThanOrEqual(44);
    const used = cell.props.style.width * columns + (columns - 1) * 6;
    expect(used).toBeLessThanOrEqual(width);
    expect(width - used).toBeLessThanOrEqual(columns / PixelRatio.get());
  } finally { if (renderer) await Renderer.act(async () => renderer.unmount()); }
});
