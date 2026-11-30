import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { eventId, type FeedItem, type Send } from './api';
import { FeedPlayer } from './FeedPlayer';
import { SocialActions } from './SocialActions';
import { feedStyles as s } from './styles';
import { WatchTracker } from './watch-tracker';
import { useVideoSocial } from './useVideoSocial';
import { OriginalSound } from './OriginalSound';
import { CreatorCredit } from './CreatorCredit';
export function FeedCard({
  item,
  active,
  retain,
  preload,
  height,
  saver,
  signedIn,
  send,
  initialPosition,
  muted,
  onMutedChange,
  creator,
  tag,
  removed,
  onFullscreenChange,
}: {
  item: FeedItem;
  active: boolean;
  retain?: boolean;
  preload: boolean;
  height: number;
  saver: boolean;
  signedIn: boolean;
  send: Send;
  initialPosition?: number;
  muted?: boolean;
  onMutedChange?: (muted: boolean) => void;
  removed: () => void;
  onFullscreenChange?: (enabled: boolean) => void;
  creator: (name: string) => void;
  tag: (value: string) => void;
}) {
  const tracker = useRef<WatchTracker | null>(null),
    lastPosition = useRef(initialPosition || 0),
    [panel, setPanel] = useState(false),
    [expanded, setExpanded] = useState(false),
    [audio, setAudio] = useState(false),
    [controlsVisible, setControlsVisible] = useState(false);
  const social = useVideoSocial(item, send, active);
  const described = new Set(
    Array.from(
      item.description.matchAll(/#([A-Za-zÀ-ÖØ-öø-ÿ0-9_]{2,50})/g),
      match => match[1].toLowerCase(),
    ),
  );
  const extraTags = Array.from(
    new Map(
      item.hashtags
        .filter(value => !described.has(value.toLowerCase()))
        .map(value => [value.toLowerCase(), value]),
    ).values(),
  );
  const longDescription =
    item.description.length > 72 || item.description.includes('\n');
  const soundName = item.audio.label || 'Son original';
  const soundCreator = item.audio.creator;
  const audioCredit =
    soundCreator &&
    soundCreator.toLowerCase() !== item.creator.username.toLowerCase()
      ? soundName + ' · @' + soundCreator
      : soundName;
  const shadeHeight = expanded
    ? Math.min(height, Math.max(264, height * 0.52))
    : Math.min(height, 246);
  const description = item.description
    .split(/(#[A-Za-zÀ-ÖØ-öø-ÿ0-9_]{2,50}|@[A-Za-z0-9_]{3,30})/g)
    .map((part, index) =>
      part.startsWith('#') && part.length > 1 ? (
        <Text
          key={index}
          accessibilityRole="link"
          style={s.inlineLink}
          onPress={() => tag(part.slice(1))}
        >
          {part}
        </Text>
      ) : part.startsWith('@') && part.length > 1 ? (
        <Text
          key={index}
          accessibilityRole="link"
          style={s.inlineLink}
          onPress={() => creator(part.slice(1))}
        >
          {part}
        </Text>
      ) : (
        part
      ),
    );
  useEffect(() => {
    if (!active) {
      setExpanded(false);
      setControlsVisible(false);
    }
  }, [active]);
  useEffect(() => {
    if (!active || !signedIn || panel) return;
    let alive = true,
      session: WatchTracker | undefined;
    const id = eventId();
    send('/watch/impressions', 'POST', {
      id,
      videoId: item.id,
      surface: item.kind,
    })
      .then(() => {
        if (!alive) return;
        session = new WatchTracker(body => send('/watch/' + id, 'PUT', body));
        tracker.current = session;
      })
      .catch(() => {});
    return () => {
      alive = false;
      session?.finish();
      tracker.current = null;
    };
  }, [active, signedIn, panel, item.id, item.kind, send]);
  return (
    <View style={[s.card, { height }]} accessibilityLabel={item.title}>
      {active || retain || (preload && !saver) ? (
        <FeedPlayer
          id={item.id}
          longForm={item.kind === 'long'}
          onFullscreenChange={onFullscreenChange}
          active={active && !panel}
          stageHeight={height}
          presented={active}
          onControlsChange={setControlsVisible}
          saver={saver}
          send={send}
          initialPosition={lastPosition.current}
          muted={muted}
          onMutedChange={onMutedChange}
          onDoubleTap={() => social.like()}
          onSample={(seconds, playing) => {
            lastPosition.current = seconds;
            tracker.current?.sample(seconds, playing);
          }}
          onEvent={event => tracker.current?.emit(event)}
        />
      ) : (
        <View style={s.player} />
      )}
      <View
        pointerEvents="none"
        style={[s.captionShade, { height: shadeHeight }]}
      >
        <Svg key={shadeHeight} width="100%" height={shadeHeight}>
          <Defs>
            <LinearGradient id="caption-shade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000" stopOpacity="0" />
              <Stop offset="0.43" stopColor="#000" stopOpacity="0.28" />
              <Stop offset="0.75" stopColor="#000" stopOpacity="0.64" />
              <Stop offset="1" stopColor="#000" stopOpacity="0.87" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#caption-shade)" />
        </Svg>
      </View>
      <View
        style={[s.caption, controlsVisible && s.captionLifted]}
        pointerEvents="box-none"
      >
        <CreatorCredit
          author={item.creator}
          social={social}
          send={send}
          open={() => creator(item.creator.username)}
        />
        <Text style={s.title} numberOfLines={1}>
          {item.title}
        </Text>
        {!!item.description && (
          <>
            <ScrollView
              style={
                expanded ? { maxHeight: height * 0.28 } : s.collapsedDescription
              }
              scrollEnabled={expanded}
              nestedScrollEnabled
            >
              <Text style={s.text} numberOfLines={expanded ? undefined : 2}>
                {description}
              </Text>
            </ScrollView>
            {longDescription && (
              <Pressable
                style={s.captionToggle}
                hitSlop={{ top: 6, bottom: 6 }}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setExpanded(value => !value)}
              >
                <Text style={s.captionToggleText}>
                  {expanded ? 'Voir moins' : 'Voir plus'}
                </Text>
              </Pressable>
            )}
          </>
        )}
        {extraTags.length > 0 && (
          <ScrollView
            horizontal
            style={s.tagScroll}
            contentContainerStyle={s.tags}
            accessibilityLabel="Hashtags"
          >
            {extraTags.map(value => (
              <Pressable
                key={value}
                accessibilityRole="button"
                style={s.tagTarget}
                hitSlop={{ top: 6, bottom: 6 }}
                onPress={() => tag(value)}
              >
                <Text style={s.text}>#{value}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
        <Pressable
          style={s.audioTarget}
          hitSlop={{ top: 6, bottom: 6 }}
          accessibilityRole="button"
          accessibilityLabel={`Ouvrir le son ${soundName}${
            soundCreator ? ' de @' + soundCreator : ''
          }`}
          accessibilityState={{ expanded: audio }}
          onPress={() => {
            setAudio(true);
            setPanel(true);
          }}
        >
          <Text numberOfLines={1} style={s.audioText}>
            ♫ {audioCredit}
          </Text>
        </Pressable>
        {audio && (
          <OriginalSound
            id={item.id}
            send={send}
            signedIn={signedIn}
            close={() => {
              setAudio(false);
              setPanel(false);
            }}
          />
        )}
      </View>
      {active && (
        <SocialActions
          item={item}
          send={send}
          social={social}
          controlsVisible={controlsVisible}
          panelChanged={setPanel}
          removed={removed}
        />
      )}
    </View>
  );
}
