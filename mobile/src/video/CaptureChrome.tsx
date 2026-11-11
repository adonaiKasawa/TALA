import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Artwork } from './artwork';
type Glyph =
  | 'close'
  | 'flip'
  | 'sound'
  | 'muted'
  | 'effects'
  | 'gallery'
  | 'torch';
function Glyph({ name, size = 26 }: { name: Glyph; size?: number }) {
  const paths: Record<Glyph, string> = {
    close: 'M5 5l14 14M19 5 5 19',
    flip: 'M20 7h-6m6 0V1M4 17h6m-6 0v6M3 10a9 9 0 0 1 15-6l2 3M21 14a9 9 0 0 1-15 6l-2-3',
    sound:
      'M9 18V5l11-2v13M9 5v5l11-2M9 18c0 4-6 4-6 1s6-4 6-1Zm11-2c0 4-6 4-6 1s6-4 6-1Z',
    muted: 'm4 4 16 16M9 13V5l11-2v10M9 18c0 4-6 4-6 1s6-4 6-1Z',
    effects:
      'm12 2 2.6 6.6L21 11l-6.4 2.5L12 20l-2.5-6.5L3 11l6.5-2.4L12 2Zm8 14 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z',
    gallery: 'M4 3h16v18H4V3Zm0 12 5-5 5 6 3-3 3 4M16 7h.01',
    torch: 'm13 2-9 12h7l-1 8 10-13h-8l1-7Z',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        d={paths[name]}
        fill="none"
        stroke="#fff"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
const effects: readonly {
  id: Artwork['effect'];
  label: string;
  glyph: string;
}[] = [
  { id: 'none', label: 'Normal', glyph: '○' },
  { id: 'warm', label: 'Soleil', glyph: '☀' },
  { id: 'cool', label: 'Azur', glyph: '❄' },
  { id: 'vignette', label: 'Cinéma', glyph: '◐' },
];
export function CaptureChrome({
  blocked,
  recording,
  ready,
  seconds,
  duration,
  effect,
  sound,
  changeDuration,
  changeEffect,
  toggleSound,
  flip,
  close,
  capture,
  torch,
  toggleTorch,
}: {
  blocked: boolean;
  recording: boolean;
  ready: boolean;
  seconds: number;
  duration: number;
  effect: Artwork['effect'];
  sound: boolean;
  changeDuration: (value: number) => void;
  changeEffect: (value: Artwork['effect']) => void;
  toggleSound: () => void;
  flip: () => void;
  close: () => void;
  capture: () => void;
  torch?: boolean;
  toggleTorch?: () => void;
}) {
  const [effectsOpen, setEffectsOpen] = React.useState(true);
  const { width } = useWindowDimensions();
  return (
    <View style={s.chrome} pointerEvents="box-none">
      <View style={s.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fermer la caméra"
          disabled={blocked || recording}
          onPress={close}
          style={s.icon}
        >
          <Glyph name="close" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            sound ? 'Couper le son original' : 'Activer le son original'
          }
          disabled={blocked || recording}
          onPress={toggleSound}
          style={s.sound}
        >
          <Glyph name={sound ? 'sound' : 'muted'} size={18} />
          <Text style={s.soundLabel}>
            {recording
              ? '● ' + seconds + ' s'
              : sound
              ? 'Son original'
              : 'Sans son'}
          </Text>
        </Pressable>
        <View style={s.topSpacer} />
      </View>
      <View style={s.rail}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Changer de caméra"
          disabled={blocked || recording}
          onPress={flip}
          style={s.icon}
        >
          <Glyph name="flip" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Afficher les effets"
          accessibilityState={{ expanded: effectsOpen }}
          disabled={blocked || recording}
          onPress={() => setEffectsOpen(v => !v)}
          style={s.icon}
        >
          <Glyph name="effects" />
        </Pressable>
        {toggleTorch && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              torch ? 'Éteindre la torche' : 'Allumer la torche'
            }
            accessibilityState={{ selected: torch }}
            disabled={blocked}
            onPress={toggleTorch}
            style={s.icon}
          >
            <Glyph name="torch" />
          </Pressable>
        )}
      </View>
      <View style={s.captureArea}>
        <View style={s.durationRow}>
          {[180, 60, 15].map(value => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Durée ' + value + ' secondes'}
              accessibilityState={{ selected: duration === value }}
              disabled={blocked || recording}
              key={value}
              onPress={() => changeDuration(value)}
              style={[s.duration, duration === value && s.durationSelected]}
            >
              <Text
                style={[
                  s.durationLabel,
                  duration === value && s.durationActive,
                ]}
              >
                {value === 180 ? '3 min' : value + ' s'}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={s.dock}>
          {effectsOpen && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.effects}
              style={s.effectScroll}
            >
              {effects.map((item, index) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={'Effet ' + item.label}
                  accessibilityState={{ selected: effect === item.id }}
                  disabled={blocked || recording}
                  onPress={() => changeEffect(item.id)}
                  style={[
                    s.effect,
                    index === 0 && {
                      marginRight: Math.max(90, width / 2 - 32),
                    },
                    effect === item.id && s.effectSelected,
                  ]}
                >
                  <View
                    style={[
                      s.effectArt,
                      s[item.id],
                      effect === item.id && s.effectBorder,
                    ]}
                  >
                    <Text
                      style={[s.effectGlyph, item.id === 'warm' && s.warmGlyph]}
                    >
                      {item.glyph}
                    </Text>
                  </View>
                  <Text style={s.effectLabel}>{item.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          <View pointerEvents="box-none" style={s.shutterPosition}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                recording
                  ? 'Terminer l’enregistrement'
                  : 'Enregistrer une vidéo'
              }
              disabled={blocked || !ready}
              onPress={capture}
              style={[s.shutter, (blocked || !ready) && s.disabled]}
            >
              <View style={recording ? s.stop : s.record} />
            </Pressable>
          </View>
        </View>
        <Text style={s.hint}>
          {recording ? 'Touchez pour terminer' : 'Un moment à partager.'}
        </Text>
      </View>
    </View>
  );
}
export function CaptureFooter({
  disabled,
  gallery,
}: {
  disabled: boolean;
  gallery: () => void;
}) {
  return (
    <View style={s.footer}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ouvrir la galerie"
        disabled={disabled}
        onPress={gallery}
        style={s.gallery}
      >
        <View style={s.galleryFrame}>
          <Glyph name="gallery" size={25} />
        </View>
      </Pressable>
      <View style={s.footerTabs}>
        <Text style={s.cameraTab}>CAMÉRA</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Créer depuis la galerie"
          disabled={disabled}
          onPress={gallery}
          style={s.createTab}
        >
          <Text style={s.createLabel}>CRÉER</Text>
        </Pressable>
      </View>
      <View style={s.footerSpacer} />
    </View>
  );
}
const s = StyleSheet.create({
  chrome: { ...StyleSheet.absoluteFill, justifyContent: 'space-between' },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  icon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sound: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 28,
    backgroundColor: '#0006',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  soundLabel: { color: '#fff', fontSize: 14, fontWeight: '700' },
  topSpacer: { width: 48 },
  rail: { position: 'absolute', right: 8, top: 12, gap: 14 },
  captureArea: {
    paddingTop: 20,
    paddingBottom: 18,
    gap: 10,
    backgroundColor: '#0002',
  },
  durationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  duration: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 22,
    minHeight: 44,
    justifyContent: 'center',
  },
  durationSelected: { backgroundColor: '#fff' },
  durationLabel: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    textShadowColor: '#0009',
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 1 },
  },
  durationActive: {
    color: '#151719',
    textShadowColor: 'transparent',
    fontWeight: '800',
  },
  dock: { height: 104, justifyContent: 'center' },
  effectScroll: { flexGrow: 0 },
  effects: { alignItems: 'center', paddingHorizontal: 14, gap: 16 },
  effect: { width: 62, alignItems: 'center', gap: 4, opacity: 0.8 },
  leftEffect: { marginRight: 112 },
  effectSelected: { opacity: 1 },
  effectBorder: { borderColor: '#ffc64b' },
  effectArt: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff66',
  },
  none: { backgroundColor: '#22252a' },
  warm: { backgroundColor: '#be703b' },
  cool: { backgroundColor: '#596ba6' },
  vignette: { backgroundColor: '#151519' },
  effectGlyph: { color: '#fff', fontSize: 30 },
  warmGlyph: { color: '#ffe1a3' },
  effectLabel: {
    color: '#fff',
    fontSize: 10,
    textShadowColor: '#000',
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 1 },
  },
  shutterPosition: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutter: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff22',
  },
  record: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#fbfaf5',
  },
  stop: { width: 32, height: 32, borderRadius: 7, backgroundColor: '#de4b2c' },
  disabled: { opacity: 0.45 },
  hint: {
    color: '#fff',
    fontSize: 11,
    textAlign: 'center',
    textShadowColor: '#000',
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 1 },
  },
  footer: {
    height: 76,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    backgroundColor: '#000',
  },
  gallery: {
    width: 54,
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
  },
  galleryFrame: {
    width: 42,
    height: 46,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: '#242629',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-4deg' }],
  },
  footerTabs: { flexDirection: 'row', alignItems: 'center', gap: 26 },
  cameraTab: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 0.6,
  },
  createTab: { minHeight: 48, justifyContent: 'center' },
  createLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#aaa',
    letterSpacing: 0.6,
  },
  footerSpacer: { width: 24 },
});
