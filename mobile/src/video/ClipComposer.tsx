import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Image,
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Video, { ViewType, type VideoRef } from 'react-native-video';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import { Icon } from '../components/Icon';
import { Button } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { Toast } from '../components/Toast';
import { useTransientMessage } from '../components/useTransientMessage';
import { ArtworkView, textLayerStyle } from './ArtworkView';
import {
  clamp,
  emptyArtwork,
  fitFrame,
  hasArtwork,
  type Artwork,
  type TextLayer,
} from './artwork';
import { TrimControl } from './TrimControl';
import {
  clipDuration,
  neutralGrading,
  timeLabel,
  type ClipEdit,
} from './editing';
import { type SequenceOptions } from './SequenceControls';
import { TimedTextControls } from './TimedTextControls';
import { StudioTimeline } from './StudioTimeline';
import { StudioSlider } from './StudioSlider';
import { StudioIcon } from './StudioIcon';
import { useStudioHistory } from './useStudioHistory';
import { locateTime, projectDuration } from './studio-project';
import type { Transition } from './editing';
import type { Framing } from './editing';
export type Composition = {
  edit: ClipEdit;
  cover: number;
  duration: number;
  art: Artwork;
  overlay?: string;
};
type Tool =
  | 'text'
  | 'stickers'
  | 'draw'
  | 'effects'
  | 'trim'
  | 'speed'
  | 'cover'
  | 'framing'
  | 'clips'
  | 'timed'
  | null;
