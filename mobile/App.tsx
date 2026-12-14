import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { BottomNavigation } from './src/components/BottomNavigation';

import { Action, Button, Screen, Section, styles } from './src/components/ui';
import {
  clearSession,
  ClientError,
  request,
  restore,
  signIn,
  signOut,
} from './src/services/session';

import { MyProfile } from './src/screens/MyProfile';
import { CreatorScreen } from './src/creator/CreatorScreen';
import { BillingScreen } from './src/billing/BillingScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { InboxScreen } from './src/screens/InboxScreen';
import { type ActivityTarget } from './src/notifications/NotificationsScreen';
import { disablePush, listenPush } from './src/notifications/push';
import { SecurityScreen, type Receipt } from './src/screens/SecurityScreen';
import { MfaScreen } from './src/screens/MfaScreen';
import { SessionsScreen } from './src/screens/SessionsScreen';
import { ConnectionsScreen } from './src/screens/ConnectionsScreen';
import { DataScreen } from './src/screens/DataScreen';
import { PublicProfileScreen } from './src/screens/PublicProfileScreen';
import { VideosScreen } from './src/screens/VideosScreen';
import { FeedScreen } from './src/screens/FeedScreen';
import { ToastProvider } from './src/components/Toast';
import type { Identity, Profile, ViewState } from './src/types';

