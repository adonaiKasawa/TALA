import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui';
import {
  palette as p,
  radius,
  social,
  spacing,
  typography,
} from '../components/theme';
import { RoundAction, SurfaceHeader } from './Surface';
export type ExplorerFilters = {
  country: string;
  language: string;
  category: string;
  kind: '' | 'short' | 'long';
  sort: 'recent' | 'popular' | 'relevance';
};
export const emptyExplorerFilters: ExplorerFilters = {
  country: '',
  language: '',
  category: '',
  kind: '',
  sort: 'relevance',
};
export function ExplorerFiltersSheet({
  value,
  apply,
  close,
}: {
  value: ExplorerFilters;
  apply: (value: ExplorerFilters) => void;
  close: () => void;
}) {
  const [draft, setDraft] = useState(value),
    [error, setError] = useState('');
  return (
    <Modal animationType="slide" onRequestClose={close}>
      <SafeAreaView style={s.screen}>
        <SurfaceHeader title="Filtrer les vidéos">
          <RoundAction
            label="Fermer les filtres"
            icon="close"
            onPress={close}
          />
        </SurfaceHeader>
        <ScrollView
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={s.secondary}>
            Les filtres s’appliquent aux contenus vidéo accessibles.
          </Text>
          {(
            [
              ['country', 'Pays — code à deux lettres', 'CD'],
              ['language', 'Langue', 'fr'],
              ['category', 'Catégorie', 'Musique'],
            ] as const
          ).map(([key, label, placeholder]) => (
            <View key={key}>
              <Text style={s.label}>{label}</Text>
              <TextInput
                accessibilityLabel={label}
                value={draft[key]}
                placeholder={placeholder}
                placeholderTextColor={p.secondary}
                maxLength={key === 'country' ? 2 : key === 'language' ? 35 : 60}
                autoCapitalize={key === 'country' ? 'characters' : 'none'}
                style={s.input}
                onChangeText={text =>
                  setDraft(current => ({
                    ...current,
                    [key]: key === 'country' ? text.toUpperCase() : text,
                  }))
                }
              />
            </View>
          ))}
          <Text style={s.label}>Format</Text>
          <View style={s.options}>
            {(
              [
                ['', 'Tous'],
                ['short', 'Courtes'],
                ['long', 'Longues'],
              ] as const
            ).map(([kind, label]) => (
              <Button
                key={kind}
                secondary
                title={label}
                selected={draft.kind === kind}
                onPress={() => setDraft(current => ({ ...current, kind }))}
              />
            ))}
          </View>
          <Text style={s.label}>Trier la recherche</Text>
          {(
            [
              ['relevance', 'Pertinence'],
              ['recent', 'Plus récentes'],
              ['popular', 'Plus regardées'],
            ] as const
          ).map(([sort, label]) => (
            <Button
              key={sort}
              secondary
              title={label}
              selected={draft.sort === sort}
              onPress={() => setDraft(current => ({ ...current, sort }))}
            />
          ))}
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          <Button
            title="Appliquer les filtres"
            onPress={() => {
              if (draft.country && !/^[A-Z]{2}$/.test(draft.country)) {
                setError('Saisissez un code pays de deux lettres.');
                return;
              }
              apply({
                ...draft,
                language: draft.language.trim(),
                category: draft.category.trim(),
              });
              close();
            }}
          />
          <Button
            secondary
            title="Réinitialiser les filtres"
            onPress={() => {
              apply(emptyExplorerFilters);
              close();
            }}
          />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: p.background },
  content: {
    padding: social.gutter,
    gap: spacing.md,
    paddingBottom: spacing.page,
  },
  secondary: { color: p.secondary, ...typography.body },
  label: {
    color: p.text,
    ...typography.body,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  input: {
    minHeight: 48,
    backgroundColor: p.raised,
    color: p.text,
    padding: spacing.md,
    borderRadius: radius.control,
  },
  options: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  error: { color: p.danger, ...typography.body },
});
