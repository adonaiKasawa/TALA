import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  palette as p,
  radius,
  social,
  spacing,
  touch,
  typography,
} from '../components/theme';
import { Icon } from '../components/Icon';

export function SurfaceState({
  title,
  detail,
  retry,
  loading = false,
}: {
  title: string;
  detail?: string;
  retry?: () => void;
  loading?: boolean;
}) {
  return (
    <View style={s.state} accessibilityLiveRegion="polite">
      {loading && (
        <View style={s.skeleton}>
          <View style={s.skeletonLine} />
          <View style={s.skeletonLine} />
        </View>
      )}
      <Text
        style={s.stateTitle}
        accessibilityRole={loading ? 'text' : 'header'}
      >
        {title}
      </Text>
      {!!detail && <Text style={s.secondary}>{detail}</Text>}
      {retry && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Réessayer"
          onPress={retry}
          style={s.retry}
        >
          <Text style={s.retryText}>Réessayer</Text>
        </Pressable>
      )}
    </View>
  );
}
export function SocialTabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly { key: T; label: string; count?: number }[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <View style={s.tabs} accessibilityRole="tablist">
      {items.map(item => (
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: item.key === value }}
          accessibilityLabel={item.label}
          key={item.key}
          onPress={() => onChange(item.key)}
          style={[s.tab, item.key === value && s.selected]}
        >
          <Text style={[s.tabText, item.key === value && s.selectedText]}>
            {item.label}
            {item.count ? ` ${item.count > 99 ? '99+' : item.count}` : ''}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function RoundAction({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: Parameters<typeof Icon>[0]['name'];
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={s.round}
    >
      <Icon name={icon} size={22} />
    </Pressable>
  );
}
export function SurfaceHeader({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <View style={s.header}>
      <Text accessibilityRole="header" numberOfLines={1} style={s.title}>
        {title}
      </Text>
      <View style={s.headerActions}>{children}</View>
    </View>
  );
}
export const surfaceStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: p.background },
  content: { paddingBottom: spacing.xxl },
  label: { color: p.text, ...typography.body },
  secondary: { color: p.secondary, ...typography.caption },
  search: {
    marginHorizontal: social.gutter,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    minHeight: touch.minimum,
    backgroundColor: social.mutedSurface,
    borderRadius: radius.control,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: spacing.md,
    color: p.text,
    ...typography.body,
  },
  section: {
    paddingHorizontal: social.gutter,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  heading: { color: p.text, ...typography.heading },
});
const s = StyleSheet.create({
  state: { padding: spacing.xxl, gap: spacing.sm, alignItems: 'center' },
  stateTitle: { color: p.text, ...typography.heading, textAlign: 'center' },
  secondary: { color: p.secondary, ...typography.body, textAlign: 'center' },
  retry: {
    minHeight: touch.minimum,
    paddingHorizontal: spacing.xl,
    justifyContent: 'center',
  },
  retryText: { color: p.accent, fontWeight: '700' },
  skeleton: { width: '100%', gap: spacing.sm, paddingBottom: spacing.sm },
  skeletonLine: {
    height: spacing.xl,
    borderRadius: radius.control,
    backgroundColor: p.raised,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: social.divider,
    paddingHorizontal: spacing.sm,
  },
  tab: {
    flex: 1,
    minHeight: touch.minimum,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    paddingHorizontal: spacing.xs,
  },
  selected: { borderBottomColor: p.accent },
  tabText: { color: p.secondary, fontSize: 13, fontWeight: '600' },
  selectedText: { color: p.text },
  round: {
    width: touch.minimum,
    height: touch.minimum,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    height: social.header,
    paddingLeft: social.gutter,
    paddingRight: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: { color: p.text, fontSize: 26, fontWeight: '800', flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
});
