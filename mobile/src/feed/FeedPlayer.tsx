import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  NativeModules,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Video, {
  type VideoRef,
  type VideoTrack,
  SelectedVideoTrackType,
  SelectedTrackType,
  TextTrackType,
} from 'react-native-video';
import { Icon } from '../components/Icon';
import { iconSize } from '../components/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feedStyles as s, landscapeInsets } from './styles';
import type { Playback, Send } from './api';
import { hlsQualities } from './hls-qualities';
const subtitleStyle = {
  paddingBottom: 135,
  fontSize: 16,
  subtitlesFollowVideo: true,
};
type Props = {
  id: string;
  active: boolean;
  stageHeight?: number;
  presented?: boolean;
  onControlsChange?: (visible: boolean) => void;
  saver: boolean;
  send: Send;
  initialPosition?: number;
  longForm?: boolean;
  onFullscreenChange?: (enabled: boolean) => void;
  muted?: boolean;
  onMutedChange?: (muted: boolean) => void;
  onDoubleTap?: () => void;
  onSample: (position: number, playing: boolean) => void;
  onEvent: (event: string) => void;
};
export function FeedPlayer({
  id,
  active,
  stageHeight,
  presented = active,
  onControlsChange,
  saver,
  send,
  initialPosition = 0,
  longForm = false,
  onFullscreenChange,
  muted: mutedPreference,
  onMutedChange,
  onDoubleTap,
  onSample,
  onEvent,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [mediaRatio, setMediaRatio] = useState(0);
  const [speed, setSpeed] = useState(1),
    [nativeFullscreen, setNativeFullscreen] = useState(false);
  const resumed = useRef(false),
    fullScreenRef = useRef(false);
  const fullscreenChanged = useRef(onFullscreenChange);
  fullscreenChanged.current = onFullscreenChange;
  useEffect(
    () => () => {
      if (fullScreenRef.current) {
        NativeModules.PlaybackControls?.landscape(false);
        fullscreenChanged.current?.(false);
      }
    },
    [],
  );
  const landscape = mediaRatio > 1;
  const insetsHeight = landscapeInsets.top + landscapeInsets.bottom;
  const reserveOverlaySpace = (stageHeight ?? 0) > insetsHeight;
  const landscapeFrameHeight =
    (stageHeight ?? 0) - (reserveOverlaySpace ? insetsHeight : 0);
  const landscapeFrameTop = reserveOverlaySpace ? landscapeInsets.top : 0;
  const landscapeWidth = Math.min(width, landscapeFrameHeight * mediaRatio);
  const landscapeHeight = landscape ? landscapeWidth / mediaRatio : 0;
  const landscapeFrame =
    landscape && landscapeFrameHeight > 0
      ? {
          top: landscapeFrameTop + (landscapeFrameHeight - landscapeHeight) / 2,
          left: (width - landscapeWidth) / 2,
          width: landscapeWidth,
          height: landscapeHeight,
        }
      : undefined;
  const ref = useRef<VideoRef>(null),
    nativePlaying = useRef(true),
    position = useRef(initialPosition),
    buffering = useRef(true),
    duration = useRef(0),
    wasPlaying = useRef(false),
    progressWidth = useRef(1);
  const [data, setData] = useState<Playback | null>(null),
    [attempt, setAttempt] = useState(0),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(true),
    [paused, setPaused] = useState(false),
    [boosting, setBoosting] = useState(false),
    [settings, setSettings] = useState(false),
    [controlsOverride, setControlsOverride] = useState<boolean | null>(null),
    [localMuted, setLocalMuted] = useState(false),
    [time, setTime] = useState(0);
  const ambientPoster =
    landscapeFrame && presented && !saver ? data?.thumbnail : undefined;
  const [tracks, setTracks] = useState<VideoTrack[]>([]),
    [quality, setQuality] = useState<number | null>(null),
    [captionIndex, setCaptionIndex] = useState(-1),
    [textTracks, setTextTracks] = useState<
      { index: number; title?: string; language?: string }[]
    >([]);
  const [iosQualities, setIosQualities] = useState<
    { height: number; bitrate: number }[]
  >([]);
  useEffect(() => {
    if (Platform.OS !== 'ios' || data?.type !== 'hls') return;
    const controller = new AbortController();
    void fetch(data.url, { signal: controller.signal })
      .then(response => (response.ok ? response.text() : ''))
      .then(text => {
        if (!controller.signal.aborted) setIosQualities(hlsQualities(text));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [data?.url, data?.type]);
  const isActive = useRef(active);
  const muted = mutedPreference ?? localMuted;
  const controlsVisible = active && (controlsOverride ?? paused);
  useEffect(() => {
    onControlsChange?.(controlsVisible);
  }, [controlsVisible, onControlsChange]);
  useEffect(() => {
    if (!controlsVisible || paused || settings) return;
    const timer = setTimeout(() => setControlsOverride(null), 4500);
    return () => clearTimeout(timer);
  }, [controlsVisible, paused, settings]);
  function toggleMuted() {
    const next = !muted;
    setLocalMuted(next);
    onMutedChange?.(next);
  }
  const sample = useRef(onSample);
  sample.current = onSample;
  const taps = useRef(0),
    tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressTap = useRef(false),
    touchOrigin = useRef({ x: 0, y: 0 });
  function cancelGesture() {
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = null;
    taps.current = 0;
    suppressTap.current = true;
    setBoosting(false);
  }
  useEffect(() => {
    if (!active) {
      if (tapTimer.current) clearTimeout(tapTimer.current);
      taps.current = 0;
      setBoosting(false);
      setSettings(false);
      setControlsOverride(null);
      sample.current(position.current, false);
      wasPlaying.current = false;
    }
    return () => {
      if (tapTimer.current) clearTimeout(tapTimer.current);
      sample.current(position.current, false);
    };
  }, [active]);
  function togglePause() {
    if (
      longForm &&
      paused &&
      duration.current > 0 &&
      position.current >= duration.current - 0.25
    )
      seek(0);
    setControlsOverride(null);
    setPaused(value => !value);
    onSample(position.current, false);
    onEvent(paused ? 'play' : 'pause');
  }
  function tap() {
    if (suppressTap.current || !active) return;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    taps.current += 1;
    if (taps.current === 3) {
      taps.current = 0;
      toggleMuted();
      return;
    }
    tapTimer.current = setTimeout(() => {
      const count = taps.current;
      taps.current = 0;
      tapTimer.current = null;
      if (count === 2) onDoubleTap?.();
      else if (count === 1) togglePause();
    }, 280);
  }
  useEffect(() => {
    isActive.current = active;
  }, [active]);
  useEffect(() => {
    let alive = true;
    setBusy(true);
    setError('');
    const load = () =>
      send<Playback>(`/videos/${id}/playback`)
        .then(r => {
          if (alive) {
            if (!resumed.current) {
              if (longForm && !position.current)
                position.current = Math.max(
                  0,
                  (r.resumePositionMs || 0) / 1000,
                );
              resumed.current = true;
            }
            setData(r);
            setError('');
          }
        })
        .catch(e => {
          if (alive) setError(e.message);
        });
    load();
    const timer = setInterval(() => {
      if (isActive.current) load();
    }, 240000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [id, send, attempt, longForm]);
  function seek(value: number) {
    const next = Math.max(0, Math.min(duration.current, value));
    position.current = next;
    setTime(next);
    ref.current?.seek(next);
    onSample(next, false);
    onEvent('seek');
  }
  const qualities = (Platform.OS === 'ios' ? iosQualities : tracks).filter(
    t => t.height && (!saver || t.height <= 480),
  );
  const selected =
    quality === null || saver
      ? { type: SelectedVideoTrackType.AUTO }
      : { type: SelectedVideoTrackType.RESOLUTION, value: quality };
  const availableText = textTracks.length
    ? textTracks
    : data?.captions.map((t, index) => ({
        index,
        title: t.label,
        language: t.language,
      })) || [];
  const source = useMemo(
    () =>
      data
        ? {
            uri: data.url,
            bufferConfig: {
              // Media3 requires minBufferMs >= both startup thresholds.
              // Set all four values so SDK defaults cannot invalidate this.
              minBufferMs: saver ? 3000 : 5000,
              maxBufferMs: saver ? 5000 : 15000,
              bufferForPlaybackMs: 1000,
              bufferForPlaybackAfterRebufferMs: 2000,
              backBufferDurationMs: 0,
            },
            textTracks: data.captions.map(t => ({
              title: t.label,
              language: t.language as 'fr',
              type: TextTrackType.VTT,
              uri: t.url,
            })),
          }
        : undefined,
    [data, saver],
  );
  const progress = duration.current
    ? Math.max(0, Math.min(100, (time / duration.current) * 100))
    : 0;
  function formatTime(seconds: number) {
    const rounded = Math.max(0, Math.floor(seconds));
    return (
      Math.floor(rounded / 60) + ':' + String(rounded % 60).padStart(2, '0')
    );
  }

  return (
    <View style={s.player}>
      {!!ambientPoster && (
        <View style={s.ambientBackdrop} pointerEvents="none">
          <Image
            testID="feed-ambient-poster"
            source={{ uri: ambientPoster }}
            accessible={false}
            resizeMode="cover"
            resizeMethod="resize"
            blurRadius={3}
            fadeDuration={0}
            style={[
              s.ambientThumbnail,
              {
                transform: [{ scale: Math.max(width, stageHeight ?? 0) / 48 }],
              },
            ]}
          />
        </View>
      )}
      {data && (
        <Video
          key={attempt}
          ref={ref}
          source={source}
          style={landscapeFrame ? [s.landscapeMedia, landscapeFrame] : s.video}
          resizeMode="contain"
          subtitleStyle={subtitleStyle}
          paused={!active || !!error || settings || (paused && !boosting)}
          rate={boosting ? 2 : speed}
          muted={muted}
          repeat={!longForm}
          controls={nativeFullscreen}
          fullscreenOrientation="landscape"
          fullscreenAutorotate={false}
          onFullscreenPlayerWillPresent={() => {
            fullScreenRef.current = true;
            onFullscreenChange?.(true);
            setNativeFullscreen(true);
            NativeModules.PlaybackControls?.landscape(true);
          }}
          onFullscreenPlayerWillDismiss={() => {
            NativeModules.PlaybackControls?.landscape(false);
            setNativeFullscreen(false);
          }}
          onFullscreenPlayerDidDismiss={() => {
            fullScreenRef.current = false;
            fullscreenChanged.current?.(false);
          }}
          poster={
            data.thumbnail
              ? { source: { uri: data.thumbnail }, resizeMode: 'contain' }
              : undefined
          }
          playInBackground={false}
          playWhenInactive={false}
          maxBitRate={
            saver
              ? 800000
              : Platform.OS === 'ios' && quality
              ? iosQualities.find(t => t.height === quality)?.bitrate || 0
              : 0
          }
          selectedVideoTrack={Platform.OS === 'android' ? selected : undefined}
          selectedTextTrack={
            captionIndex >= 0
              ? { type: SelectedTrackType.INDEX, value: captionIndex }
              : { type: SelectedTrackType.DISABLED }
          }
          progressUpdateInterval={500}
          preferredForwardBufferDuration={saver ? 5 : 15}
          onLoad={e => {
            const { width: mediaWidth, height: mediaHeight } =
              e.naturalSize ?? {};
            setMediaRatio(
              mediaWidth && mediaHeight ? mediaWidth / mediaHeight : 0,
            );
            duration.current = e.duration;
            setTracks(e.videoTracks);
            setTextTracks(e.textTracks);
            if (position.current > 0)
              ref.current?.seek(
                Math.max(0, Math.min(position.current, e.duration - 0.1)),
              );
            buffering.current = false;
            setBusy(false);
          }}
          onTextTracks={e => setTextTracks(e.textTracks)}
          onVideoTracks={e => setTracks(e.videoTracks)}
          onBuffer={e => {
            buffering.current = e.isBuffering;
            setBusy(e.isBuffering);
          }}
          onProgress={e => {
            position.current = e.currentTime;
            setTime(e.currentTime);
            const playing =
              active &&
              !error &&
              !settings &&
              (!nativeFullscreen || nativePlaying.current) &&
              (!paused || boosting) &&
              !buffering.current;
            onSample(e.currentTime, playing);
            if (playing && !wasPlaying.current) onEvent('play');
            wasPlaying.current = playing;
          }}
          onPlaybackStateChanged={e => {
            nativePlaying.current = e.isPlaying;
            if (nativeFullscreen) {
              if (!buffering.current && !e.isSeeking) setPaused(!e.isPlaying);
              onSample(position.current, e.isPlaying);
              onEvent(e.isPlaying ? 'play' : 'pause');
            }
          }}
          onSeek={() => onEvent('seek')}
          onEnd={() => {
            onSample(duration.current, false);
            onEvent('complete');
            if (longForm) {
              setPaused(true);
              return;
            }
            onSample(0, false);
            onEvent('replay');
          }}
          onError={() => {
            sample.current(position.current, false);
            wasPlaying.current = false;
            setBusy(false);
            setError('La lecture a été interrompue. Réessayez.');
          }}
        />
      )}
      <Pressable
        testID="feed-gesture-surface"
        style={s.video}
        accessibilityRole="button"
        accessibilityLabel={paused ? 'Reprendre la vidéo' : 'Mettre en pause'}
        accessibilityHint="Double appui : j’aime. Triple appui : son. Maintenir : vitesse deux fois."
        accessibilityActions={[
          { name: 'activate', label: 'Lecture ou pause' },
          { name: 'like', label: 'J’aime' },
          { name: 'mute', label: muted ? 'Activer le son' : 'Couper le son' },
        ]}
        onAccessibilityAction={e => {
          if (e.nativeEvent.actionName === 'like') onDoubleTap?.();
          else if (e.nativeEvent.actionName === 'mute') toggleMuted();
          else togglePause();
        }}
        onPressIn={e => {
          suppressTap.current = false;
          touchOrigin.current = {
            x: e.nativeEvent.pageX,
            y: e.nativeEvent.pageY,
          };
        }}
        onTouchMove={e => {
          if (
            Math.abs(e.nativeEvent.pageX - touchOrigin.current.x) > 12 ||
            Math.abs(e.nativeEvent.pageY - touchOrigin.current.y) > 12
          )
            cancelGesture();
        }}
        onTouchCancel={cancelGesture}
        onLongPress={() => {
          cancelGesture();
          setBoosting(true);
        }}
        delayLongPress={400}
        onPressOut={() => setBoosting(false)}
        onPress={tap}
      />
      {paused && !boosting && (
        <View
          pointerEvents="none"
          style={[
            s.gestureFeedback,
            landscape && landscapeFrameTop > 0 && s.landscapeVideo,
          ]}
        >
          <View style={s.pauseBadge}>
            <Icon name="play" size={iconSize.pause} />
          </View>
        </View>
      )}
      {boosting && (
        <Text pointerEvents="none" style={s.speedFeedback}>
          ▶▶ 2×
        </Text>
      )}
      {busy && !error && (
        <View
          pointerEvents="none"
          style={s.buffering}
          accessibilityLiveRegion="polite"
        >
          <ActivityIndicator color="#ffc64b" />
          <Text style={s.text}>Chargement…</Text>
        </View>
      )}
      {!!error && (
        <View style={s.overlay}>
          <Text style={s.text} accessibilityRole="alert">
            {error}
          </Text>
          <Pressable
            testID="feed-retry"
            style={s.button}
            accessibilityRole="button"
            onPress={() => {
              setData(null);
              buffering.current = true;
              setAttempt(value => value + 1);
            }}
          >
            <Text style={s.buttonText}>Réessayer la lecture</Text>
          </Pressable>
        </View>
      )}
      <View style={s.playerControls} pointerEvents="box-none">
        {controlsVisible && (
          <View style={s.controlDock} pointerEvents="box-none">
            {longForm && (
              <>
                <Pressable
                  style={s.utilityButton}
                  accessibilityRole="button"
                  accessibilityLabel="Reculer de dix secondes"
                  onPress={() => seek(time - 10)}
                >
                  <Text style={s.text}>−10</Text>
                </Pressable>
                <Pressable
                  style={s.utilityButton}
                  accessibilityRole="button"
                  accessibilityLabel="Avancer de dix secondes"
                  onPress={() => seek(time + 10)}
                >
                  <Text style={s.text}>+10</Text>
                </Pressable>
                <Pressable
                  style={s.utilityButton}
                  accessibilityRole="button"
                  accessibilityLabel="Plein écran paysage"
                  onPress={() => ref.current?.presentFullscreenPlayer()}
                >
                  <Text style={s.text}>⛶</Text>
                </Pressable>
              </>
            )}
            <Pressable
              style={s.progress}
              onLayout={e => {
                progressWidth.current = e.nativeEvent.layout.width;
              }}
              accessibilityRole="adjustable"
              accessibilityLabel="Position de lecture"
              accessibilityValue={{
                min: 0,
                max: Math.floor(duration.current),
                now: Math.floor(time),
              }}
              accessibilityActions={[
                { name: 'increment', label: 'Avancer de dix secondes' },
                { name: 'decrement', label: 'Reculer de dix secondes' },
              ]}
              onAccessibilityAction={e =>
                seek(
                  time + (e.nativeEvent.actionName === 'increment' ? 10 : -10),
                )
              }
              onPress={e =>
                seek(
                  (e.nativeEvent.locationX / progressWidth.current) *
                    duration.current,
                )
              }
            >
              <View style={s.progressTrack} pointerEvents="none">
                <View style={[s.progressFill, { width: `${progress}%` }]}>
                  {duration.current > 0 && <View style={s.progressMarker} />}
                </View>
              </View>
              <Text style={s.playbackTime} pointerEvents="none">
                {formatTime(time)} / {formatTime(duration.current)}
              </Text>
            </Pressable>
            <Pressable
              testID="feed-sound-toggle"
              style={s.utilityButton}
              accessibilityRole="button"
              accessibilityLabel={muted ? 'Rétablir le son' : 'Couper le son'}
              accessibilityState={{ selected: !muted }}
              onPress={toggleMuted}
            >
              <Icon name={muted ? 'muted' : 'volume'} size={18} />
            </Pressable>
            <Pressable
              style={s.utilityButton}
              accessibilityRole="button"
              accessibilityLabel="Réglages de lecture"
              accessibilityState={{ expanded: settings }}
              onPress={() => {
                sample.current(position.current, false);
                wasPlaying.current = false;
                setSettings(true);
              }}
            >
              <Icon name="settings" size={18} />
            </Pressable>
          </View>
        )}
        {active && (
          <Pressable
            testID="feed-controls-toggle"
            style={[s.controlsToggle, !controlsVisible && s.controlsToggleIdle]}
            accessibilityRole="button"
            accessibilityLabel={
              controlsVisible
                ? 'Masquer les commandes de lecture'
                : 'Afficher les commandes de lecture'
            }
            accessibilityState={{ expanded: controlsVisible }}
            onPress={() => setControlsOverride(!controlsVisible)}
          >
            <Icon
              name={controlsVisible ? 'close' : 'sliders'}
              size={controlsVisible ? 18 : 16}
            />
          </Pressable>
        )}
        {!controlsVisible && (
          <View style={s.edgeProgress} pointerEvents="none">
            <View style={[s.edgeProgressFill, { width: `${progress}%` }]} />
          </View>
        )}
      </View>
      <Modal
        visible={settings}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => setSettings(false)}
      >
        <Pressable
          style={s.actionBackdrop}
          accessibilityRole="button"
          accessibilityLabel="Fermer les réglages de lecture"
          onPress={() => setSettings(false)}
        />
        <ScrollView
          style={[
            s.playbackSheet,
            { maxHeight: '85%' },
            { paddingBottom: Math.max(16, insets.bottom + 8) },
          ]}
        >
          <Text style={s.playbackSheetTitle}>Réglages de lecture</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {[0.5, 0.75, 1, 1.25, 1.5, 2].map(value => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityLabel={'Vitesse ' + value + '×'}
                accessibilityState={{ selected: speed === value }}
                style={[
                  s.button,
                  {
                    minWidth: 44,
                    borderWidth: speed === value ? 1 : 0,
                    borderColor: '#ffc64b',
                  },
                ]}
                onPress={() => setSpeed(value)}
              >
                <Text style={s.buttonText}>{value}×</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={s.button} onPress={() => seek(time - 10)}>
            <Text style={s.buttonText}>−10 s</Text>
          </Pressable>
          <Pressable style={s.button} onPress={() => seek(time + 10)}>
            <Text style={s.buttonText}>+10 s</Text>
          </Pressable>
          <Pressable
            style={s.button}
            disabled={saver || data?.type === 'mp4' || !qualities.length}
            onPress={() => {
              const values = [...new Set(qualities.map(t => t.height!))];
              const next = values[values.indexOf(quality || -1) + 1];
              setQuality(next ?? null);
            }}
          >
            <Text style={s.buttonText}>
              {Platform.OS === 'ios' ? 'Qualité maximale : ' : 'Qualité : '}
              {saver
                ? 'Économie auto'
                : quality
                ? quality + 'p'
                : data?.type === 'mp4'
                ? 'Source'
                : 'Auto'}
            </Text>
          </Pressable>
          <Pressable
            testID="feed-captions"
            style={s.button}
            onPress={() => {
              const values = availableText.map(t => t.index);
              setCaptionIndex(values[values.indexOf(captionIndex) + 1] ?? -1);
            }}
          >
            <Text style={s.buttonText}>
              Sous-titres :{' '}
              {captionIndex >= 0
                ? availableText.find(t => t.index === captionIndex)?.title ||
                  'activés'
                : 'désactivés'}
            </Text>
          </Pressable>
        </ScrollView>
      </Modal>
    </View>
  );
}
