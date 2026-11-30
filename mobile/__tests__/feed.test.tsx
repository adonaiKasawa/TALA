import React from 'react';
import Renderer from 'react-test-renderer';
import { FeedCard } from '../src/feed/FeedCard';
import { FeedPlayer } from '../src/feed/FeedPlayer';
import type { FeedItem } from '../src/feed/api';
import { hlsQualities } from '../src/feed/hls-qualities';
const mockSeek = jest.fn(),
  mockFullscreen = jest.fn();
jest.mock('../src/services/session', () => ({ request: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-video', () => {
  const R = require('react');
  return {
    __esModule: true,
    default: R.forwardRef((props: object, ref: unknown) => {
      R.useImperativeHandle(ref, () => ({
        seek: mockSeek,
        presentFullscreenPlayer: mockFullscreen,
      }));
      return R.createElement('MockVideo', props);
    }),
    SelectedVideoTrackType: { AUTO: 'auto', RESOLUTION: 'resolution' },
    SelectedTrackType: { INDEX: 'index', DISABLED: 'disabled' },
    TextTrackType: { VTT: 'text/vtt' },
  };
});
const item: FeedItem = {
  id: '12345678-1234-4234-8234-123456789abc',
  title: 'Une histoire',
  description: '#tala',
  kind: 'short',
  duration: 20,
  hashtags: ['tala'],
  creator: { id: 'creator', username: 'nadia', displayName: 'Nadia' },
  audio: { label: 'Son original', creator: 'nadia' },
};
const playback = {
  url: 'https://media.example/video.mp4',
  type: 'mp4',
  thumbnail: 'https://media.example/poster.jpg',
  captions: [
    { language: 'fr', label: 'Français', url: 'https://media.example/fr.vtt' },
  ],
};
test('vidéo longue : reprise unique, vitesse persistante, sauts bornés, plein écran et fin sans boucle', async () => {
  jest.useFakeTimers();
  let renderer!: Renderer.ReactTestRenderer;
  mockSeek.mockClear();
  mockFullscreen.mockClear();
  const fullscreen = jest.fn(),
    sample = jest.fn(),
    event = jest.fn();
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(
        <FeedPlayer
          id={item.id}
          active
          longForm
          saver={false}
          send={
            jest.fn(async () => ({
              ...playback,
              resumePositionMs: 23000,
            })) as never
          }
          onSample={sample}
          onEvent={event}
          onFullscreenChange={fullscreen}
        />,
      );
    });
    const video = () => renderer.root.findByType('MockVideo' as never);
    await Renderer.act(async () =>
      video().props.onLoad({ duration: 120, videoTracks: [], textTracks: [] }),
    );
    expect(mockSeek).toHaveBeenLastCalledWith(23);
    expect(video().props.repeat).toBe(false);
    await Renderer.act(async () =>
      renderer.root
        .findByProps({ testID: 'feed-controls-toggle' })
        .props.onPress(),
    );
    await Renderer.act(async () =>
      renderer.root
        .findByProps({ accessibilityLabel: 'Réglages de lecture' })
        .props.onPress(),
    );
    await Renderer.act(async () =>
      renderer.root
        .findByProps({ accessibilityLabel: 'Vitesse 1.5×' })
        .props.onPress(),
    );
    expect(video().props.rate).toBe(1.5);
    await Renderer.act(async () =>
      renderer.root
        .findByType(require('react-native').Modal)
        .props.onRequestClose(),
    );
    await Renderer.act(async () =>
      video().props.onProgress({ currentTime: 115 }),
    );
    await Renderer.act(async () =>
      renderer.root
        .findByProps({ accessibilityLabel: 'Avancer de dix secondes' })
        .props.onPress(),
    );
    expect(mockSeek.mock.calls.at(-1)![0]).toBeLessThanOrEqual(120);
    await Renderer.act(async () =>
      renderer.root
        .findByProps({ accessibilityLabel: 'Plein écran paysage' })
        .props.onPress(),
    );
    expect(mockFullscreen).toHaveBeenCalledTimes(1);
    await Renderer.act(async () =>
      video().props.onFullscreenPlayerWillPresent(),
    );
    expect(fullscreen).toHaveBeenLastCalledWith(true);
    expect(video().props.controls).toBe(true);
    await Renderer.act(async () =>
      video().props.onPlaybackStateChanged({ isPlaying: false }),
    );
    expect(sample).toHaveBeenLastCalledWith(120, false);
    expect(video().props.paused).toBe(true);
    await Renderer.act(async () =>
      video().props.onPlaybackStateChanged({ isPlaying: true }),
    );
    expect(video().props.paused).toBe(false);
    await Renderer.act(async () => video().props.onEnd());
    expect(event).toHaveBeenCalledWith('complete');
    expect(event).not.toHaveBeenCalledWith('replay');
    expect(video().props.paused).toBe(true);
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
    jest.useRealTimers();
  }
  expect(fullscreen).toHaveBeenLastCalledWith(false);
});
test('qualités HLS : uniquement les variantes du manifeste, y compris une vidéo verticale', () => {
  expect(
    hlsQualities(
      '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2000000,RESOLUTION=720x1280\na.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=4000000,RESOLUTION=1920x1080\nb.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2500000,RESOLUTION=1280x720\nc.m3u8',
    ),
  ).toEqual([
    { height: 720, bitrate: 2500000 },
    { height: 1080, bitrate: 4000000 },
  ]);
  expect(hlsQualities('#EXTM3U\n#EXTINF:5,\na.ts')).toEqual([]);
});
test('les gestes séparent pause, like, son et accélération sans commandes superposées', async () => {
  jest.useFakeTimers();
  let renderer!: Renderer.ReactTestRenderer;
  const liked = jest.fn(),
    send = jest.fn(async () => playback);
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(
        <FeedPlayer
          id={item.id}
          active
          saver={false}
          send={send as never}
          onDoubleTap={liked}
          onSample={jest.fn()}
          onEvent={jest.fn()}
        />,
      );
    });
    const gesture = () =>
      renderer.root.findByProps({ testID: 'feed-gesture-surface' });
    const video = () => renderer.root.findByType('MockVideo' as never);
    await Renderer.act(async () => {
      gesture().props.onPress();
      jest.advanceTimersByTime(281);
    });
    expect(video().props.paused).toBe(true);
    await Renderer.act(async () => {
      gesture().props.onPress();
      gesture().props.onPress();
      jest.advanceTimersByTime(281);
    });
    expect(liked).toHaveBeenCalledTimes(1);
    expect(video().props.paused).toBe(true);
    await Renderer.act(async () => {
      gesture().props.onPress();
      gesture().props.onPress();
      gesture().props.onPress();
      jest.advanceTimersByTime(281);
    });
    expect(liked).toHaveBeenCalledTimes(1);
    expect(video().props.muted).toBe(true);
    expect(video().props.paused).toBe(true);
    await Renderer.act(async () => gesture().props.onLongPress());
    expect(video().props.rate).toBe(2);
    expect(video().props.paused).toBe(false);
    await Renderer.act(async () => {
      gesture().props.onPressOut();
      gesture().props.onPress();
      jest.advanceTimersByTime(281);
    });
    expect(video().props.rate).toBe(1);
    expect(video().props.paused).toBe(true);
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Activer le son' }),
    ).toHaveLength(0);
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
    jest.useRealTimers();
  }
});
test('le double appui garde le like et le plus d’abonnement disparaît après abonnement', async () => {
  jest.useFakeTimers();
  let renderer!: Renderer.ReactTestRenderer;
  let liked = false,
    following = false;
  const send = jest.fn(async (path: string, method?: string) => {
    if (path.endsWith('/playback')) return playback;
    if (path.endsWith('/reactions/like') && method === 'PUT') liked = true;
    if (path.endsWith('/relations/follow') && method === 'PUT')
      following = true;
    return { liked, following, likes: liked ? 1 : 0, saved: false, own: false };
  });
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(
        <FeedCard
          item={item}
          active
          preload={false}
          height={600}
          saver={false}
          signedIn={false}
          send={send as never}
          removed={jest.fn()}
          creator={jest.fn()}
          tag={jest.fn()}
        />,
      );
    });
    for (let i = 0; i < 2; i++)
      await Renderer.act(async () => {
        const surface = renderer.root.findByProps({
          testID: 'feed-gesture-surface',
        });
        surface.props.onPress();
        surface.props.onPress();
        jest.advanceTimersByTime(281);
      });
    expect(
      send.mock.calls.filter(
        ([path, method]) =>
          path.endsWith('/reactions/like') && method === 'PUT',
      ),
    ).toHaveLength(1);
    await Renderer.act(async () =>
      renderer.root
        .findByProps({ accessibilityLabel: 'S’abonner à @nadia' })
        .props.onPress(),
    );
    expect(
      renderer.root.findAllByProps({
        accessibilityLabel: 'S’abonner à @nadia',
      }),
    ).toHaveLength(0);
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Options' }),
    ).toHaveLength(0);
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
    jest.useRealTimers();
  }
});
jest.setTimeout(30000);

