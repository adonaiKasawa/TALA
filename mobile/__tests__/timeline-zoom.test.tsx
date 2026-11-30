import React from 'react';
import Renderer from 'react-test-renderer';
import { StudioTimeline } from '../src/video/StudioTimeline';
import { TrimTimeField } from '../src/video/TrimTimeField';
jest.setTimeout(30000);
test('zoomer suspend la lecture sans déplacer le curseur ni changer de clip à une jonction', async () => {
  const seek = jest.fn(), pause = jest.fn(); let renderer!: Renderer.ReactTestRenderer;
  const clips = [0, 1].map(index => ({ path: 'clip-' + index, size: 10, duration: 12, width: 360, height: 640, thumbnails: [], edit: { start: 0, end: 12, speed: 1 as const, muted: false } }));
  try {
    await Renderer.act(async () => { renderer = Renderer.create(<StudioTimeline clips={clips} selected={1} transition="cut" time={11.999} trimming={false} seek={seek} pause={pause} select={jest.fn()} move={jest.fn()} remove={jest.fn()} trim={jest.fn()} add={jest.fn()} junction={jest.fn()} />); });
    await Renderer.act(async () => renderer.root.findAllByProps({ accessibilityLabel: 'Agrandir la timeline' })[0].props.onPress());
    expect(pause).toHaveBeenCalledTimes(1); expect(seek).not.toHaveBeenCalled();
  } finally { if (renderer) await Renderer.act(async () => renderer.unmount()); }
});

test('valider un temps au clavier puis quitter le champ ne réapplique pas l’ancienne coupe', async () => {
  const change = jest.fn(); let renderer!: Renderer.ReactTestRenderer;
  try {
    await Renderer.act(async () => { renderer = Renderer.create(<TrimTimeField label="Début" value={0} change={change} />); });
    const field = () => renderer.root.findAllByProps({ accessibilityLabel: 'Début en secondes source' }).find(node => typeof node.type === 'string')!;
    await Renderer.act(async () => field().props.onFocus());
    await Renderer.act(async () => field().props.onChangeText('1,234'));
    await Renderer.act(async () => field().props.onSubmitEditing());
    await Renderer.act(async () => field().props.onBlur());
    expect(change).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenCalledWith(1.234);
  } finally { if (renderer) await Renderer.act(async () => renderer.unmount()); }
});
