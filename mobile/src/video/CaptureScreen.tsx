import React, { useEffect, useRef, useState } from 'react';
import {
  AppState,
  Linking,
  Modal,
  NativeModules,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useMicrophonePermission,
  useVideoOutput,
  type Recorder,
} from 'react-native-vision-camera';
import { CaptureChrome, CaptureFooter } from './CaptureChrome';
import { ArtworkView } from './ArtworkView';
import { emptyArtwork, type Artwork } from './artwork';
import { Toast } from '../components/Toast';
import { useTransientMessage } from '../components/useTransientMessage';
import { timeLabel } from './editing';
export function CaptureScreen({
  close,
  gallery,
  captured,
  discard,
}: {
  close: () => void;
  gallery: () => Promise<unknown>;
  captured: (
    path: string,
    effect: Artwork['effect'],
    others?: string[],
  ) => Promise<void>;
  discard?: (path: string) => void;
}) {
  const permission = useCameraPermission(),
    microphone = useMicrophonePermission();
  const [side, setSide] = useState<'front' | 'back'>('back'),
    [effect, setEffect] = useState<Artwork['effect']>('none'),
    [duration, setDuration] = useState(180),
    [sound, setSound] = useState(true),
    [active, setActive] = useState(AppState.currentState === 'active'),
    [recording, setRecording] = useState(false),
    [pending, setPending] = useState(false),
    [handoff, setHandoff] = useState(false),
    [ready, setReady] = useState(false),
    [seconds, setSeconds] = useState(0),
    [area, setArea] = useState({ width: 1, height: 1 });
  const [timer, setTimer] = useState(0),
    [countdown, setCountdown] = useState(0);
  const [torch, setTorch] = useState(false);
  const [multi, setMulti] = useState(false),
    [takeCount, setTakeCount] = useState(0);
  const takes = useRef<string[]>([]),
    captureEpoch = useRef(0);
  const [takeDurations, setTakeDurations] = useState<number[]>([]);
  const device = useCameraDevice(side),
    output = useVideoOutput({
      enableAudio: microphone.hasPermission && sound,
      fileType: 'mp4',
    }),
    recorder = useRef<Recorder | null>(null),
    alive = useRef(true),
    requested = useRef(false),
    finishing = useRef(false);
  const [notice, show, dismiss] = useTransientMessage(6000);
  useEffect(() => {
    if (!requested.current) {
      requested.current = true;
      (async () => {
        try {
          let allowed = permission.hasPermission;
          if (!allowed && permission.canRequestPermission)
            allowed = await permission.requestPermission();
          if (
            alive.current &&
            allowed &&
            !microphone.hasPermission &&
            microphone.canRequestPermission
          )
            await microphone.requestPermission();
        } catch {
          show('Autorisez la caméra dans les réglages du téléphone.');
        }
      })();
    }
  }, [permission, microphone, show]);
  useEffect(() => {
    alive.current = true;
    const event = AppState.addEventListener('change', state => {
      setActive(state === 'active');
      if (state !== 'active') captureEpoch.current++;
      if (state !== 'active' && recorder.current) {
        finishing.current = true;
        recorder.current.cancelRecording().catch(() => {});
        recorder.current = null;
        setRecording(false);
        setPending(false);
        show('Enregistrement interrompu. Vous pouvez recommencer.');
      }
    });
    return () => {
      alive.current = false;
      event.remove();
      recorder.current?.cancelRecording().catch(() => {});
      takes.current.forEach(path => discard?.(path));
    };
  }, [discard, show]);
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds(v => v + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  async function toggle() {
    if (pending) return;
    setPending(true);
    try {
      if (recording) {
        await recorder.current?.stopRecording();
        return;
      }
      if (!ready) throw new Error('La caméra se prépare.');
      const epoch = captureEpoch.current;
      for (let remaining = timer; remaining > 0; remaining--) {
        setCountdown(remaining);
        await new Promise<void>(resolve => setTimeout(resolve, 1000));
        if (!alive.current) return;
        if (epoch !== captureEpoch.current)
          throw new Error('Compte à rebours interrompu.');
      }
      setCountdown(0);
      finishing.current = false;
      setSeconds(0);
      const current = await output.createRecorder({
        maxDuration: duration,
        maxFileSize: 500 * 1024 * 1024,
      });
      if (!alive.current || epoch !== captureEpoch.current) {
        await current.cancelRecording();
        if (alive.current) setPending(false);
        return;
      }
      recorder.current = current;
      await current.startRecording(
        path => {
          if (!alive.current || finishing.current) {
            discard?.(path);
            return;
          }
          recorder.current = null;
          setRecording(false);
          if (multi) {
            if (takes.current.length < 10) {
              takes.current.push(path);
              const takeIndex = takes.current.length - 1;
              setTakeDurations(values => [...values, 0]);
              NativeModules.StudioMedia?.duration(path)
                .then((value: number) => {
                  if (alive.current && takes.current[takeIndex] === path)
                    setTakeDurations(values =>
                      values.map((old, index) =>
                        index === takeIndex ? value : old,
                      ),
                    );
                })
                .catch(() => {});
            } else discard?.(path);
            setTakeCount(takes.current.length);
            setPending(false);
            return;
          }
          setHandoff(true);
          captured(path, effect)
            .then(() => discard?.(path))
            .catch(() => {
              discard?.(path);
              if (alive.current) {
                show('Impossible de préparer la prise. Réessayez.');
                setPending(false);
                setHandoff(false);
              }
            });
        },
        () => {
          if (alive.current) {
            recorder.current = null;
            setRecording(false);
            setPending(false);
            show('La prise de vue a été interrompue. Réessayez.');
          }
        },
      );
      if (alive.current) {
        setRecording(true);
        setPending(false);
      }
    } catch (error) {
      if (alive.current) {
        setCountdown(0);
        setPending(false);
        show(error instanceof Error ? error.message : 'Caméra indisponible.');
      }
    }
  }
  async function editTakes() {
    const paths = takes.current;
    if (pending || recording || !paths.length) return;
    takes.current = [];
    setPending(true);
    setHandoff(true);
    try {
      await captured(paths[0], effect, paths.slice(1));
      paths.forEach(path => discard?.(path));
    } catch (error) {
      if (alive.current) {
        takes.current = paths;
        setHandoff(false);
        setPending(false);
        show(
          error instanceof Error
            ? error.message
            : 'Impossible d’ouvrir les prises.',
        );
      } else paths.forEach(path => discard?.(path));
    }
  }
  async function openGallery() {
    if (recording || pending) return;
    setPending(true);
    setHandoff(true);
    let moved = false;
    try {
      moved = (await gallery()) === true;
    } catch (error) {
      show(
        error instanceof Error
          ? error.message
          : 'Impossible d’ouvrir la galerie.',
      );
    } finally {
      if (alive.current && !moved) {
        setPending(false);
        setHandoff(false);
      }
    }
  }
  async function toggleSound() {
    if (microphone.hasPermission) {
      setSound(value => !value);
      return;
    }
    try {
      if (microphone.canRequestPermission) {
        if (await microphone.requestPermission()) setSound(true);
      } else await Linking.openSettings();
    } catch {
      show('Le micro ne peut pas être activé pour le moment.');
    }
  }
  return (
    <Modal
      statusBarTranslucent
      navigationBarTranslucent
      presentationStyle="fullScreen"
      animationType="slide"
      onRequestClose={() => {
        if (!recording && !pending) close();
      }}
    >
      <SafeAreaView style={s.root} edges={['top', 'bottom']}>
        <View
          style={s.preview}
          onLayout={event => setArea(event.nativeEvent.layout)}
        >
          {permission.hasPermission && device ? (
            <Camera
              style={StyleSheet.absoluteFill}
              device={device}
              torchMode={device.hasTorch && torch && active ? 'on' : 'off'}
              outputs={[output]}
              isActive={active && !handoff}
              resizeMode="cover"
              implementationMode="compatible"
              enableNativeZoomGesture
              onStarted={() => setReady(true)}
              onStopped={() => setReady(false)}
              onError={() => {
                setReady(false);
                show(
                  'Caméra indisponible. Vous pouvez importer depuis la galerie.',
                );
              }}
            />
          ) : (
            <View style={s.permission}>
              <Text style={s.title}>
                {permission.hasPermission
                  ? 'Aucune caméra disponible'
                  : 'Autoriser la caméra'}
              </Text>
              <Text style={s.copy}>
                Filmez votre prochain moment, ou choisissez une vidéo dans la
                galerie.
              </Text>
              {!permission.hasPermission && (
                <Pressable
                  style={s.settings}
                  onPress={() =>
                    Linking.openSettings().catch(() =>
                      show('Les réglages ne peuvent pas être ouverts.'),
                    )
                  }
                >
                  <Text style={s.white}>Ouvrir les réglages</Text>
                </Pressable>
              )}
            </View>
          )}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <ArtworkView
              art={{ ...emptyArtwork(), effect }}
              width={area.width}
              height={area.height}
            />
          </View>
          <CaptureChrome
            blocked={pending || handoff}
            recording={recording}
            ready={ready && (recording || takeCount < 10)}
            seconds={seconds}
            duration={duration}
            effect={effect}
            sound={microphone.hasPermission && sound}
            changeDuration={setDuration}
            changeEffect={setEffect}
            toggleSound={() => {
              toggleSound();
            }}
            flip={() => {
              setReady(false);
              setSide(value => (value === 'back' ? 'front' : 'back'));
            }}
            close={close}
            torch={torch}
            toggleTorch={
              device?.hasTorch ? () => setTorch(value => !value) : undefined
            }
            capture={() => {
              toggle();
            }}
          />
          {countdown > 0 && (
            <View pointerEvents="none" style={s.countdown}>
              <Text accessibilityLiveRegion="polite" style={s.countdownText}>
                {countdown}
              </Text>
            </View>
          )}
          <View style={s.captureOptions} pointerEvents="box-none">
            {takeCount > 0 && (
              <View style={s.takeSummary}>
                <Text style={s.white}>
                  {takeCount}/10 prises ·{' '}
                  {timeLabel(
                    takeDurations.reduce((sum, value) => sum + value, 0),
                  )}
                </Text>
                <Text style={s.takeHint}>
                  Limite de chaque prise : {duration} s
                </Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Minuteur : ${
                timer ? timer + ' secondes' : 'désactivé'
              }`}
              disabled={recording || pending}
              style={[s.option, !!timer && s.optionActive]}
              onPress={() =>
                setTimer(value => (value === 0 ? 3 : value === 3 ? 10 : 0))
              }
            >
              <Text style={[s.white, !!timer && s.selected]}>
                {timer ? 'Minuteur · ' + timer + ' s' : 'Minuteur'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Prises multiples"
              accessibilityState={{ selected: multi }}
              disabled={recording || pending || takeCount > 0}
              style={[s.option, multi && s.optionActive]}
              onPress={() => setMulti(value => !value)}
            >
              <Text style={[s.white, multi && s.selected]}>
                Prises multiples
              </Text>
            </Pressable>
            {takeCount > 0 && (
              <>
                <Pressable
                  accessibilityRole="button"
                  disabled={recording || pending}
                  style={s.option}
                  onPress={() => {
                    const path = takes.current.pop();
                    if (path) discard?.(path);
                    setTakeDurations(values => values.slice(0, -1));
                    setTakeCount(takes.current.length);
                  }}
                >
                  <Text style={s.white}>Annuler la prise</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Monter ${takeCount} prises`}
                  disabled={recording || pending}
                  style={s.option}
                  onPress={() => void editTakes()}
                >
                  <Text style={s.selected}>Monter ({takeCount})</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
        <CaptureFooter
          disabled={recording || pending || handoff || takeCount > 0}
          gallery={() => {
            openGallery();
          }}
        />
        <Toast message={notice} dismiss={dismiss} />
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  takeSummary: { width: '100%', alignItems: 'center', gap: 4 },
  takeHint: { color: '#ccc', fontSize: 11 },
  countdown: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownText: {
    color: '#fff',
    fontSize: 88,
    fontWeight: '800',
    textShadowColor: '#000',
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 2 },
  },
  captureOptions: {
    position: 'absolute',
    bottom: 242,
    left: 12,
    right: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  option: {
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: '#121316cc',
    borderRadius: 22,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#ffffff33',
  },
  optionActive: { borderColor: '#ffc64b', backgroundColor: '#2b2114' },
  selected: { color: '#ffc64b', fontWeight: '700' },
  root: { flex: 1, backgroundColor: '#000' },
  preview: {
    flex: 1,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#151719',
  },
  permission: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    paddingBottom: 180,
    gap: 20,
  },
  title: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  copy: { color: '#bbb', textAlign: 'center', lineHeight: 22 },
  settings: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: '#303236',
  },
  white: { color: '#fff', fontSize: 14 },
});