export default function App() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </SafeAreaProvider>
  );
}
function AppContent() {
  const [view, setView] = useState<ViewState | null>(null),
    [loading, setLoading] = useState(true),
    [notice, setError] = useState(''),
    [screen, setCurrentScreen] = useState('feed'),
    [receipt, setReceipt] = useState<Receipt | null>(null);
  const history = useRef(['feed']);
  const [activityRevision, setActivityRevision] = useState(0),
    [notificationId, setNotificationId] = useState(''),
    [targetVideo, setTargetVideo] = useState<{
      id: string;
      kind: string;
    } | null>(null),
    [targetProfile, setTargetProfile] = useState('');
  const [recipient, setRecipient] = useState(''),
    [inboxUnread, setInboxUnread] = useState(0);
  const back = () => {
    history.current.pop();
    setCurrentScreen(history.current[history.current.length - 1] || 'feed');
  };
  const openProfile = (username: string) => {
    setTargetProfile(username);
    setScreen('public');
  };
  const openConversation = (username: string) => {
    setRecipient(username);
    setNotificationId('');
    setScreen('messages');
  };
  const activityChanged = useCallback(
    () => setActivityRevision(value => value + 1),
    [],
  );
  const setScreen = useCallback((target: string) => {
    if (target === 'feed') history.current = ['feed'];
    else if (history.current[history.current.length - 1] !== target)
      history.current.push(target);
    setCurrentScreen(target);
  }, []);
  const openActivity = useCallback(
    (target: ActivityTarget) => {
      if (target.video) {
        setTargetVideo(target.video);
        setScreen('feed');
      } else if (target.actor) {
        setTargetProfile(target.actor.username);
        setScreen('public');
      }
    },
    [setScreen],
  );
  const pushProfileId = view?.profile?.id;
  useEffect(() => {
    if (!pushProfileId) {
      setInboxUnread(0);
      return;
    }
    let active = true;
    const refresh = () => {
      if (AppState.currentState !== 'active') return;
      void request('/me/inbox-overview')
        .then(value => {
          const total = (value as { totalUnread?: number })?.totalUnread;
          if (active && typeof total === 'number') setInboxUnread(total);
        })
        .catch(() => {});
    };
    refresh();
    const timer = setInterval(refresh, 30000),
      listener = AppState.addEventListener('change', refresh);
    return () => {
      active = false;
      clearInterval(timer);
      listener.remove();
    };
  }, [pushProfileId, activityRevision]);
  useEffect(() => {
    if (!pushProfileId) return;
    let alive = true,
      stop: (() => void) | undefined;
    void listenPush(id => {
      if (alive) {
        setNotificationId(id);
        setScreen('notifications');
      }
    }, activityChanged)
      .then(cleanup => {
        if (alive) stop = cleanup;
        else cleanup();
      })
      .catch(() => {});
    return () => {
      alive = false;
      stop?.();
    };
  }, [pushProfileId, setScreen, activityChanged]);
  const load = useCallback(async () => {
    if (!(await restore())) {
      setView(null);
      return;
    }
    const identity = (await request('/account/me', 'identity')) as Identity;
    let profile: Profile | null = null;
    try {
      profile = (await request('/me/profile')) as Profile;
    } catch (error) {
      if (!(error instanceof ClientError) || error.status !== 404) throw error;
    }
    setView({ identity, profile });
    setError('');
  }, []);
  useEffect(() => {
    load()
      .catch(async error => {
        setError(error.message);
        if (error instanceof ClientError && error.status === 401)
          await clearSession();
      })
      .finally(() => setLoading(false));
  }, [load]);
  useEffect(() => {
    const event = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen !== 'feed') {
        history.current.pop();
        setCurrentScreen(history.current[history.current.length - 1] || 'feed');
        return true;
      }
      return false;
    });
    return () => event.remove();
  }, [screen]);
  useEffect(() => {
    const event = Linking.addEventListener('url', data => {
      if (data.url === 'tala-app://account/linked') {
        setScreen('connections');
        load().catch(error => setError(error.message));
      }
    });
    return () => event.remove();
  }, [load, setScreen]);
  function showReceipt(data: Receipt) {
    setReceipt(data);
    setScreen('receipt');
  }
  async function login(register = false) {
    await signIn(register);
    setReceipt(null);
    await load();
    setTargetVideo(null);
    setScreen('feed');
  }
  async function logout() {
    try {
      await disablePush().catch(() => {});
      await signOut();
    } finally {
      setView(null);
      setTargetVideo(null);
      setTargetProfile('');
      setNotificationId('');
      setRecipient('');
      setInboxUnread(0);
      setScreen('feed');
      setReceipt(null);
    }
  }
  let content;
  if (loading)
    content = (
      <Screen title="Votre espace TALA">
        <Text style={styles.subtitle} accessibilityLiveRegion="polite">
          Ouverture de votre espace…
        </Text>
      </Screen>
    );
  else if (screen === 'feed')
    content = (
      <FeedScreen
        key={targetVideo?.id || 'discovery'}
        signedIn={!!view}
        canPublishStories={!!view?.profile}
        initialVideo={targetVideo?.id}
        initialKind={targetVideo?.kind}
        activityRevision={activityRevision}
        onNotifications={() => {
          setNotificationId('');
          setScreen('notifications');
        }}
      />
    );
  else if (screen === 'search')
    content = (
      <SearchScreen
        signedIn={!!view}
        accountId={view?.identity.id}
        country={view?.profile?.preferences.country}
        onProfile={openProfile}
        onSignIn={() => setScreen('profile')}
      />
    );
  else if (screen === 'public' && (targetProfile || view?.profile))
    content = (
      <PublicProfileScreen
        username={targetProfile || view!.profile!.username}
        signedIn={!!view}
        onMessage={openConversation}
        onSignIn={() => setScreen('profile')}
        onBack={back}
      />
    );
  else if (!view)
    content = (
      <Screen
        title="Des regards. Des liens. Des histoires."
        subtitle="Les voix qui vous ressemblent. Les histoires qui vous rapprochent. Votre prochain regard commence ici."
      >
        {notice && (
          <Text accessibilityRole="alert" style={[styles.notice, styles.error]}>
            {notice}
          </Text>
        )}
        <View style={styles.welcomeActions}>
          <Text style={styles.welcomeSignature}>CHAQUE REGARD COMPTE.</Text>
          <Action title="Se connecter" work={() => login()} />
          <Action title="Créer un compte" work={() => login(true)} />
          <Button
            secondary
            title="Découvrir les vidéos"
            onPress={() => setScreen('feed')}
          />
          <Text style={styles.small}>
            Votre compte est le même sur le web et sur mobile.
          </Text>
        </View>
      </Screen>
    );
  else if (screen === 'receipt' && receipt)
    content = (
      <Screen
        title={receipt.title}
        subtitle="Vos anciennes connexions ont été fermées. Reconnectez-vous pour continuer."
      >
        {receipt.codes && (
          <Section title="Vos codes de secours">
            <Text style={styles.text}>
              Conservez ces codes dans un endroit sûr. Un code ne peut être
              utilisé qu’une fois.
            </Text>
            {receipt.codes.map(code => (
              <Text selectable key={code} style={styles.code}>
                {code}
              </Text>
            ))}
          </Section>
        )}
        <Action
          title={
            receipt.codes
              ? 'J’ai conservé mes codes, me reconnecter'
              : 'Me reconnecter'
          }
          work={() => login()}
        />
      </Screen>
    );
  else if (screen === 'videos')
    content = <VideosScreen onDone={() => setScreen('feed')} />;
  else if (['inbox', 'messages', 'notifications'].includes(screen))
    content = (
      <InboxScreen
        key={screen + recipient + notificationId}
        initialTab={
          screen === 'messages'
            ? 'messages'
            : screen === 'notifications'
            ? 'activity'
            : 'all'
        }
        initialId={notificationId}
        initialRecipient={recipient}
        onOpen={openActivity}
        changed={activityChanged}
      />
    );
  else if (screen === 'library')
    content = (
      <VideosScreen initialMode="library" onDone={() => setScreen('profile')} />
    );
  else if (screen === 'billing') content = <BillingScreen />;
  else if (screen === 'creator')
    content = (
      <CreatorScreen
        openVideo={video => openActivity({ video, actor: null })}
        openLibrary={() => setScreen('library')}
        openBilling={() => setScreen('billing')}
      />
    );
  else if (screen === 'security')
    content = (
      <SecurityScreen
        identity={view.identity}
        navigate={setScreen}
        receipt={showReceipt}
      />
    );
  else if (screen === 'mfa')
    content = (
      <MfaScreen enabled={view.identity.mfaEnabled} receipt={showReceipt} />
    );
  else if (screen === 'sessions')
    content = <SessionsScreen receipt={showReceipt} />;
  else if (screen === 'connections')
    content = <ConnectionsScreen key={view.identity.id + screen} />;
  else if (screen === 'data')
    content = (
      <DataScreen
        profile={view.profile}
        reload={load}
        closed={() => {
          setView(null);
          setError('Votre compte et votre profil ont été supprimés.');
        }}
      />
    );
  else
    content = (
      <MyProfile
        key={view.profile?.id || 'new'}
        profile={view.profile}
        reload={load}
        preview={() => {
          setTargetProfile('');
          setScreen('public');
        }}
        account={() => setScreen('security')}
        library={() => setScreen('library')}
        creator={() => setScreen('creator')}
        billing={() => setScreen('billing')}
      />
    );
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {![
          'feed',
          'videos',
          'profile',
          'search',
          'messages',
          'inbox',
          'notifications',
          'public',
        ].includes(screen) && (
          <View style={[styles.row, styles.topbar]}>
            <Button
              title="Retour"
              secondary
              onPress={() => {
                history.current.pop();
                setCurrentScreen(
                  history.current[history.current.length - 1] || 'feed',
                );
              }}
            />
            <View style={styles.brandRow} accessible accessibilityLabel="TALA">
              <Image
                source={require('./src/assets/tala-mark.png')}
                style={styles.brandMark}
                accessibilityIgnoresInvertColors
              />
              <Text style={styles.brand}>TALA</Text>
            </View>
            {view && !['notifications', 'creator'].includes(screen) && (
              <>
                <Button
                  title="Profil"
                  secondary
                  onPress={() => setScreen('profile')}
                />
                <Action title="Déconnexion" secondary work={logout} />
              </>
            )}
          </View>
        )}
        {content}
        {screen !== 'receipt' && screen !== 'videos' && (
          <BottomNavigation
            screen={screen}
            unread={inboxUnread}
            navigate={target => {
              if (target === 'feed') setTargetVideo(null);
              if (target === 'inbox') {
                setRecipient('');
                setNotificationId('');
              }
              setScreen(
                !view && !['feed', 'search'].includes(target)
                  ? 'profile'
                  : target,
              );
            }}
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
