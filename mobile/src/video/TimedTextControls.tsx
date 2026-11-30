import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Field, styles } from '../components/ui';
import type { TimedText } from './editing';
import { StudioSlider } from './StudioSlider';
import { textAnimations, textStyles, type TextAnimation, type TextStyleId } from './text-motion';
import { OptionRail } from './OptionRail';

export function TimedTextControls({
  layers,
  change,
  seconds,
  total,
}: {
  layers: TimedText[];
  change: (value: TimedText[]) => void;
  seconds: number;
  total: number;
}) {
  const [text, setText] = useState('');
  const [animation, setAnimation] = useState<TextAnimation>('none'), [style, setStyle] = useState<TextStyleId>('classic');
  const [from, setStart] = useState(
    Math.max(0, Math.min(seconds, total - 0.1)),
  );
  const [to, setEnd] = useState(Math.min(total, seconds + 1));
  const valid = !!text.trim() && from >= 0 && to - from >= 0.1 && to <= total;
  return (
    <View>
      {layers.map((layer, index) => (
        <View key={index}>
          <Text style={styles.text}>
            {layer.start}–{layer.end} s · {layer.text}
          </Text>
          <Button
            title={`Retirer le texte ${index + 1}`}
            secondary
            onPress={() => change(layers.filter((_, i) => i !== index))}
          />
          <OptionRail label={`Animation du texte ${index + 1}`}>{textAnimations.map(item => <Button key={item.id} title={item.label} secondary selected={(layer.animation || 'none') === item.id} onPress={() => change(layers.map((value, i) => i === index ? { ...value, animation: item.id } : value))} />)}</OptionRail>
          <OptionRail label={`Style du texte ${index + 1}`}>{textStyles.map(item => <Button key={item.id} title={item.label} secondary selected={(layer.style || 'classic') === item.id} onPress={() => change(layers.map((value, i) => i === index ? { ...value, style: item.id } : value))} />)}</OptionRail>
        </View>
      ))}
      {layers.length < 8 && (
        <>
          <Field
            label="Texte minuté"
            value={text}
            onChangeText={setText}
            maxLength={200}
          />
          <StudioSlider
            label="Début du texte dans le montage"
            min={0}
            max={Math.max(0.1, total)}
            value={from}
            change={value => setStart(Math.min(to - 0.1, value))}
            format={value => value.toFixed(2) + ' s'}
          />
          <OptionRail label="Animation du nouveau texte">{textAnimations.map(item => <Button key={item.id} title={item.label} secondary selected={animation === item.id} onPress={() => setAnimation(item.id)} />)}</OptionRail>
          <OptionRail label="Style du nouveau texte">{textStyles.map(item => <Button key={item.id} title={item.label} secondary selected={style === item.id} onPress={() => setStyle(item.id)} />)}</OptionRail>
          <StudioSlider
            label="Fin du texte dans le montage"
            min={0}
            max={Math.max(0.1, total)}
            value={to}
            change={value => setEnd(Math.max(from + 0.1, value))}
            format={value => value.toFixed(2) + ' s'}
          />
          <Button
            title="Ajouter le texte minuté"
            disabled={!valid}
            onPress={() => {
              change([...layers, { text: text.trim(), start: from, end: to, animation, style }]);
              setText('');
            }}
          />
        </>
      )}
    </View>
  );
}
