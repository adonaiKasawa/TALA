import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { SocialIcon } from '../components/SocialIcon';
import { confirm } from '../components/ui';
import { feedStyles as s } from './styles';
import type { FeedItem, Send } from './api';
import type { VideoSocial } from './useVideoSocial';
import { publicWebOrigin } from '../config';
import { Toast } from '../components/Toast';
import { CommentSheet } from './CommentSheet';
export function SocialActions({
  item,
  send,
  panelChanged,
  social,
  removed,
  controlsVisible,
}: {
  item: FeedItem;
  send: Send;
  panelChanged: (open: boolean) => void;
  social: VideoSocial;
  removed: () => void;
  controlsVisible: boolean;
}) {
  const insets = useSafeAreaInsets();
  const [comments, setComments] = useState(false),
    [options, setOptions] = useState(false);
  const { summary, notice, busy, act, setNotice } = social;
  const sharing = useRef(false);
  useEffect(() => {
    if (!options) return;
    panelChanged(true);
    return () => panelChanged(false);
  }, [options, panelChanged]);
  function button(
    label: string,
    icon: 'heart' | 'comment' | 'share',
    work: () => void,
    selected = false,
  ) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{
          selected,
          disabled: busy && icon === 'heart',
        }}
        disabled={busy && icon === 'heart'}
        onPress={work}
        style={({ pressed }) => [
          s.railButton,
          pressed && { opacity: 0.65, transform: [{ scale: 0.92 }] },
        ]}
      >
        <SocialIcon name={icon} size={24} tone={selected ? 'liked' : 'light'} />
        {icon === 'heart' && (summary?.likes ?? 0) > 0 && (
          <Text style={s.railCount}>{summary?.likes || 0}</Text>
        )}
      </Pressable>
    );
  }
  return (
    <>
      <View style={[s.socialRail, controlsVisible && s.railLifted]}>
        {button(
          'J’aime · ' + (summary?.likes || 0),
          'heart',
          () =>
            act(() =>
              send(
                '/videos/' + item.id + '/reactions/like',
                summary?.liked ? 'DELETE' : 'PUT',
              ),
            ),
          summary?.liked,
        )}
        {button('Commentaires', 'comment', () => {
          setComments(true);
          panelChanged(true);
        })}
        {button('Partager', 'share', () => {
          if (sharing.current) return;
          if (!publicWebOrigin) {
            setNotice(
              'Le lien public sera disponible après configuration du domaine.',
            );
            return;
          }
          sharing.current = true;
          panelChanged(true);
          Share.share({
            message:
              item.title + ' ' + publicWebOrigin + '/regarder/' + item.id,
          })
            .catch(e => setNotice(e.message))
            .finally(() => {
              sharing.current = false;
              panelChanged(false);
            });
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Plus d’options"
          accessibilityState={{ expanded: options }}
          onPress={() => setOptions(true)}
          style={({ pressed }) => [
            s.railButton,
            s.railSecondary,
            pressed && { opacity: 0.65 },
          ]}
        >
          <Icon name="more" size={20} />
        </Pressable>
      </View>
      <Modal
        transparent
        animationType="fade"
        visible={options}
        statusBarTranslucent
        onRequestClose={() => setOptions(false)}
      >
        <Pressable
          style={s.actionBackdrop}
          accessibilityRole="button"
          accessibilityLabel="Fermer les options"
          onPress={() => setOptions(false)}
        />
        <View
          style={[
            s.actionSheet,
            { paddingBottom: Math.max(16, insets.bottom + 8) },
          ]}
        >
          <View style={s.actionHandle} />
          <Text style={s.actionTitle}>Options de la vidéo</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !!summary?.saved }}
            disabled={busy}
            style={({ pressed }) => [
              s.actionRow,
              pressed && s.actionRowPressed,
            ]}
            onPress={() => {
              setOptions(false);
              act(() =>
                send(
                  '/videos/' + item.id + '/reactions/save',
                  summary?.saved ? 'DELETE' : 'PUT',
                ),
              );
            }}
          >
            <SocialIcon
              name="bookmark"
              size={20}
              tone={summary?.saved ? 'accent' : 'light'}
            />
            <Text style={s.actionText}>
              {summary?.saved
                ? 'Retirer des favoris'
                : 'Enregistrer dans les favoris'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              s.actionRow,
              pressed && s.actionRowPressed,
            ]}
            onPress={() => {
              setOptions(false);
              act(async () => {
                await send(
                  '/videos/' + item.id + '/reactions/not_interested',
                  'PUT',
                );
                removed();
              });
            }}
          >
            <Text style={s.actionText}>Pas intéressé</Text>
          </Pressable>
          {!summary?.own && (
            <>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [
                  s.actionRow,
                  pressed && s.actionRowPressed,
                ]}
                onPress={() => {
                  setOptions(false);
                  act(async () => {
                    await send(
                      '/creators/' + item.creator.username + '/relations/mute',
                      'PUT',
                    );
                    removed();
                  });
                }}
              >
                <Icon name="muted" size={20} />
                <Text style={s.actionText}>Masquer ce créateur</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [
                  s.actionRow,
                  pressed && s.actionRowPressed,
                ]}
                onPress={async () => {
                  setOptions(false);
                  if (
                    !(await confirm(
                      'Bloquer ce créateur ?',
                      'Ses vidéos ne seront plus visibles.',
                    ))
                  )
                    return;
                  act(async () => {
                    await send(
                      '/creators/' + item.creator.username + '/relations/block',
                      'PUT',
                    );
                    removed();
                  });
                }}
              >
                <Icon name="user" size={20} tone="accent" />
                <Text style={[s.actionText, s.actionDanger]}>
                  Bloquer ce créateur
                </Text>
              </Pressable>
            </>
          )}
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              s.actionCancel,
              pressed && s.actionRowPressed,
            ]}
            onPress={() => setOptions(false)}
          >
            <Text style={s.actionCancelText}>Annuler</Text>
          </Pressable>
        </View>
      </Modal>
      <Toast message={notice} dismiss={social.dismissNotice} />
      <CommentSheet
        item={item}
        send={send}
        visible={comments}
        close={() => {
          setComments(false);
          panelChanged(false);
        }}
      />
    </>
  );
}
