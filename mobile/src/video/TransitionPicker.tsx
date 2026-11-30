import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Video from 'react-native-video';
import BlobUtil from 'react-native-blob-util';
import { request } from '../services/session';
import { transitionCatalog, type Transition } from './editing';
export function TransitionPicker({ before, after, value, duration, change }: { before?: string; after?: string; value: Transition; duration?: number; change: (id: Transition) => void }) {
  const [preview, setPreview] = useState<{ id: Transition; duration?: number; uri: string }>(), [error, setError] = useState(''), [retry, setRetry] = useState(0);
  const cache = useRef(new Map<string, string>()), paths = useRef<string[]>([]), queue = useRef(Promise.resolve());
  useEffect(() => () => { paths.current.forEach(path => { void BlobUtil.fs.unlink(path).catch(() => {}); }); }, []);
  useEffect(() => {
    let active = true;
    setError('');
    const key = before + ':' + after + ':' + value + ':' + duration;
    if (!before || !after) { setError('Ouvrez les deux clips pour charger leurs vignettes.'); return; }
    const saved = cache.current.get(key);
    if (saved) { setPreview({ id: value, duration, uri: saved }); return; }
    const timer = setTimeout(() => { queue.current = queue.current.then(async () => {
      if (!active) return;
      try {
        const [a, b] = await Promise.all([before, after].map(uri => BlobUtil.fs.readFile(uri.replace(/^file:\/\//, ''), 'base64')));
        const result = await request('/videos/transition-preview', 'api', 'POST', { transition: value, transitionDuration: duration, before: a, after: b }) as { data: string };
        if (!active) return;
        const path = BlobUtil.fs.dirs.CacheDir + '/tala-transition-' + Date.now() + '.mp4';
        paths.current.push(path);
        await BlobUtil.fs.writeFile(path, result.data, 'base64');
        if (!active) { await BlobUtil.fs.unlink(path).catch(() => {}); return; }
        if (cache.current.size >= 12) {
          const oldest = cache.current.keys().next().value!;
          const oldPath = cache.current.get(oldest)!;
          cache.current.delete(oldest);
          void BlobUtil.fs.unlink(oldPath.replace(/^file:\/\//, '')).catch(() => {});
        }
        cache.current.set(key, 'file://' + path);
        if (active) setPreview({ id: value, duration, uri: 'file://' + path });
      } catch { if (active) setError('Aperçu indisponible. Sélectionnez à nouveau la transition pour réessayer.'); }
    }); }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [value, duration, before, after, retry]);
  return <View style={s.stack}>
    <Text style={s.help}>Touchez une vignette pour voir la transition avec les images de vos clips.</Text>
    <View style={s.grid}>{transitionCatalog.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={'Transition ' + item.label} accessibilityState={{ selected: value === item.id }} onPress={() => change(item.id)} style={[s.card, value === item.id && s.selected]}>
      <View style={s.media}>
        {before && <Image source={{ uri: before }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
        {after && <Image source={{ uri: after }} style={s.incoming} resizeMode="cover" />}
        {value === item.id && preview?.id === item.id && preview.duration === duration ? <View style={[StyleSheet.absoluteFill, { backgroundColor: '#08090b' }]}><Video source={{ uri: preview.uri }} style={StyleSheet.absoluteFill} paused={false} muted repeat resizeMode="contain" /></View> : value === item.id ? <ActivityIndicator color="#ffc64b" /> : <Text style={s.play}>▶</Text>}
      </View><Text style={s.label}>{item.label}</Text>
    </Pressable>)}</View>
    {!!error && <Text style={s.help}>{error}</Text>}
    {!!error && <Pressable accessibilityRole="button" accessibilityLabel="Réessayer l’aperçu de transition" onPress={() => setRetry(v => v + 1)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={s.label}>Réessayer l’aperçu</Text></Pressable>}
  </View>;
}
const s = StyleSheet.create({ stack: { gap: 10 }, help: { color: '#aaa', fontSize: 12 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, card: { width: '30%', borderWidth: 2, borderColor: '#35383d', borderRadius: 12, padding: 4, backgroundColor: '#22252a' }, selected: { borderColor: '#ffc64b' }, media: { height: 96, overflow: 'hidden', borderRadius: 8, backgroundColor: '#08090b', alignItems: 'center', justifyContent: 'center' }, incoming: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '45%', opacity: .85 }, play: { color: '#fff', fontSize: 22, textShadowColor: '#000', textShadowRadius: 4 }, label: { color: '#eee', fontSize: 11, textAlign: 'center', paddingVertical: 6 } });
