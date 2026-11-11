import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Action, Button, styles } from '../components/ui';
import { feedRequest } from '../feed/api';
import { VideoGrid, type GridItem } from '../screens/VideoGrid';

type Challenge = { id: string; title: string; description: string };
const listChallenges = () => feedRequest<Challenge[]>(false, '/discover/challenges');

export function ChallengePicker({ value, change, disabled }: { value: string; change: (value: string) => void; disabled: boolean }) {
  const [items, setItems] = useState<Challenge[] | null>(null);
  return <View>
    {!items && !disabled && <Action title="Choisir un défi communautaire" secondary work={async () => {
      setItems(await listChallenges());
      return false;
    }} />}
    {items && (items.length ? <>
      <Text style={styles.text}>Défi communautaire</Text>
      <Button title="Aucun défi" secondary selected={!value} disabled={disabled} onPress={() => change('')} />
      {items.map(item => <Button key={item.id} title={item.title} secondary selected={value === item.id} disabled={disabled} onPress={() => change(item.id)} />)}
    </> : <Text style={styles.small}>Aucun défi actif pour le moment.</Text>)}
  </View>;
}

export function ActiveChallenges({ signedIn }: { signedIn: boolean }) {
  const [items, setItems] = useState<Challenge[] | null>(null);
  const [selected, setSelected] = useState<Challenge>();
  const [videos, setVideos] = useState<GridItem[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    listChallenges().then(value => { if (active) setItems(value); }).catch(() => { if (active) { setItems([]); setError('Défis temporairement indisponibles.'); } });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    const filter = '&challenge=' + encodeURIComponent(selected.id);
    Promise.all(['short', 'long'].map(kind => feedRequest<{ items: GridItem[] }>(signedIn, '/feed?kind=' + kind + filter)))
      .then(pages => { if (active) setVideos(pages.flatMap(page => page.items)); })
      .catch(() => { if (active) setError('Vidéos du défi temporairement indisponibles.'); });
    return () => { active = false; };
  }, [selected, signedIn]);
  return <View style={styles.challengeSection}>
    <Text accessibilityRole="header" style={styles.text}>Défis communautaires</Text>
    {error ? <Text accessibilityRole="alert" style={styles.text}>{error}</Text> : null}
    {!items && <Text style={styles.small}>Chargement des défis…</Text>}
    {items?.length === 0 && !error && (
      <Text style={styles.small}>Aucun défi actif pour le moment.</Text>
    )}
    {items?.map(item => <Button key={item.id} title={item.title} secondary selected={selected?.id === item.id} onPress={() => {
      if (selected?.id === item.id) { setSelected(undefined); return; }
      setVideos(null); setError(''); setSelected(item);
    }} />)}
    {selected && <>
      <Text style={styles.text}>{selected.description}</Text>
      {!videos && !error && <Text style={styles.small}>Chargement des vidéos…</Text>}
      {videos && (videos.length ? <VideoGrid items={videos} signedIn={signedIn} /> : <Text style={styles.small}>Aucune vidéo pour ce défi.</Text>)}
    </>}
  </View>;
}
