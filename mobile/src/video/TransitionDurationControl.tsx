import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StudioSlider } from './StudioSlider';
import { transitionLength, type Transition } from './editing';

export function TransitionDurationControl({ transition, duration, limit, change }: {
  transition: Transition; duration?: number; limit: number; change: (seconds: number) => void;
}) {
  const disabled = transition === 'cut' || limit < .1;
  const seconds = transitionLength(transition, duration);
  const maximum = Math.max(.1, Math.floor((limit + .000001) * 20) / 20);
  return <View testID="transition-duration-controls" style={s.root}>
    <StudioSlider label="Durée de transition" min={disabled ? 0 : .1} max={disabled ? 3 : maximum}
      value={seconds} disabled={disabled} change={value => change(Math.round(value * 20) / 20)}
      format={value => value.toFixed(2).replace('.', ',') + ' s'} />
    <View style={s.presets}>{[.5, 1, 2, 3].map(value => <Pressable key={value}
      accessibilityRole="button" accessibilityLabel={'Durée de transition ' + value + ' seconde' + (value > 1 ? 's' : '')}
      accessibilityState={{ selected: !disabled && Math.abs(seconds - value) < .001, disabled: disabled || value > maximum }}
      disabled={disabled || value > maximum} onPress={() => change(value)}
      style={[s.preset, !disabled && Math.abs(seconds - value) < .001 && s.selected, (disabled || value > maximum) && s.disabled]}>
      <Text style={s.label}>{String(value).replace('.', ',')} s</Text>
    </Pressable>)}</View>
    <Text style={s.help}>{transition === 'cut' ? 'Choisissez une transition ci-dessous pour régler sa durée.' : limit < .1 ? 'Rallongez les clips pour ajouter une transition.' : transition === 'fade' ? 'Moitié pour fermer, moitié pour rouvrir.' : 'La durée s’applique à toutes les jonctions.'}</Text>
  </View>;
}
const s = StyleSheet.create({
  root: { paddingHorizontal: 12, paddingBottom: 8, borderBottomWidth: 1, borderColor: '#414145' },
  presets: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  preset: { flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: '#55565b', justifyContent: 'center', alignItems: 'center' },
  selected: { borderColor: '#ffc64b', backgroundColor: '#ffc64b22' },
  disabled: { opacity: .35 }, label: { color: '#eee9df', fontSize: 12 },
  help: { color: '#aaa', fontSize: 11, paddingHorizontal: 16, marginTop: 5 },
});