const colors = [
  '#ffffff',
  '#111111',
  '#ffc64b',
  '#de4b2c',
  '#9b83ff',
  '#67c6f4',
];
const titles = {
  text: 'Votre texte',
  stickers: 'Stickers',
  draw: 'Dessiner',
  effects: 'Effets',
  trim: 'Choisir votre extrait',
  speed: 'Vitesse',
  cover: 'Image de couverture',
  framing: 'Recadrer',
  clips: 'Séquences',
  timed: 'Texte minuté',
};
export function ClipComposer({
  uri,
  initial,
  done,
  cancel,
  sequenceOptions,
}: {
  uri: string;
  initial?: Composition;
  done: (result: Composition) => void;
  cancel: (result: Composition) => void;
  sequenceOptions?: SequenceOptions;
}) {
  const reducedMotion = useReducedMotion();
  const [edit, setEdit] = useState<ClipEdit>(
    initial?.edit || { start: 0, end: 0, speed: 1, muted: false },
  );
  const [art, setArt] = useState<Artwork>(initial?.art || emptyArtwork()),
    [duration, setDuration] = useState(initial?.duration || 0),
    [cover, setCover] = useState(initial?.cover || 0);
  const [area, setArea] = useState({ width: 1, height: 1 }),
    [source, setSource] = useState({ width: 9, height: 16 }),
    [tool, setTool] = useState<Tool>(null),
    [paused, setPaused] = useState(false),
    [cursor, setCursor] = useState(0),
    [capturing, setCapturing] = useState(false),
    [active, setActive] = useState(AppState.currentState === 'active'),
    [previewError, setPreviewError] = useState(false),
    [buffering, setBuffering] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [transitionChoice, setTransitionChoice] = useState<Transition>('cut');
  const [junction, setJunction] = useState(1);
  const [color, setColor] = useState('#ffffff'),
    [brush, setBrush] = useState(0.014),
    [text, setText] = useState(''),
    [textId, setTextId] = useState<string | null>(null),
    [textSize, setTextSize] = useState(0.06),
    [background, setBackground] = useState<TextLayer['background']>('none');
  const [undoneStrokes, setUndoneStrokes] = useState<Artwork['strokes']>([]);
  const [notice, showNotice, dismiss] = useTransientMessage(6000);
  const player = useRef<VideoRef>(null),
    canvas = useRef<React.ComponentRef<typeof View>>(null),
    hitbox = useRef<React.ComponentRef<typeof View>>(null),
    origin = useRef({ x: 0, y: 0 }),
    strokeId = useRef<string | null>(null),
    sequence = useRef(Date.now());
  const [ratioWidth, ratioHeight] = edit.framing
    ? edit.framing.ratio.split(':').map(Number)
    : [
        sequenceOptions?.clips[0]?.width || source.width,
        sequenceOptions?.clips[0]?.height || source.height,
      ];
  const frame = fitFrame(area.width, area.height, ratioWidth, ratioHeight);
  const scale = edit.framing
    ? Math.max(frame.width / source.width, frame.height / source.height) *
      edit.framing.zoom
    : 0;
  const videoStyle = edit.framing
    ? {
        position: 'absolute' as const,
        width: source.width * scale,
        height: source.height * scale,
        left: (frame.width - source.width * scale) * edit.framing.x,
        top: (frame.height - source.height * scale) * edit.framing.y,
      }
    : StyleSheet.absoluteFill;
  const videoSource = useMemo(() => ({ uri }), [uri]);
  const montageTime =
    (sequenceOptions?.offset || 0) +
    Math.max(0, (cursor - edit.start) / edit.speed);
  const grading = edit.grading ?? neutralGrading;
  const hasGrade = Platform.OS === 'android' && !!edit.grading;
  const gradeStyle = hasGrade
    ? {
        filter: [
          { contrast: 1 + (grading.contrast - 1) * grading.intensity },
          { saturate: 1 + (grading.saturation - 1) * grading.intensity },
        ],
      }
    : undefined;
  const alive = useRef(true),
    preparing = useRef(false);
  useEffect(() => {
    alive.current = true;
    const subscription = AppState.addEventListener('change', state =>
      setActive(state === 'active'),
    );
    return () => {
      subscription.remove();
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', event =>
      setKeyboardInset(Math.max(0, event.endCoordinates.height)),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () =>
      setKeyboardInset(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const result = (): Composition => ({ edit, art, duration, cover });
  const history = useStudioHistory(uri, { edit, art, cover }, value => {
    setEdit(value.edit);
    setArt(value.art);
    setCover(value.cover);
    setPaused(true);
  });
  const latest = useRef({ result: result(), sequenceOptions });
  latest.current = { result: result(), sequenceOptions };
  const previousUri = useRef(uri);
  const pendingSeek = useRef<number | undefined>(undefined);
  const advancing = useRef(false);
  useEffect(() => {
    if (previousUri.current === uri) return;
    previousUri.current = uri;
    const value = initial;
    setEdit(value?.edit || { start: 0, end: 0, speed: 1, muted: false });
    setArt(value?.art || emptyArtwork());
    setDuration(value?.duration || 0);
    setCover(value?.cover || 0);
    pendingSeek.current = sequenceOptions?.seekTo ?? value?.edit.start ?? 0;
    setCursor(pendingSeek.current);
    const metadata = sequenceOptions?.clips[sequenceOptions.selected];
    if (metadata?.width && metadata.height)
      setSource({ width: metadata.width, height: metadata.height });
    setPreviewError(false);
    setBuffering(true);
    // URI is the identity of a clip; project edits must not reset local gesture state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri]);
  useEffect(() => {
    const timer = setTimeout(
      () => latest.current.sequenceOptions?.change(latest.current.result),
      180,
    );
    return () => clearTimeout(timer);
  }, [edit, art, duration, cover]);
  const timelineClips = sequenceOptions?.clips.map((clip, index) =>
    index === sequenceOptions.selected ? { ...clip, duration, edit } : clip,
  );
  const total = timelineClips
    ? projectDuration(
        timelineClips.map(clip => clip.edit),
        sequenceOptions!.transition,
      )
    : clipDuration(edit);
  function seekProject(seconds: number) {
    setPaused(true);
    if (!sequenceOptions || !timelineClips) {
      seek(edit.start + seconds * edit.speed);
      return;
    }
    const target = locateTime(
      timelineClips.map(clip => clip.edit),
      sequenceOptions.transition,
      seconds,
    );
    if (target.index === sequenceOptions.selected) seek(target.source);
    else sequenceOptions.select(target.index, result(), target.source);
  }
  function advance() {
    if (advancing.current) return;
    advancing.current = true;
    if (
      sequenceOptions &&
      sequenceOptions.selected < sequenceOptions.count - 1
    ) {
      const nextIndex = sequenceOptions.selected + 1;
      const nextEdit = sequenceOptions.clips[nextIndex].edit;
      sequenceOptions.select(
        nextIndex,
        result(),
        nextEdit.start +
          (sequenceOptions.transition === 'dissolve'
            ? 0.25 * nextEdit.speed
            : 0),
      );
    } else {
      setPaused(true);
      seek(edit.end - 0.01);
      advancing.current = false;
    }
  }
  function applyTransition() {
    if (!sequenceOptions) return;
    if (
      transitionChoice === 'dissolve' &&
      timelineClips?.some(clip => clipDuration(clip.edit) < 0.5)
    ) {
      showNotice('Gardez au moins 0,5 seconde par clip pour ce fondu.');
      return;
    }
    sequenceOptions.setTransition(transitionChoice);
    setTool(null);
  }
  function selectTool(value: Tool) {
    Keyboard.dismiss();
    if (value === 'text') {
      setText('');
      setTextId(null);
      setBackground('none');
    }
    setTool(current => (current === value ? null : value));
  }
  function addText() {
    if (!text.trim()) {
      Keyboard.dismiss();
      setTool(null);
      return;
    }
    if (!textId && art.texts.length >= 8) {
      showNotice('Vous pouvez ajouter jusqu’à huit textes ou stickers.');
      return;
    }
    const layer: TextLayer = {
      id: textId || 'text-' + ++sequence.current,
      text: text.trim().slice(0, 200),
      x: 0.12,
      y: 0.42,
      size: textSize,
      color,
      background,
    };
    setArt(old => ({
      ...old,
      texts: textId
        ? old.texts.map(existing =>
            existing.id === textId
              ? { ...layer, x: existing.x, y: existing.y }
              : existing,
          )
        : [...old.texts, layer],
    }));
    setTool(null);
    Keyboard.dismiss();
  }
  function editText(layer: TextLayer) {
    setTextId(layer.id);
    setText(layer.text);
    setTextSize(layer.size);
    setColor(layer.color);
    setBackground(layer.background);
    setTool('text');
  }
  function point(pageX: number, pageY: number) {
    return {
      x: clamp((pageX - origin.current.x) / frame.width),
      y: clamp((pageY - origin.current.y) / frame.height),
    };
  }
  function begin(e: GestureResponderEvent) {
    setUndoneStrokes([]);
    if (art.strokes.length >= 40) {
      showNotice('Quarante traits maximum. Annulez un trait pour continuer.');
      return;
    }
    const { pageX, pageY } = e.nativeEvent;
    hitbox.current?.measureInWindow((x, y) => {
      origin.current = { x, y };
      const id = 'stroke-' + ++sequence.current;
      strokeId.current = id;
      const p = point(pageX, pageY);
      setArt(old => ({
        ...old,
        strokes: [
          ...old.strokes,
          {
            id,
            color,
            width: brush,
            points: [p, { x: Math.min(1, p.x + 0.0001), y: p.y }],
          },
        ],
      }));
    });
  }
  function draw(e: GestureResponderEvent) {
    const id = strokeId.current;
    if (!id) return;
    const p = point(e.nativeEvent.pageX, e.nativeEvent.pageY);
    setArt(old => ({
      ...old,
      strokes: old.strokes.map(stroke => {
        if (stroke.id !== id || stroke.points.length >= 300) return stroke;
        const last = stroke.points.at(-1)!;
        if (Math.hypot(last.x - p.x, last.y - p.y) < 0.002) return stroke;
        return { ...stroke, points: [...stroke.points, p] };
      }),
    }));
  }
  function seek(position: number) {
    setCursor(position);
    player.current?.seek(position);
  }
  function trim(start: number, end: number) {
    setEdit(old => ({ ...old, start, end }));
    setCover(value => clamp(value, start, end - 0.05));
    setCursor(start);
    player.current?.seek(start);
  }
  async function next() {
    if (!duration || preparing.current || previewError) return;
    preparing.current = true;
    setCapturing(true);
    setPaused(true);
    Keyboard.dismiss();
    try {
      let overlay: string | undefined;
      if (hasArtwork(art)) {
        await new Promise<void>(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
        if (!alive.current) return;
        const scale = Math.min(
          PixelRatio.get(),
          1920 / Math.max(frame.width, frame.height),
        );
        overlay = await captureRef(canvas, {
          format: 'png',
          result: 'tmpfile',
          width: Math.max(16, Math.round(frame.width * scale)),
          height: Math.max(16, Math.round(frame.height * scale)),
        });
      }
      if (!alive.current) {
        if (overlay) releaseCapture(overlay);
        return;
      }
      done({ ...result(), overlay });
    } catch {
      if (alive.current)
        showNotice('Le montage n’a pas pu être préparé. Réessayez.');
    } finally {
      preparing.current = false;
      if (alive.current) setCapturing(false);
    }
  }
  function cancelEditor() {
    if (tool) {
      closePanel();
      return;
    }
    alive.current = false;
    Keyboard.dismiss();
    cancel(result());
  }
  const closePanel = () => {
    if (tool === 'text') {
      addText();
      return;
    }
    Keyboard.dismiss();
    setTool(null);
  };
  const nextBlocked =
    !duration || capturing || tool === 'text' || previewError;
  return (
    <Modal
      visible
      presentationStyle="fullScreen"
      animationType={reducedMotion ? 'none' : 'slide'}
      onRequestClose={() => (tool ? closePanel() : cancelEditor())}
    >
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView
          style={[s.flex, { paddingBottom: keyboardInset }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={s.header}>
            <Pressable
              style={s.iconButton}
              accessibilityRole="button"
              accessibilityLabel="Fermer le montage"
              onPress={cancelEditor}
            >
              <Text style={s.close}>×</Text>
            </Pressable>
            <View style={s.projectTitle}>
              <Text style={s.headerTitle}>Votre montage</Text>
              <Text style={s.help}>
                Brouillon local · {sequenceOptions?.count || 1} clip
                {(sequenceOptions?.count || 1) > 1 ? 's' : ''}
              </Text>
            </View>
            <Pressable
              style={[s.next, nextBlocked && s.nextDisabled]}
              disabled={nextBlocked}
              accessibilityRole="button"
              accessibilityLabel="Suivant"
              accessibilityState={{ disabled: nextBlocked }}
              onPress={() => void next()}
            >
              <Text style={[s.nextLabel, nextBlocked && s.nextLabelDisabled]}>
                {capturing ? '…' : 'Suivant'}
              </Text>
            </Pressable>
          </View>
          <View
            testID="composer-stage"
            style={s.stage}
            onLayout={e =>
              setArea({
                width: Math.max(1, e.nativeEvent.layout.width),
                height: Math.max(1, e.nativeEvent.layout.height),
              })
            }
          >
            <View
              pointerEvents="none"
              style={[s.absolute, frame, s.cropWindow, gradeStyle]}
            >
              <Video
                ref={player}
                source={videoSource}
                style={videoStyle}
                viewType={
                  edit.framing || hasGrade ? ViewType.TEXTURE : undefined
                }
                resizeMode="contain"
                paused={
                  paused || capturing || !active || !!tool || previewError
                }
                rate={edit.speed}
                muted={edit.muted}
                progressUpdateInterval={80}
                onLoad={value => {
                  advancing.current = false;
                  setBuffering(false);
                  setPreviewError(false);
                  if (
                    !Number.isFinite(value.duration) ||
                    value.duration < 0.25
                  ) {
                    setPreviewError(true);
                    showNotice('Cette vidéo ne peut pas être montée.');
                    return;
                  }
                  setDuration(value.duration);
                  setEdit(old =>
                    old.end ? old : { ...old, end: value.duration },
                  );
                  if (value.naturalSize?.width && value.naturalSize.height)
                    setSource({
                      width: value.naturalSize.width,
                      height: value.naturalSize.height,
                    });
                  player.current?.seek(pendingSeek.current ?? edit.start);
                  pendingSeek.current = undefined;
                }}
                onProgress={value => {
                  setCursor(value.currentTime);
                  if (
                    !paused &&
                    value.currentTime >= edit.end - 0.04 &&
                    edit.end > 0
                  )
                    advance();
                }}
                onEnd={advance}
                onSeek={value => setCursor(value.currentTime)}
                onBuffer={value => setBuffering(value.isBuffering)}
                onError={() => {
                  setPreviewError(true);
                  showNotice(
                    'La vidéo ne peut pas être prévisualisée. Revenez à l’import pour choisir un autre fichier.',
                  );
                }}
              />
            </View>
            <Pressable
              style={StyleSheet.absoluteFill}
              accessibilityRole="button"
              accessibilityLabel={
                paused ? 'Lire l’aperçu' : 'Mettre l’aperçu en pause'
              }
              onPress={() => setPaused(value => !value)}
            />
            <View pointerEvents="box-none" style={[s.absolute, frame]}>
              <ArtworkView
                ref={canvas}
                collapsable={false}
                art={
                  tool === 'text' && text.trim()
                    ? {
                        ...art,
                        texts: textId
                          ? art.texts.map(layer =>
                              layer.id === textId
                                ? {
                                    ...layer,
                                    text,
                                    color,
                                    size: textSize,
                                    background,
                                  }
                                : layer,
                            )
                          : [
                              ...art.texts,
                              {
                                id: 'preview-text',
                                text,
                                color,
                                size: textSize,
                                background,
                                x: 0.12,
                                y: 0.42,
                              },
                            ],
                      }
                    : art
                }
                width={frame.width}
                height={frame.height}
                pointerEvents="none"
              />
              <View style={s.timedPreview} pointerEvents="none">
                {edit.timedTexts
                  ?.filter(
                    layer =>
                      montageTime >= layer.start && montageTime < layer.end,
                  )
                  .map((layer, index) => (
                    <Text
                      key={index}
                      style={[
                        s.timedText,
                        {
                          fontSize: Math.max(
                            8,
                            Math.min(frame.height * 0.052, frame.width * 0.08),
                          ),
                        },
                      ]}
                    >
                      {layer.text}
                    </Text>
                  ))}
              </View>
              {tool !== 'draw' &&
                art.texts.map(layer => (
                  <MoveText
                    key={layer.id}
                    layer={layer}
                    selected={textId === layer.id}
                    width={frame.width}
                    height={frame.height}
                    edit={() => editText(layer)}
                    change={(x, y) =>
                      setArt(old => ({
                        ...old,
                        texts: old.texts.map(value =>
                          value.id === layer.id ? { ...value, x, y } : value,
                        ),
                      }))
                    }
                  />
                ))}
              {tool === 'draw' && (
                <View
                  ref={hitbox}
                  style={StyleSheet.absoluteFill}
                  onStartShouldSetResponder={() => true}
                  onResponderGrant={begin}
                  onResponderMove={draw}
                  onResponderRelease={() => {
                    strokeId.current = null;
                  }}
                  onResponderTerminate={() => {
                    strokeId.current = null;
                  }}
                  accessibilityLabel="Zone de dessin"
                />
              )}
            </View>
            {tool === 'framing' && edit.framing && (
              <View pointerEvents="none" style={[s.absolute, frame]}>
                <View style={s.guideHorizontal} />
                <View style={s.guideVertical} />
              </View>
            )}
            {tool === 'framing' && edit.framing && (
              <View style={[s.absolute, frame]}>
                <CropGesture
                  value={edit.framing}
                  overflowX={Math.max(0, source.width * scale - frame.width)}
                  overflowY={Math.max(0, source.height * scale - frame.height)}
                  change={framing => setEdit(old => ({ ...old, framing }))}
                />
              </View>
            )}
            {buffering && !previewError && (
              <ActivityIndicator
                style={s.paused}
                color="#ffc64b"
                accessibilityLabel="Chargement de l’aperçu"
              />
            )}
            {paused && !buffering && !tool && (
              <View pointerEvents="none" style={s.paused}>
                <Icon name="play" size={40} />
              </View>
            )}
          </View>
          {!!tool && !(tool === 'trim' && sequenceOptions) && (
            <View style={[s.sheet, keyboardInset > 0 && s.sheetTyping]}>
              <View style={s.sheetHeader}>
                <Text style={s.sheetTitle}>{titles[tool]}</Text>
                <View style={s.sheetActions}>
                  {tool === 'text' && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Terminer le texte"
                      onPress={addText}
                      style={s.validateText}
                    >
                      <Text style={s.validateTextLabel}>Terminer</Text>
                    </Pressable>
                  )}
                  {tool === 'clips' && sequenceOptions && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Appliquer la transition"
                      onPress={applyTransition}
                      style={s.apply}
                    >
                      <Text style={s.applyLabel}>Appliquer</Text>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Fermer les outils"
                    style={s.iconButton}
                    onPress={closePanel}
                  >
                    <Text style={s.close}>×</Text>
                  </Pressable>
                </View>
              </View>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={s.sheetContent}
              >
                {tool === 'text' && (
                  <>
                    <TextInput
                      accessibilityLabel="Texte sur la vidéo"
                      autoFocus
                      multiline
                      maxLength={200}
                      placeholder="Votre histoire, vos mots."
                      placeholderTextColor="#8d8d91"
                      value={text}
                      onChangeText={setText}
                      style={s.textInput}
                    />
                    <ColorChoices value={color} change={setColor} />
                    <View style={s.row}>
                      {([0.045, 0.06, 0.09] as const).map((size, index) => (
                        <Choice
                          key={size}
                          selected={textSize === size}
                          title={['Petit', 'Moyen', 'Grand'][index]}
                          press={() => setTextSize(size)}
                        />
                      ))}
                    </View>
                    <View style={s.row}>
                      {(['none', 'dark', 'light'] as const).map(value => (
                        <Choice
                          key={value}
                          selected={background === value}
                          title={
                            {
                              none: 'Sans fond',
                              dark: 'Fond sombre',
                              light: 'Fond clair',
                            }[value]
                          }
                          press={() => setBackground(value)}
                        />
                      ))}
                    </View>
                    <StudioSlider
                      label="Taille du calque"
                      min={0.03}
                      max={0.22}
                      value={textSize}
                      change={setTextSize}
                      format={value => Math.round(value * 100) + ' %'}
                    />
                    {textId && (
                      <>
                        <View style={s.row}>
                          <Choice
                            title="Premier plan"
                            press={() =>
                              setArt(old => ({
                                ...old,
                                texts: [
                                  ...old.texts.filter(
                                    layer => layer.id !== textId,
                                  ),
                                  ...old.texts.filter(
                                    layer => layer.id === textId,
                                  ),
                                ],
                              }))
                            }
                          />
                          <Choice
                            title="Arrière-plan"
                            press={() =>
                              setArt(old => ({
                                ...old,
                                texts: [
                                  ...old.texts.filter(
                                    layer => layer.id === textId,
                                  ),
                                  ...old.texts.filter(
                                    layer => layer.id !== textId,
                                  ),
                                ],
                              }))
                            }
                          />
                        </View>
                        <Button
                          secondary
                          title="Supprimer ce texte"
                          onPress={() => {
                            setArt(old => ({
                              ...old,
                              texts: old.texts.filter(
                                layer => layer.id !== textId,
                              ),
                            }));
                            Keyboard.dismiss();
                            setTool(null);
                          }}
                        />
                      </>
                    )}
                  </>
                )}
                {tool === 'stickers' && (
                  <View style={s.row}>
                    {['❤️', '🔥', '✨', '😂', '👏', '🎉', '👀', '💛'].map(
                      emoji => (
                        <Pressable
                          key={emoji}
                          accessibilityRole="button"
                          accessibilityLabel={'Ajouter ' + emoji}
                          style={s.sticker}
                          onPress={() => {
                            if (art.texts.length >= 8) {
                              showNotice('Huit textes ou stickers maximum.');
                              return;
                            }
                            setArt(old => ({
                              ...old,
                              texts: [
                                ...old.texts,
                                {
                                  id: 'sticker-' + ++sequence.current,
                                  text: emoji,
                                  x: 0.35,
                                  y: 0.4,
                                  size: 0.16,
                                  color: '#fff',
                                  background: 'none',
                                },
                              ],
                            }));
                            setTool(null);
                          }}
                        >
                          <Text style={s.emoji}>{emoji}</Text>
                        </Pressable>
                      ),
                    )}
                  </View>
                )}
                {tool === 'draw' && (
                  <>
                    <ColorChoices value={color} change={setColor} />
                    <View style={s.row}>
                      {([0.008, 0.014, 0.03] as const).map((size, index) => (
                        <Choice
                          key={size}
                          selected={brush === size}
                          title={['Fin', 'Moyen', 'Large'][index]}
                          press={() => setBrush(size)}
                        />
                      ))}
                    </View>
                    <Text style={s.help}>
                      Dessinez directement sur la vidéo.
                    </Text>
                    <View style={s.row}>
                      <Choice
                        title="Annuler le dernier trait"
                        press={() => {
                          if (art.strokes.length)
                            setUndoneStrokes(values => [
                              ...values,
                              art.strokes.at(-1)!,
                            ]);
                          setArt(old => ({
                            ...old,
                            strokes: old.strokes.slice(0, -1),
                          }));
                        }}
                      />
                      {undoneStrokes.length > 0 && (
                        <Choice
                          title="Refaire le trait"
                          press={() => {
                            setArt(old => ({
                              ...old,
                              strokes: [...old.strokes, undoneStrokes.at(-1)!],
                            }));
                            setUndoneStrokes(values => values.slice(0, -1));
                          }}
                        />
                      )}
                      <Choice
                        title="Effacer les dessins"
                        press={() => setArt(old => ({ ...old, strokes: [] }))}
                      />
                    </View>
                  </>
                )}
                {tool === 'effects' && (
                  <>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={s.filterStrip}
                    >
                      {(['none', 'warm', 'cool', 'vignette'] as const).map(
                        effect => (
                          <Pressable
                            key={effect}
                            accessibilityRole="button"
                            accessibilityLabel={
                              {
                                none: 'Original',
                                warm: 'Chaud',
                                cool: 'Frais',
                                vignette: 'Vignette',
                              }[effect]
                            }
                            accessibilityState={{
                              selected: art.effect === effect,
                            }}
                            onPress={() => setArt(old => ({ ...old, effect }))}
                            style={[
                              s.filterCard,
                              art.effect === effect && s.filterSelected,
                            ]}
                          >
                            {!!timelineClips?.[sequenceOptions?.selected || 0]
                              ?.thumbnails[0] && (
                              <Image
                                source={{
                                  uri: timelineClips[
                                    sequenceOptions?.selected || 0
                                  ].thumbnails[0],
                                }}
                                style={s.filterImage}
                                resizeMode="cover"
                              />
                            )}
                            <View
                              pointerEvents="none"
                              style={[
                                s.filterImage,
                                {
                                  backgroundColor: {
                                    none: 'transparent',
                                    warm: '#ff9d3040',
                                    cool: '#4070ff40',
                                    vignette: '#00000055',
                                  }[effect],
                                },
                              ]}
                            />
                            <Text style={s.filterName}>
                              {
                                {
                                  none: 'Original',
                                  warm: 'Chaud',
                                  cool: 'Frais',
                                  vignette: 'Vignette',
                                }[effect]
                              }
                            </Text>
                          </Pressable>
                        ),
                      )}
                    </ScrollView>
                    {(
                      [
                        ['contrast', 'Contraste', 0.75, 1.5],
                        ['saturation', 'Saturation', 0, 2],
                        ['intensity', 'Intensité', 0, 1],
                      ] as const
                    ).map(([key, label, min, max]) => (
                      <StudioSlider
                        key={key}
                        label={label}
                        value={grading[key]}
                        min={min}
                        max={max}
                        format={value => Math.round(value * 100) + ' %'}
                        change={value =>
                          setEdit(old => ({
                            ...old,
                            grading: { ...grading, [key]: value },
                          }))
                        }
                      />
                    ))}
                    <Choice
                      title="Réinitialiser la couleur"
                      press={() =>
                        setEdit(old => ({ ...old, grading: undefined }))
                      }
                    />
                    {Platform.OS !== 'android' && (
                      <Text style={s.help}>
                        Le réglage couleur est appliqué à l’export.
                      </Text>
                    )}
                  </>
                )}
                {tool === 'clips' && sequenceOptions && (
                  <>
                    <Text style={s.help}>
                      Jonction {junction} · Ce choix s’applique à toutes les
                      jonctions.
                    </Text>
                    <View style={s.row}>
                      {(
                        [
                          ['cut', 'Coupe franche', '0 s'],
                          ['fade', 'Fondu au noir', '0,2 s par côté maximum'],
                          [
                            'dissolve',
                            'Fondu enchaîné',
                            '0,25 s de chevauchement',
                          ],
                        ] as const
                      ).map(([value, label, detail]) => (
                        <Choice
                          key={value}
                          title={label + ' · ' + detail}
                          selected={transitionChoice === value}
                          press={() => setTransitionChoice(value)}
                        />
                      ))}
                    </View>
                    <Text style={s.help}>
                      La jonction exacte est vérifiable dans l’aperçu encodé
                      avant publication. L’aperçu de travail utilise un seul
                      lecteur.
                    </Text>
                  </>
                )}
                {tool === 'timed' && (
                  <TimedTextControls
                    total={total}
                    layers={edit.timedTexts || []}
                    seconds={montageTime}
                    change={timedTexts =>
                      setEdit(old => ({ ...old, timedTexts }))
                    }
                  />
                )}
                {tool === 'framing' && (
                  <>
                    <Text style={s.help}>Modèles TALA</Text>
                    <View style={s.row}>
                      <Choice
                        title="Portrait lumineux"
                        press={() =>
                          setEdit(old => ({
                            ...old,
                            framing: { ratio: '9:16', zoom: 1, x: 0.5, y: 0.5 },
                            grading: {
                              contrast: 1.1,
                              saturation: 1.2,
                              intensity: 0.7,
                            },
                          }))
                        }
                      />
                      <Choice
                        title="Carré noir et blanc"
                        press={() =>
                          setEdit(old => ({
                            ...old,
                            framing: { ratio: '1:1', zoom: 1, x: 0.5, y: 0.5 },
                            grading: {
                              contrast: 1.2,
                              saturation: 0,
                              intensity: 1,
                            },
                          }))
                        }
                      />
                    </View>
                    <View style={s.row}>
                      <Choice
                        title="Original"
                        selected={!edit.framing}
                        press={() =>
                          setEdit(old => ({ ...old, framing: undefined }))
                        }
                      />
                      {(['9:16', '1:1', '16:9'] as const).map(ratio => (
                        <Choice
                          key={ratio}
                          title={ratio}
                          selected={edit.framing?.ratio === ratio}
                          press={() =>
                            setEdit(old => ({
                              ...old,
                              framing: { ratio, zoom: 1, x: 0.5, y: 0.5 },
                            }))
                          }
                        />
                      ))}
                    </View>
                    <Text style={s.help}>
                      {edit.framing
                        ? 'Remplir · recadrage sans étirement'
                        : 'Contenir · média entier'}
                    </Text>
                    {edit.framing && (
                      <>
                        {(
                          [
                            ['zoom', 'Zoom', 1, 3],
                            ['x', 'Position horizontale', 0, 1],
                            ['y', 'Position verticale', 0, 1],
                          ] as const
                        ).map(([field, label, min, max]) => (
                          <StudioSlider
                            key={field}
                            label={label}
                            min={min}
                            max={max}
                            value={edit.framing![field]}
                            change={value =>
                              setEdit(old =>
                                old.framing
                                  ? {
                                      ...old,
                                      framing: {
                                        ...old.framing,
                                        [field]: value,
                                      },
                                    }
                                  : old,
                              )
                            }
                          />
                        ))}
                        <Choice
                          title="Réinitialiser le cadrage"
                          press={() =>
                            setEdit(old =>
                              old.framing
                                ? {
                                    ...old,
                                    framing: {
                                      ...old.framing,
                                      zoom: 1,
                                      x: 0.5,
                                      y: 0.5,
                                    },
                                  }
                                : old,
                            )
                          }
                        />
                      </>
                    )}
                  </>
                )}
                {tool === 'trim' && !sequenceOptions && (
                  <TrimControl
                    duration={duration}
                    start={edit.start}
                    end={edit.end}
                    cursor={cursor}
                    onChange={trim}
                  />
                )}
                {tool === 'speed' && (
                  <View style={s.row}>
                    {([0.5, 1, 1.5, 2] as const).map(speed => (
                      <Choice
                        key={speed}
                        selected={edit.speed === speed}
                        title={speed + '×'}
                        press={() => setEdit(old => ({ ...old, speed }))}
                      />
                    ))}
                  </View>
                )}
                {tool === 'cover' && (
                  <>
                    <View style={s.row}>
                      <Choice
                        title="−1 s"
                        press={() =>
                          seek(clamp(cursor - 1, edit.start, edit.end - 0.05))
                        }
                      />
                      <Text style={s.help}>{timeLabel(cursor)}</Text>
                      <Choice
                        title="+1 s"
                        press={() =>
                          seek(clamp(cursor + 1, edit.start, edit.end - 0.05))
                        }
                      />
                    </View>
                    <Button
                      title="Choisir l’image actuelle comme couverture"
                      onPress={() => {
                        setCover(clamp(cursor, edit.start, edit.end - 0.05));
                        closePanel();
                      }}
                    />
                    <Text style={s.help}>
                      Couverture choisie à{' '}
                      {timeLabel((cover - edit.start) / edit.speed)} dans votre
                      extrait.
                    </Text>
                  </>
                )}
              </ScrollView>
            </View>
          )}
          <View style={s.transport}>
            <Pressable
              style={s.iconButton}
              accessibilityRole="button"
              accessibilityLabel={
                paused ? 'Lire le montage' : 'Mettre le montage en pause'
              }
              onPress={() => {
                if (montageTime >= total - 0.1) seekProject(0);
                setPaused(value => !value);
              }}
            >
              <Icon name={paused ? 'play' : 'pause'} size={23} />
            </Pressable>
            <Text style={s.time}>
              {timeLabel(montageTime)} / {timeLabel(total)}
            </Text>
            <Pressable
              style={s.historyButton}
              accessibilityRole="button"
              accessibilityLabel="Annuler la modification"
              disabled={!history.canUndo}
              onPress={history.undo}
            >
              <Text style={history.canUndo ? s.glyph : s.disabledGlyph}>↶</Text>
            </Pressable>
            <Pressable
              style={s.historyButton}
              accessibilityRole="button"
              accessibilityLabel="Refaire la modification"
              disabled={!history.canRedo}
              onPress={history.redo}
            >
              <Text style={history.canRedo ? s.glyph : s.disabledGlyph}>↷</Text>
            </Pressable>
            {tool === 'trim' ? (
              <Pressable
                style={s.previewButton}
                accessibilityRole="button"
                accessibilityLabel="Fermer les outils"
                onPress={closePanel}
              >
                <Text style={s.validateTextLabel}>Terminer</Text>
              </Pressable>
            ) : (
              <Pressable
                style={s.previewButton}
                accessibilityRole="button"
                accessibilityLabel={
                  expanded ? 'Retour au montage' : 'Aperçu du montage'
                }
                onPress={() => {
                  setTool(null);
                  setExpanded(value => !value);
                }}
              >
                <Text style={s.help}>
                  {expanded ? 'Retour au montage' : 'Aperçu ↗'}
                </Text>
              </Pressable>
            )}
          </View>
          {!expanded &&
            !keyboardInset &&
            timelineClips &&
            sequenceOptions && (
              <StudioTimeline
                clips={timelineClips}
                selected={sequenceOptions.selected}
                transition={sequenceOptions.transition}
                time={montageTime}
                trimming={tool === 'trim'}
                seek={seekProject}
                select={index => {
                  setPaused(true);
                  sequenceOptions.select(index, result());
                }}
                move={(index, delta) =>
                  sequenceOptions.move(index, delta, result())
                }
                remove={index => sequenceOptions.remove(index, result())}
                trim={trim}
                add={() => void sequenceOptions.add(result())}
                junction={index => {
                  setJunction(index);
                  setTransitionChoice(sequenceOptions.transition);
                  selectTool('clips');
                }}
              />
            )}
          {!tool && !expanded && (
            <ScrollView
              horizontal
              style={s.toolbar}
              contentContainerStyle={s.railContent}
              showsHorizontalScrollIndicator={false}
            >
              {(
                [
                  ['text', 'Aa', 'Texte'],
                  ['stickers', '☺', 'Stickers'],
                  ['draw', '✎', 'Dessiner'],
                  ['effects', '✦', 'Effets'],
                  ['trim', '✂', 'Découper'],
                  ['speed', '1×', 'Vitesse'],
                  ['cover', '▣', 'Couverture'],
                  ['framing', '▣', 'Recadrer'],
                  ['timed', 'Aa', 'Texte minuté'],
                  ...(sequenceOptions
                    ? ([['clips', '▤', 'Séquences']] as const)
                    : []),
                ] as const
              ).map(([value, _glyph, label]) => (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: tool === value }}
                  onPress={() => selectTool(value)}
                  style={s.tool}
                >
                  <View style={[s.toolGlyph, tool === value && s.toolSelected]}>
                    <StudioIcon name={value} />
                  </View>
                  <Text style={s.toolLabel}>{label}</Text>
                </Pressable>
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  edit.muted ? 'Réactiver le son' : 'Retirer le son'
                }
                onPress={() => setEdit(old => ({ ...old, muted: !old.muted }))}
                style={s.tool}
              >
                <View style={s.toolGlyph}>
                  <Icon name={edit.muted ? 'muted' : 'volume'} size={21} />
                </View>
                <Text style={s.toolLabel}>Son</Text>
              </Pressable>
            </ScrollView>
          )}

          <Toast message={notice} dismiss={dismiss} />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
function CropGesture({
  value,
  overflowX,
  overflowY,
  change,
}: {
  value: Framing;
  overflowX: number;
  overflowY: number;
  change: (frame: Framing) => void;
}) {
  const live = useRef({ value, overflowX, overflowY, change });
  live.current = { value, overflowX, overflowY, change };
  const start = useRef({ x: value.x, y: value.y });
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) =>
        Math.abs(gesture.dx) + Math.abs(gesture.dy) > 3,
      onPanResponderGrant: () => {
        start.current = { x: live.current.value.x, y: live.current.value.y };
      },
      onPanResponderMove: (_event, gesture) => {
        const current = live.current;
        current.change({
          ...current.value,
          x: current.overflowX
            ? clamp(start.current.x - gesture.dx / current.overflowX)
            : current.value.x,
          y: current.overflowY
            ? clamp(start.current.y - gesture.dy / current.overflowY)
            : current.value.y,
        });
      },
    }),
  ).current;
  return (
    <View
      {...pan.panHandlers}
      style={StyleSheet.absoluteFill}
      accessibilityLabel="Déplacer le cadrage"
    />
  );
}
function Choice({
  title,
  press,
  selected = false,
}: {
  title: string;
  press: () => void;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected }}
      onPress={press}
      style={[s.choice, selected && s.choiceSelected]}
    >
      <Text style={s.choiceLabel}>{title}</Text>
    </Pressable>
  );
}
function ColorChoices({
  value,
  change,
}: {
  value: string;
  change: (color: string) => void;
}) {
  return (
    <View style={s.row}>
      {colors.map(color => (
        <Pressable
          key={color}
          accessibilityRole="button"
          accessibilityLabel={'Couleur ' + color}
          accessibilityState={{ selected: value === color }}
          style={s.colorTarget}
          onPress={() => change(color)}
        >
          <View
            style={[
              s.color,
              {
                backgroundColor: color,
              },
              value === color ? s.colorActive : s.colorInactive,
            ]}
          />
        </Pressable>
      ))}
    </View>
  );
}
function MoveText({
  selected,
  layer,
  width,
  height,
  change,
  edit,
}: {
  layer: TextLayer;
  width: number;
  height: number;
  change: (x: number, y: number) => void;
  edit: () => void;
  selected: boolean;
}) {
  const live = useRef({ layer, width, height, change });
  live.current = { layer, width, height, change };
  const start = useRef({ x: 0, y: 0 }),
    size = useRef({ width: 0, height: 0 });
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) =>
        Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4,
      onPanResponderGrant: () => {
        start.current = { x: live.current.layer.x, y: live.current.layer.y };
      },
      onPanResponderMove: (_e, g) => {
        const v = live.current;
        v.change(
          clamp(
            start.current.x + g.dx / v.width,
            0,
            Math.max(0, 1 - size.current.width / v.width),
          ),
          clamp(
            start.current.y + g.dy / v.height,
            0,
            Math.max(0, 1 - size.current.height / v.height),
          ),
        );
      },
    }),
  ).current;
  return (
    <View
      {...pan.panHandlers}
      style={[
        s.absolute,
        {
          borderWidth: selected ? 1 : 0,
          borderColor: '#ffc64b',
          left: layer.x * width,
          top: layer.y * height,
          maxWidth: width * 0.9,
        },
      ]}
      onLayout={e => {
        size.current = e.nativeEvent.layout;
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'Modifier le texte ' + layer.text}
        onPress={edit}
      >
        <Text
          style={[
            textLayerStyle({ ...layer, x: 0, y: 0 }, width, height),
            s.textHitArea,
          ]}
        >
          {layer.text}
        </Text>
      </Pressable>
    </View>
  );
}
const s = StyleSheet.create({
  absolute: { position: 'absolute' },
  cropWindow: { overflow: 'hidden' },
  timedPreview: {
    position: 'absolute',
    bottom: '12%',
    left: '8%',
    right: '8%',
  },
  timedText: {
    color: '#fff',
    fontWeight: '700',
    textAlign: 'center',
    textShadowColor: '#101010',
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 1 },
  },
  colorActive: { borderWidth: 3, borderColor: '#ffc64b' },
  colorInactive: { borderWidth: 1, borderColor: '#777' },
  textHitArea: {
    opacity: 0,
    position: 'relative',
    left: 0,
    top: 0,
    color: 'transparent',
    backgroundColor: 'transparent',
    textShadowColor: 'transparent',
  },
  validateText: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  validateTextLabel: { color: '#ffc64b', fontSize: 14, fontWeight: '700' },
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: '#08090b' },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  filterStrip: { gap: 8 },
  filterCard: {
    width: 72,
    height: 82,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#34363d',
    borderWidth: 2,
    borderColor: '#494b52',
  },
  filterSelected: { borderColor: '#ffc64b' },
  filterImage: { ...StyleSheet.absoluteFill },
  filterName: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 6,
    backgroundColor: '#08090bcc',
    color: '#fff',
    fontSize: 11,
    textAlign: 'center',
  },
  historyButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledGlyph: { fontSize: 22, color: '#4a4b51' },
  projectTitle: { flex: 1, gap: 2 },
  toolbar: { flexGrow: 0, maxHeight: 82, backgroundColor: '#08090b' },
  transport: {
    height: 44,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
  },
  previewButton: {
    minHeight: 44,
    justifyContent: 'center',
    marginLeft: 'auto',
    paddingHorizontal: 12,
  },
  guideHorizontal: {
    position: 'absolute',
    top: '33.333%',
    bottom: '33.333%',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#ffffff55',
  },
  guideVertical: {
    position: 'absolute',
    left: '33.333%',
    right: '33.333%',
    top: 0,
    bottom: 0,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#ffffff55',
  },
  headerTitle: { color: '#eee9df', fontSize: 15, fontWeight: '600' },
  time: { color: '#aaa6a0', fontSize: 12, minWidth: 44, textAlign: 'right' },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  close: { color: '#fff', fontSize: 30, fontWeight: '300' },
  stage: { flex: 1, backgroundColor: '#050607', overflow: 'hidden' },
  rail: { position: 'absolute', right: 8, top: 8, bottom: 8, width: 64 },
  railContent: {
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  tool: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 60,
    width: 70,
  },
  toolGlyph: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#17191b99',
  },
  toolSelected: { backgroundColor: '#6a4b22dd' },
  glyph: { color: '#fff', fontSize: 20, fontWeight: '600' },
  toolLabel: {
    color: '#fff',
    fontSize: 11,
    textShadowColor: '#000',
    textShadowRadius: 4,
  },
  paused: { position: 'absolute', top: '44%', left: '44%' },
  sheet: {
    maxHeight: '33%',
    flexShrink: 1,
    backgroundColor: '#1b1d20f8',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: '#414145',
  },
  sheetTyping: { maxHeight: '46%' },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  sheetTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  sheetActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  apply: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: '#ffc64b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyLabel: { color: '#15171a', fontSize: 14, fontWeight: '700' },
  sheetContent: { padding: 16, gap: 12, paddingBottom: 24 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  textInput: {
    minHeight: 84,
    maxHeight: 160,
    padding: 14,
    fontSize: 22,
    color: '#fff',
    borderWidth: 1,
    borderColor: '#55565b',
    borderRadius: 14,
    textAlignVertical: 'top',
  },
  choice: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#505055',
    borderRadius: 14,
  },
  choiceSelected: { borderColor: '#ffc64b', backgroundColor: '#393021' },
  choiceLabel: { color: '#fff', fontSize: 13 },
  colorTarget: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  color: { width: 28, height: 28, borderRadius: 14 },
  sticker: {
    width: 62,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#2b2d31',
  },
  emoji: { fontSize: 34 },
  footer: {
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  help: { color: '#aaa7a2', fontSize: 12, lineHeight: 18, flexShrink: 1 },
  next: {
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: '#ffc64b',
  },
  nextDisabled: { backgroundColor: '#3a3527', opacity: 0.7 },
  nextLabelDisabled: { color: '#8f8672' },
  nextLabel: { color: '#15110d', fontSize: 14, fontWeight: '700' },
});
