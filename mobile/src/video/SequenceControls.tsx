import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Action, Button } from '../components/ui';
import type { Composition } from './ClipComposer';
import type { Transition } from './editing';
import type { StudioClip } from './studio-project';

export type SequenceOptions = {
  count: number;
  selected: number;
  ready: boolean[];
  transition: Transition;
  offset: number;
  clips: StudioClip[];
  seekTo?: number;
  change: (current: Composition) => void;
  setTransition: (value: Transition) => void;
  add: (current: Composition) => Promise<boolean>;
  select: (index: number, current: Composition, source?: number) => void;
  move: (index: number, delta: number, current: Composition) => void;
  remove: (index: number, current: Composition) => void;
};

export function SequenceControls({
  options,
  current,
}: {
  options: SequenceOptions;
  current: Composition;
}) {
  return (
    <View style={s.stack}>
      {options.count < 10 && (
        <Action
          title="Ajouter des clips"
          secondary
          work={async () => {
            await options.add(current);
            return false;
          }}
        />
      )}
      {options.ready.map((ready, index) => (
        <View key={index} style={s.row}>
          <Button
            title={`Clip ${index + 1}${
              index === options.selected
                ? ' · actif'
                : ready
                ? ''
                : ' · à ouvrir'
            }`}
            secondary
            onPress={() => options.select(index, current)}
          />
          <Button
            title={`Avancer le clip ${index + 1}`}
            disabled={index === 0}
            secondary
            onPress={() => options.move(index, -1, current)}
          />
          <Button
            title={`Reculer le clip ${index + 1}`}
            disabled={index === options.count - 1}
            secondary
            onPress={() => options.move(index, 1, current)}
          />
          <Button
            title={`Supprimer le clip ${index + 1}`}
            disabled={options.count === 1}
            secondary
            onPress={() => options.remove(index, current)}
          />
        </View>
      ))}
      {options.count > 1 && (
        <>
          <Text style={s.help}>Transition entre les clips</Text>
          {(
            [
              ['cut', 'Coupe franche'],
              ['fade', 'Fondu au noir'],
              ['dissolve', 'Fondu enchaîné'],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              title={label}
              secondary
              selected={options.transition === value}
              onPress={() => options.setTransition(value)}
            />
          ))}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  help: { color: '#e6e2da' },
});
