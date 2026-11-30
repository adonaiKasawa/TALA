import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, styles } from '../components/ui';
import { VideoGrid, type GridItem } from '../screens/VideoGrid';
import type { Send } from './api';

type Sound = { label: string; creator: { username: string; displayName: string }; source: GridItem };

export function OriginalSound({ id, send, signedIn, close }: { id: string; send: Send; signedIn: boolean; close: () => void }) {
  const [sound, setSound] = useState<Sound>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    send<Sound>(`/videos/${id}/original-sound`)
      .then(value => { if (active) setSound(value); })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [id, send]);
  return <Modal onRequestClose={close} presentationStyle="fullScreen">
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <Button title="Fermer la fiche du son" secondary onPress={close} />
        <Text accessibilityRole="header" style={styles.title}>{sound?.label || 'Son original'}</Text>
        {error ? <Text accessibilityRole="alert" style={styles.text}>{error}</Text> : !sound ? <Text style={styles.text}>Chargement du son…</Text> : <>
          <Text style={styles.text}>Par {sound.creator.displayName} · @{sound.creator.username}</Text>
          <Text accessibilityRole="header" style={styles.text}>Vidéo source</Text>
          <VideoGrid items={[sound.source]} signedIn={signedIn} />
        </>}
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}
