import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { request } from '../services/session';
import { CreatorComments } from './CreatorComments';
import { Button, Field, confirm } from '../components/ui';
import { palette as p } from '../components/theme';
import { useFeedback } from '../components/Toast';
import {
  date,
  filters,
  number,
  statusLabels,
  visibilityLabels,
  watchTime,
  type CreatorVideo,
  type Overview,
  type VideoPage,
} from './contracts';

export function CreatorScreen({
  openVideo,
  openLibrary,
  openBilling,
}: {
  openVideo: (video: { id: string; kind: string }) => void;
  openLibrary: () => void;
  openBilling?: () => void;
}) {
  const [comments, setComments] = useState(false);
  const [days, setDays] = useState('28'),
    [status, setStatus] = useState('all'),
    [kind, setKind] = useState('all'),
    [query, setQuery] = useState(''),
    [search, setSearch] = useState('');
  const [overview, setOverview] = useState<Overview | null>(null),
    [page, setPage] = useState<VideoPage | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [editing, setEditing] = useState<CreatorVideo | null>(null),
    [title, setTitle] = useState(''),
    [description, setDescription] = useState(''),
    [visibility, setVisibility] =
      useState<CreatorVideo['visibility']>('private');
  const version = useRef(0),
    pending = useRef(false),
    [, feedback] = useFeedback(4500, 'success');
  const [, failureFeedback] = useFeedback();
  const invalidate = useCallback(() => {
    version.current++;
  }, []);
  const suffix = `days=${days}&status=${status}&kind=${kind}&q=${encodeURIComponent(
    search,
  )}`;
  const load = useCallback(async () => {
    const generation = ++version.current;
    setLoading(true);
    try {
      const [stats, videos] = await Promise.all([
        request('/me/creator/overview?days=' + days),
        request('/me/creator/videos?' + suffix),
      ]);
      if (generation !== version.current) return;
      setOverview(stats as Overview);
      setPage(videos as VideoPage);
      setError('');
    } catch (failure) {
      if (generation === version.current) setError((failure as Error).message);
    } finally {
      if (generation === version.current) setLoading(false);
    }
  }, [days, suffix]);
  const latestLoad = useRef(load);
  latestLoad.current = load;
  useEffect(() => {
    setPage(null);
    setOverview(null);
    load();
    return invalidate;
  }, [load, invalidate]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') load();
    });
    return () => sub.remove();
  }, [load]);
  async function run(work: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await work();
      setError('');
    } catch (failure) {
      setError((failure as Error).message);
      failureFeedback((failure as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function older() {
    const cursor = page?.nextCursor,
      generation = version.current;
    if (!cursor) return;
    await run(async () => {
      const result = (await request(
        '/me/creator/videos?' +
          suffix +
          '&cursor=' +
          encodeURIComponent(cursor),
      )) as VideoPage;
      if (generation !== version.current) return;
      setPage(
        previous =>
          previous && {
            ...result,
            items: [
              ...previous.items,
              ...result.items.filter(
                item => !previous.items.some(row => row.id === item.id),
              ),
            ],
          },
      );
    });
  }
  function edit(video: CreatorVideo) {
    setEditing(video);
    setTitle(video.title);
    setDescription(video.description);
    setVisibility(video.visibility);
  }
  async function remove(video: CreatorVideo) {
    if (
      !(await confirm(
        'Supprimer cette vidéo ?',
        'La vidéo et ses interactions seront supprimées. Cette action est définitive.',
      ))
    )
      return;
    await run(async () => {
      await request('/videos/' + video.id, 'api', 'DELETE');
      if (editing?.id === video.id) setEditing(null);
      feedback('Vidéo supprimée.');
      await latestLoad.current();
    });
  }
  const max = Math.max(1, ...(overview?.series.map(day => day.views) || []));
  const choose = (
    label: string,
    value: string,
    selected: string,
    action: (value: string) => void,
  ) => (
    <Pressable
      key={value}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: selected === value }}
      onPress={() => action(value)}
      style={[s.chip, selected === value && s.selected]}
    >
      <Text style={[s.small, selected === value && s.gold]}>{label}</Text>
    </Pressable>
  );
  const header = (
    <>
      <Text style={s.eyebrow}>VOS HISTOIRES PRENNENT DE L’AMPLEUR</Text>
      <Text style={s.title}>Espace créateur</Text>
      <Text style={s.muted}>
        Comprendre votre audience. Garder la main sur vos contenus.
      </Text>
      <View style={s.row}>
        {['7', '28', '90'].map(value =>
          choose(value + ' jours', value, days, setDays),
        )}
        <Button secondary title="Actualiser" onPress={() => load()} />
      </View>
      {!!error && (
        <View style={s.panel}>
          <Text style={s.error} accessibilityRole="alert">
            {error}
          </Text>
          <Button title="Réessayer" secondary onPress={() => load()} />
        </View>
      )}
      {loading && !overview && (
        <Text style={s.muted} accessibilityLiveRegion="polite">
          Chargement de votre espace…
        </Text>
      )}
      {overview && (
        <>
          <View style={s.metrics}>
            {[
              [number(overview.totals.views), 'Vues sur la période'],
              [watchTime(overview.totals.watchSeconds), 'Temps regardé'],
              [number(overview.totals.followersGained), 'Abonnés gagnés'],
              [number(overview.totals.followers), 'Abonnés actuels'],
            ].map(([value, label]) => (
              <View key={label} style={s.metric}>
                <Text style={s.metricValue}>{value}</Text>
                <Text style={s.muted}>{label}</Text>
              </View>
            ))}
          </View>
          <Text style={s.note}>
            Mesures disponibles depuis le{' '}
            {date(overview.period.trackingStartedAt)}. Journées UTC.{' '}
            {number(overview.totals.lifetimeViews)} vues cumulées sur vos vidéos
            actuelles.
          </Text>
          <View style={s.panel}>
            <Text style={s.heading}>Les regards, jour après jour</Text>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${overview.totals.views} vues sur ${days} jours. Mesures en UTC.`}
              style={s.chart}
            >
              {overview.series.map(day => (
                <View
                  key={day.day}
                  style={[
                    s.bar,
                    {
                      height: Math.max(2, (day.views / max) * 90),
                      opacity: day.views ? 1 : 0.2,
                    },
                  ]}
                />
              ))}
            </View>
            <View style={s.between}>
              <Text style={s.small}>{date(overview.period.start)}</Text>
              <Text style={s.small}>{date(overview.period.end)}</Text>
            </View>
          </View>
          <View style={s.formats}>
            {(['short', 'long'] as const).map(format => (
              <View key={format} style={s.format}>
                <Text style={s.heading}>
                  {format === 'short' ? 'Shorts' : 'Vidéos longues'}
                </Text>
                <Text style={s.text}>
                  {number(overview.formats[format].views)} vues
                </Text>
                <Text style={s.muted}>
                  {watchTime(overview.formats[format].watchSeconds)} regardées ·{' '}
                  {number(overview.formats[format].videos)} vidéos
                </Text>
              </View>
            ))}
          </View>
        </>
      )}
      <View style={s.sectionHeading}>
        <Text style={s.heading}>Votre bibliothèque</Text>
        <Text style={s.muted}>
          {page ? number(page.total) + ' contenu(s)' : ''}
        </Text>
      </View>
      <Text style={s.note}>
        Les brouillons enregistrés uniquement sur cet appareil restent
        accessibles dans votre bibliothèque habituelle.
      </Text>
      <Button title="Gérer les commentaires" secondary onPress={() => setComments(true)} />
      <Button
        title="Bibliothèque des imports"
        secondary
        onPress={openLibrary}
      />
      <View style={s.row}>
        {filters.map(([value, label]) =>
          choose(
            label +
              (value !== 'all' && overview
                ? ' · ' + overview.statuses[value]
                : ''),
            value,
            status,
            setStatus,
          ),
        )}
      </View>
      <View style={s.row}>
        {[
          ['all', 'Tous les formats'],
          ['short', 'Shorts'],
          ['long', 'Vidéos longues'],
        ].map(([value, label]) => choose(label, value, kind, setKind))}
      </View>
      <TextInput
        accessibilityLabel="Rechercher dans mes vidéos"
        placeholder="Rechercher un titre"
        placeholderTextColor={p.secondary}
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={() => setSearch(query.trim())}
        maxLength={80}
        style={s.search}
      />
      <Button
        title="Rechercher mes vidéos"
        secondary
        onPress={() => setSearch(query.trim())}
      />
      {editing && (
        <View style={s.panel}>
          <Text style={s.heading}>Informations de la vidéo</Text>
          <Field
            label="Titre de la vidéo"
            value={title}
            onChangeText={setTitle}
            maxLength={140}
          />
          <Field
            label="Description de la vidéo"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={5000}
          />
          <View style={s.row}>
            {(['private', 'unlisted', 'public'] as const).map(value =>
              choose(visibilityLabels[value], value, visibility, next =>
                setVisibility(next as typeof visibility),
              ),
            )}
          </View>
          <Text style={s.note}>
            Changer la visibilité ne publie pas un brouillon.
          </Text>
          <Button
            title="Enregistrer les informations"
            disabled={busy || !title.trim()}
            onPress={() =>
              run(async () => {
                await request('/videos/' + editing.id, 'api', 'PATCH', {
                  title: title.trim(),
                  description,
                  visibility,
                });
                setEditing(null);
                feedback('Informations enregistrées.');
                await latestLoad.current();
              })
            }
          />
          <Button
            title="Annuler la modification"
            secondary
            disabled={busy}
            onPress={() => setEditing(null)}
          />
        </View>
      )}
    </>
  );
  if (comments) return <CreatorComments close={() => setComments(false)} />;
  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={s.content}
      data={page?.items || []}
      keyExtractor={video => video.id}
      ListHeaderComponent={header}
      refreshing={loading}
      onRefresh={() => load()}
      renderItem={({ item }) => (
        <View style={s.video}>
          <View style={s.videoTop}>
            {item.thumbnail ? (
              <Image source={{ uri: item.thumbnail }} style={s.thumbnail} />
            ) : (
              <View style={[s.thumbnail, s.placeholder]}>
                <Text style={s.small}>
                  {item.kind === 'long' ? 'Vidéo longue' : 'Short'}
                </Text>
              </View>
            )}
            <View style={s.grow}>
              <Text style={s.videoTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={s.gold}>
                {statusLabels[item.status] || item.status}
              </Text>
              <Text style={s.small}>
                {visibilityLabels[item.visibility]} · {date(item.createdAt)}
              </Text>
            </View>
          </View>
          <Text style={s.muted}>
            {number(item.lifetimeViews)} vues cumulées ·{' '}
            {number(item.periodViews)} sur la période ·{' '}
            {watchTime(item.watchSeconds)} regardées
          </Text>
          <View style={s.row}>
            {item.status === 'published' && (
              <Button
                secondary
                title={'Voir « ' + item.title + ' »'}
                onPress={() => openVideo(item)}
              />
            )}
            <Button
              secondary
              title={'Modifier « ' + item.title + ' »'}
              disabled={busy}
              onPress={() => edit(item)}
            />
            <Button
              secondary
              title={'Supprimer « ' + item.title + ' »'}
              disabled={busy}
              onPress={() => remove(item)}
            />
          </View>
        </View>
      )}
      ListEmptyComponent={
        !loading && !error ? (
          <View style={s.panel}>
            <Text style={s.heading}>Aucun contenu dans cette sélection</Text>
            <Text style={s.muted}>
              Vos vidéos et brouillons envoyés apparaîtront ici. Essayez un
              autre filtre.
            </Text>
          </View>
        ) : undefined
      }
      ListFooterComponent={
        <>
          {page?.nextCursor && (
            <Button
              title="Voir les vidéos précédentes"
              secondary
              disabled={busy}
              onPress={() => older()}
            />
          )}
          <View style={s.panel}>
            <Text style={s.heading}>Revenus et versements</Text>
            <Text style={s.muted}>
              {!overview?.monetization.available && 'La monétisation n’est pas encore activée. '}
              Consultez vos revenus confirmés, les montants en maturation et
              les retraits dans votre espace de paiement.
            </Text>
            {openBilling && <Button title="Paiements et revenus" secondary onPress={openBilling} />}
          </View>
          <Text style={s.note}>
            Les états affichés décrivent le traitement et la publication. Le
            suivi des décisions de modération n’est pas encore activé.
          </Text>
        </>
      }
    />
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: p.background },
  content: { padding: 16, paddingBottom: 36, gap: 14 },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.5,
    color: p.accent,
    marginTop: 18,
    marginBottom: 10,
  },
  title: { fontSize: 30, color: p.text, fontWeight: '800', marginBottom: 8 },
  heading: { fontSize: 18, color: p.text, fontWeight: '700' },
  text: { color: p.text, fontSize: 15, lineHeight: 23 },
  muted: { color: p.secondary, fontSize: 13, lineHeight: 20 },
  small: { color: p.secondary, fontSize: 12, lineHeight: 18 },
  note: {
    color: p.secondary,
    fontSize: 12,
    lineHeight: 19,
    marginVertical: 12,
  },
  error: { color: p.danger },
  gold: { color: p.accent },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  chip: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: p.surface,
    borderWidth: 1,
    borderColor: p.border,
  },
  selected: { borderColor: p.accent },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  metric: {
    width: '48%',
    padding: 16,
    backgroundColor: p.surface,
    borderRadius: 18,
    minHeight: 100,
  },
  metricValue: {
    color: p.text,
    fontSize: 27,
    fontWeight: '800',
    marginBottom: 6,
  },
  panel: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: p.border,
    backgroundColor: p.surface,
    gap: 12,
    marginVertical: 12,
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 100,
    marginTop: 16,
  },
  bar: {
    flex: 1,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    backgroundColor: p.accent,
  },
  formats: { flexDirection: 'row', gap: 10 },
  format: {
    flex: 1,
    gap: 6,
    padding: 14,
    backgroundColor: p.surface,
    borderRadius: 16,
  },
  sectionHeading: {
    marginTop: 24,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  search: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: p.border,
    borderRadius: 12,
    padding: 12,
    color: p.text,
  },
  video: {
    borderWidth: 1,
    borderColor: p.border,
    borderRadius: 18,
    padding: 14,
    gap: 12,
    backgroundColor: p.surface,
  },
  videoTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  grow: { flex: 1, gap: 6 },
  thumbnail: {
    width: 80,
    height: 100,
    borderRadius: 10,
    backgroundColor: p.raised,
    resizeMode: 'cover',
  },
  placeholder: { alignItems: 'center', justifyContent: 'center', padding: 6 },
  videoTitle: { color: p.text, fontWeight: '700', fontSize: 16 },
});
