import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Action, Button } from '../components/ui';
import type { Composition } from './ClipComposer';
import { transitionCatalog, type Transition } from './editing';
import type { StudioClip } from './studio-project';

export type SequenceOptions = {
  revision?: number;
  history?: {
    canUndo: (current: Composition) => boolean;
    canRedo: (current: Composition) => boolean;
    undo: (current: Composition) => void;
    redo: (current: Composition) => void;
  };
  count: number;
  selected: number;
  ready: boolean[];
  transition: Transition;
  transitionDuration?: number;
  offset: number;
  clips: StudioClip[];
  seekTo?: number;
  change: (current: Composition, discrete?: boolean) => void;
  setTransition: (value: Transition, current: Composition, duration?: number) => void;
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
          {transitionCatalog.map(({ id, label, detail }) => (
            <Button
              key={id}
              title={label + ' · ' + detail}
              secondary
              selected={options.transition === id}
              onPress={() => options.setTransition(id, current)}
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