test('l’ambiance horizontale réutilise la miniature sans ajouter de lecteur', async () => {
  const props = {
    id: item.id,
    active: true,
    presented: true,
    stageHeight: 600,
    saver: false,
    send: jest.fn(async () => playback) as never,
    onSample: jest.fn(),
    onEvent: jest.fn(),
  };
  let renderer!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    renderer = Renderer.create(<FeedPlayer {...props} />);
  });
  const video = () => renderer.root.findByType('MockVideo' as never);
  const posters = () =>
    renderer.root.findAllByProps({ testID: 'feed-ambient-poster' });
  expect(posters()).toHaveLength(0);
  await Renderer.act(async () => {
    video().props.onLoad({
      duration: 20,
      videoTracks: [],
      textTracks: [],
      naturalSize: { width: 960, height: 540 },
    });
  });
  expect(posters()[0].props.source).toEqual({ uri: playback.thumbnail });
  expect(video().props.resizeMode).toBe('contain');
  await Renderer.act(async () => {
    renderer.update(<FeedPlayer {...props} active={false} />);
  });
  expect(posters()[0].props.source.uri).toBe(playback.thumbnail);
  await Renderer.act(async () => {
    renderer.update(<FeedPlayer {...props} saver />);
  });
  expect(posters()).toHaveLength(0);
  await Renderer.act(async () => renderer.unmount());
});

test.each([false, true])(
  'le buffer du fil respecte les contraintes Android (économie=%s)',
  async saver => {
    const send = jest.fn(async () => playback);
    let renderer!: Renderer.ReactTestRenderer;
    try {
      await Renderer.act(async () => {
        renderer = Renderer.create(
          <FeedPlayer
            id={item.id}
            active
            saver={saver}
            send={send as never}
            onSample={jest.fn()}
            onEvent={jest.fn()}
          />,
        );
      });
      const buffer = renderer.root.findByType('MockVideo' as never).props.source
        .bufferConfig;
      // Media3 rejects a minimum below its startup or rebuffer threshold.
      expect(buffer.minBufferMs).toBeGreaterThanOrEqual(
        buffer.bufferForPlaybackMs ?? 1000,
      );
      expect(buffer.minBufferMs).toBeGreaterThanOrEqual(
        buffer.bufferForPlaybackAfterRebufferMs ?? 2000,
      );
      expect(buffer.maxBufferMs).toBeGreaterThanOrEqual(buffer.minBufferMs);
    } finally {
      if (renderer) await Renderer.act(async () => renderer.unmount());
    }
  },
);
test('précharger ne crée pas une impression ; changer de vidéo arrête la précédente', async () => {
  const send = jest.fn(async (path: string) =>
    path.endsWith('/playback')
      ? playback
      : path.endsWith('/social')
      ? { liked: false, likes: 0, saved: false, following: false, own: true }
      : {},
  );
  const props = {
    item,
    active: false,
    preload: true,
    height: 600,
    saver: false,
    signedIn: true,
    send: send as never,
    removed: jest.fn(),
    creator: jest.fn(),
    tag: jest.fn(),
  };
  let renderer!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    renderer = Renderer.create(<FeedCard {...props} />);
  });
  expect(send.mock.calls.some(([path]) => path === '/watch/impressions')).toBe(
    false,
  );
  expect(renderer.root.findByType('MockVideo' as never).props.paused).toBe(
    true,
  );
  await Renderer.act(async () => {
    renderer.update(<FeedCard {...props} active />);
  });
  expect(
    send.mock.calls.filter(([path]) => path === '/watch/impressions'),
  ).toHaveLength(1);
  expect(renderer.root.findByType('MockVideo' as never).props.paused).toBe(
    false,
  );
  await Renderer.act(async () => {
    renderer.update(<FeedCard {...props} />);
  });
  expect(renderer.root.findByType('MockVideo' as never).props.paused).toBe(
    true,
  );
  await Renderer.act(async () => renderer.unmount());
});
test('activer une piste force sa sélection, indépendamment des préférences système', async () => {
  let renderer!: Renderer.ReactTestRenderer;
  const send = jest.fn(async () => playback);
  await Renderer.act(async () => {
    renderer = Renderer.create(
      <FeedPlayer
        id={item.id}
        active
        saver={false}
        send={send as never}
        onSample={jest.fn()}
        onEvent={jest.fn()}
      />,
    );
  });
  await Renderer.act(async () => {
    renderer.root.findByType('MockVideo' as never).props.onLoad({
      duration: 20,
      videoTracks: [],
      textTracks: [{ index: 0, title: 'Français', language: 'fr' }],
    });
  });
  const controls = () =>
    renderer.root.findByProps({ testID: 'feed-controls-toggle' });
  expect(controls().props.accessibilityState.expanded).toBe(false);
  expect(
    renderer.root.findAllByProps({ accessibilityLabel: 'Position de lecture' }),
  ).toHaveLength(0);
  await Renderer.act(async () => controls().props.onPress());
  expect(controls().props.accessibilityState.expanded).toBe(true);
  expect(renderer.root.findByType('MockVideo' as never).props.paused).toBe(
    false,
  );
  const settings = renderer.root.findByProps({
    accessibilityLabel: 'Réglages de lecture',
  });
  expect(settings.props.accessibilityState.expanded).toBe(false);
  await Renderer.act(async () => settings.props.onPress());
  expect(settings.props.accessibilityState.expanded).toBe(true);
  expect(renderer.root.findByType('MockVideo' as never).props.paused).toBe(
    true,
  );
  await Renderer.act(async () =>
    renderer.root.findByProps({ testID: 'feed-captions' }).props.onPress(),
  );
  expect(
    renderer.root.findByType('MockVideo' as never).props.selectedTextTrack,
  ).toEqual({ type: 'index', value: 0 });
  await Renderer.act(async () =>
    renderer.root.findByProps({ testID: 'feed-captions' }).props.onPress(),
  );
  expect(
    renderer.root.findByType('MockVideo' as never).props.selectedTextTrack.type,
  ).toBe('disabled');
  await Renderer.act(async () => renderer.unmount());
});

test('une erreur arrête la mesure et réessayer recrée le lecteur après renouvellement de l’URL', async () => {
  let renderer!: Renderer.ReactTestRenderer;
  let resume!: (value: typeof playback) => void;
  const sample = jest.fn();
  const send = jest
    .fn()
    .mockResolvedValueOnce(playback)
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resume = resolve;
        }),
    );
  try {
    await Renderer.act(async () => {
      renderer = Renderer.create(
        <FeedPlayer
          id={item.id}
          active
          saver={false}
          send={send as never}
          onSample={sample}
          onEvent={jest.fn()}
        />,
      );
    });
    await Renderer.act(async () => {
      renderer.root.findByType('MockVideo' as never).props.onError();
    });
    expect(sample).toHaveBeenLastCalledWith(0, false);
    expect(renderer.root.findByType('MockVideo' as never).props.paused).toBe(
      true,
    );
    await Renderer.act(async () => {
      renderer.root.findByProps({ testID: 'feed-retry' }).props.onPress();
    });
    expect(renderer.root.findAllByType('MockVideo' as never)).toHaveLength(0);
    await Renderer.act(async () => {
      resume(playback);
    });
    expect(renderer.root.findByType('MockVideo' as never).props.paused).toBe(
      false,
    );
    expect(send).toHaveBeenCalledTimes(2);
  } finally {
    if (renderer) await Renderer.act(async () => renderer.unmount());
  }
});
