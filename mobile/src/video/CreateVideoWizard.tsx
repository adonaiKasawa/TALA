import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  Image,
  ScrollView,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  NativeModules,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Video, { type VideoRef } from 'react-native-video';
import {
  pick,
  keepLocalCopy,
  types,
  isErrorWithCode,
  errorCodes,
} from '@react-native-documents/picker';
import BlobUtil from 'react-native-blob-util';
import { Action, Button, Field } from '../components/ui';
import { releaseCapture } from 'react-native-view-shot';
import { ClipComposer, type Composition } from './ClipComposer';
import { CaptureScreen } from './CaptureScreen';
import { ChallengePicker } from './Challenges';
import { pickCover } from './pick-cover';
import { emptyArtwork, type Artwork } from './artwork';
import { ProjectHistory, type ProjectSnapshot } from './project-history';
import {
  request,
  uploadVideoBlock,
  uploadVideoOverlay,
} from '../services/session';
import {
  clipDuration,
  transitionOverlap,
  transitionLimit,
  type ClipEdit,
  type Transition,
} from './editing';
type Upload = {
  id: string;
  size: number;
  uploadedBytes: number;
  chunkBytes: number;
  status: string;
};
import {
  inspectClip,
  retainMedia,
  saveDraft,
  loadDraft,
  deleteDraft,
  studioDirectory,
} from './studio-draft';
import {
  projectDuration,
  projectTimeline,
  sourceTime,
  type StudioClip,
} from './studio-project';
type LocalClip = StudioClip;
const emptyEdit: ClipEdit = { start: 0, end: 0, speed: 1, muted: false };
const discardTake = (path: string) => {
  void BlobUtil.fs.unlink(path.replace(/^file:\/\//, '')).catch(() => {});
};
export function CreateVideoWizard({
  posted,
  reload,
  close,
}: {
  posted: (id: string) => void;
  reload: () => Promise<void>;
  close?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [owner, setOwner] = useState('');
  const [draftReady, setDraftReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [seekTo, setSeekTo] = useState<number>();
  const [finalPreview, setFinalPreview] = useState<{ url: string } | null>(
    null,
  );
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0),
    [file, setFile] = useState<LocalClip | null>(null);
  const [clips, setClips] = useState<LocalClip[]>([]);
  const [transition, setTransition] = useState<Transition>('cut');
  const [transitionDuration, setTransitionDuration] = useState<number>();
  const [challengeId, setChallengeId] = useState('');
  const linkedChallenge = useRef('');
  const [customCover, setCustomCover] = useState<string>();
  const drafts = useRef(new Map<string, Composition>());
  const projectHistory = useRef(new ProjectHistory());
  const [editorRevision, setEditorRevision] = useState(0);
  const [, refreshHistory] = useState(0);
  const [title, setTitle] = useState(''),
    [description, setDescription] = useState(''),
    [visibility, setVisibility] = useState<'private' | 'public' | 'unlisted'>(
      'private',
    );
  const [duration, setDuration] = useState(0),
    [edit, setEdit] = useState<ClipEdit>({
      start: 0,
      end: 0,
      speed: 1,
      muted: false,
    });
  const [cover, setCover] = useState(0);
  const [progress, setProgress] = useState<number | null>(null),
    [status, setStatus] = useState(''),
    [id, setId] = useState(''),
    [previewError, setPreviewError] = useState('');
  const player = useRef<VideoRef>(null),
    cached = useRef(new Set<string>()),
    controller = useRef<AbortController | null>(null),
    mounted = useRef(true),
    publishing = useRef(false);
  const [composition, setComposition] = useState<Composition | undefined>();
  const [overlay, setOverlay] = useState<string | undefined>();
  const overlayFile = useRef<string | undefined>(undefined);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const busy = progress !== null;
  async function removeCopy(path: string | null) {
    if (
      path?.startsWith(BlobUtil.fs.dirs.CacheDir + '/tala-upload-') ||
      path?.startsWith(studioDirectory() + '/tala-upload-')
    ) {
      cached.current.delete(path);
      await BlobUtil.fs.unlink(path).catch(() => {});
    }
  }
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', event =>
      setKeyboardInset(Math.max(0, event.endCoordinates.height)),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () =>
      setKeyboardInset(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
      if (
        overlayFile.current &&
        !overlayFile.current.startsWith(studioDirectory())
      )
        releaseCapture(overlayFile.current);
      // Project media belongs to the persistent draft, not the screen lifetime.
    };
  }, []);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const identity = (await request('/account/me', 'identity')) as {
          id: string;
        };
        if (!identity.id) return;
        const saved = await loadDraft(identity.id);
        if (!alive) return;
        setOwner(identity.id);
        if (saved) {
          setClips(saved.clips);
          saved.clips.forEach(clip => cached.current.add(clip.path));
          saved.retainedPaths?.forEach(path => cached.current.add(path));
          const selected =
            saved.clips[
              Math.max(0, Math.min(saved.clips.length - 1, saved.selected))
            ];
          setFile(selected);
          setComposition(saved.composition);
          saved.clips.forEach(clip =>
            drafts.current.set(clip.path, {
              edit: clip.edit,
              duration: clip.duration,
              cover: saved.covers?.[clip.path] || 0,
              art: saved.composition?.art || emptyArtwork(),
            }),
          );
          setTransition(saved.transition);
          setTransitionDuration(saved.transitionDuration);
          setTitle(saved.title);
          setDescription(saved.description);
          setVisibility(saved.visibility);
          setCustomCover(saved.customCover);
          setChallengeId(saved.challengeId);
          setId(saved.serverId);
          setOverlay(saved.overlay);
          setDuration(selected.duration);
          setEdit(saved.composition?.edit || selected.edit);
          setCover(saved.composition?.cover || 0);
          setStep(3);
        }
      } catch {
        if (alive)
          setSaveStatus(
            'Sauvegarde locale indisponible. Réessayez après connexion.',
          );
      } finally {
        if (alive) setDraftReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  const projectEdits = clips.map(
    clip => drafts.current.get(clip.path)?.edit || clip.edit,
  );
  const totalDuration = projectDuration(projectEdits, transition, transitionDuration);
  function snapshot(current?: Composition): ProjectSnapshot {
    const global = current || composition;
    return {
      clips,
      selected: file?.path || '',
      transition,
      transitionDuration,
      compositions: Object.fromEntries(clips.map(clip => {
        const value = clip.path === file?.path && global
          ? global
          : drafts.current.get(clip.path) || {
              edit: clip.edit, duration: clip.duration, cover: 0,
              art: global?.art || emptyArtwork(),
            };
        return [clip.path, {
          ...value,
          art: global?.art || value.art,
          edit: {
            ...value.edit,
            framing: global?.edit.framing,
            grading: global?.edit.grading,
            vfx: global?.edit.vfx,
            timedTexts: global?.edit.timedTexts,
          },
        }];
      })),
    };
  }
  // Structural changes are individual commands; selection never changes the recipe.
  useEffect(() => {
    if (clips.length) {
      projectHistory.current.record(snapshot());
      refreshHistory(value => value + 1);
    }
    // Composition changes are recorded by the editor callback, grouped per gesture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clips, transition, transitionDuration]);
  function checkpoint(current: Composition, discrete = false) {
    projectHistory.current.record(snapshot(current), discrete ? '' : 'edit:' + file?.path);
    if (file) drafts.current.set(file.path, current);
    setComposition(current);
    refreshHistory(value => value + 1);
  }
  function restoreProject(value: ProjectSnapshot | null) {
    if (!value) return;
    drafts.current = new Map(Object.entries(value.compositions));
    const selected = value.clips.find(clip => clip.path === value.selected) || value.clips[0];
    const restored = value.compositions[selected.path];
    setClips(value.clips);
    setFile(selected);
    setTransition(value.transition);
    setTransitionDuration(value.transitionDuration);
    setComposition(restored);
    setDuration(restored.duration);
    setEdit(restored.edit);
    setCover(restored.cover);
    setSeekTo(restored.edit.start);
    setEditorRevision(revision => revision + 1);
  }
  const latestDraft = useRef<Parameters<typeof saveDraft>[1] | null>(null);
  latestDraft.current = file
    ? {
        version: 1,
        clips: clips.map(clip => ({
          ...clip,
          duration: drafts.current.get(clip.path)?.duration || clip.duration,
          edit: drafts.current.get(clip.path)?.edit || clip.edit,
        })),
        selected: clips.findIndex(clip => clip.path === file.path),
        composition,
        transition,
        transitionDuration,
        title,
        description,
        visibility,
        customCover,
        challengeId,
        serverId: id,
        overlay,
        retainedPaths: [...cached.current],
        covers: Object.fromEntries(clips.map(clip => [clip.path, drafts.current.get(clip.path)?.cover || 0])),
      }
    : null;
  useEffect(() => {
    if (!draftReady || !owner || !latestDraft.current) return;
    const value = latestDraft.current;
    void saveDraft(owner, value).then(
      () => {
        if (mounted.current)
          setSaveStatus('Brouillon enregistré sur ce téléphone');
      },
      () => {
        if (mounted.current)
          setSaveStatus('Échec de sauvegarde locale. Gardez le studio ouvert.');
      },
    );
  }, [
    draftReady,
    owner,
    clips,
    composition,
    transition,
    transitionDuration,
    title,
    description,
    visibility,
    customCover,
    challengeId,
    id,
    overlay,
  ]);
  async function clearProject() {
    if (owner) await deleteDraft(owner);
    await Promise.all([...cached.current].map(path => removeCopy(path)));
    projectHistory.current.reset();
    if (customCover) await removeCopy(customCover);
    if (overlay?.startsWith(studioDirectory() + '/'))
      await BlobUtil.fs.unlink(overlay).catch(() => {});
  }
  function exitCreation() {
    if (!file) {
      close?.();
      return;
    }
    Alert.alert(
      busy ? 'Suspendre la publication ?' : 'Quitter la création ?',
      id
        ? 'Votre vidéo reste dans Mes vidéos et ce montage reste sur ce téléphone.'
        : 'Votre montage reste enregistré sur ce téléphone. Vous pourrez le reprendre depuis Créer.',
      [
        { text: 'Continuer', style: 'cancel' },
        {
          text: busy ? 'Suspendre et quitter' : 'Quitter',
          style: 'destructive',
          onPress: () => {
            controller.current?.abort();
            close?.();
          },
        },
      ],
    );
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (step === 1) return false; // The editor modal owns its own back stack.
        if (step === 2 && !busy && !id) setStep(1);
        else exitCreation();
        return true;
      },
    );
    return () => subscription.remove();
  });
  function selectClip(
    next: LocalClip,
    current: Composition,
    sourcePosition?: number,
  ) {
    setSeekTo(sourcePosition);
    checkpoint(current);
    if (file) drafts.current.set(file.path, current);
    const saved = drafts.current.get(next.path);
    setFile(next);
    setComposition({
      edit: {
        ...(saved?.edit || next.edit || emptyEdit),
        framing: current.edit.framing,
        timedTexts: current.edit.timedTexts,
        grading: current.edit.grading,
        vfx: current.edit.vfx,
      },
      cover: saved?.cover || 0,
      duration: saved?.duration || next.duration,
      art: current.art,
    });
  }
  async function choose(append?: Composition) {
    if (publishing.current) return false;
    if (file && !append) {
      const replace = await new Promise<boolean>(resolve =>
        Alert.alert(
          'Remplacer le montage ?',
          'Votre montage actuel sera remplacé par la nouvelle vidéo.',
          [
            {
              text: 'Garder le montage',
              style: 'cancel',
              onPress: () => resolve(false),
            },
            {
              text: 'Remplacer',
              style: 'destructive',
              onPress: () => resolve(true),
            },
          ],
          { cancelable: true, onDismiss: () => resolve(false) },
        ),
      );
      if (!replace || !mounted.current) return false;
    }
    const imported: LocalClip[] = [];
    try {
      const fallback = () =>
        pick({ type: [types.video], allowMultiSelection: true });
      const picked: {
        uri: string;
        name: string | null;
        size: number | null;
      }[] = NativeModules.StudioMedia?.pickVideos
        ? await NativeModules.StudioMedia.pickVideos().catch(
            (error: { code: string }) => {
              if (error.code === 'UNAVAILABLE') return fallback();
              throw error;
            },
          )
        : await fallback();
      const previous = append ? clips : [];
      const limit = 536870912;
      if (!picked.length) return false;
      if (
        previous.length + picked.length > 10 ||
        picked.some(part => !part.size || part.size > limit)
      )
        throw new Error(
          'Le montage accepte jusqu’à 10 clips et 512 Mo au total.',
        );
      let total = previous.reduce((size, part) => size + part.size, 0);
      for (const [index, part] of picked.entries()) {
        const [copy] = await keepLocalCopy({
          files: [
            {
              uri: part.uri,
              fileName: `tala-upload-${Date.now()}-${index}.video`,
            },
          ],
          destination: 'cachesDirectory',
        });
        if (copy.status !== 'success')
          throw new Error('Impossible d’ouvrir cette vidéo.');
        const cachedPath = decodeURIComponent(
          copy.localUri.replace(/^file:\/\//, ''),
        );
        const path = await retainMedia(cachedPath);
        let item: StudioClip;
        try {
          item = await inspectClip(
            path,
            Number((await BlobUtil.fs.stat(path)).size),
          );
        } catch (error) {
          await removeCopy(path);
          throw error;
        }
        imported.push(item);
        cached.current.add(path);
        total += item.size;
        if (!Number.isFinite(item.size) || item.size <= 0 || total > limit)
          throw new Error('Le montage ne doit pas dépasser 512 Mo.');
      }
      if (!mounted.current) {
        await Promise.all(imported.map(part => removeCopy(part.path)));
        return false;
      }
      setClips([...previous, ...imported]);
      if (append) {
        selectClip(imported[0], append);
        return true;
      }
      await Promise.all([...cached.current].filter(path => !imported.some(part => part.path === path)).map(path => removeCopy(path)));
      projectHistory.current.reset();
      drafts.current.clear();
      for (const part of imported)
        drafts.current.set(part.path, {
          edit: part.edit,
          cover: 0,
          duration: part.duration,
          art: emptyArtwork(),
        });
      if (customCover) await removeCopy(customCover);
      setCustomCover(undefined);
      setChallengeId('');
      linkedChallenge.current = '';
      setTransition('cut');
      setTransitionDuration(undefined);
      setFile(imported[0]);
      setDescription('');
      setId('');
      setComposition(undefined);
      setOverlay(undefined);
      if (overlayFile.current) {
        releaseCapture(overlayFile.current);
        overlayFile.current = undefined;
      }
      setDuration(0);
      setPreviewError('');
      setCover(0);
      setEdit({ start: 0, end: 0, speed: 1, muted: false });
      setTitle(
        (picked[0].name?.replace(/\.[^.]+$/, '') || 'Mon histoire').slice(
          0,
          140,
        ),
      );
      setStep(1);
      return true;
    } catch (error) {
      await Promise.all(imported.map(part => removeCopy(part.path)));
      if (
        isErrorWithCode(error) &&
        error.code === errorCodes.OPERATION_CANCELED
      )
        return false;
      throw error;
    }
  }
  async function publish(previewOnly = false) {
    if (!file || !duration || previewError)
      throw new Error('Vérifiez d’abord la lecture de la vidéo.');
    if (!title.trim()) throw new Error('Ajoutez un titre à votre vidéo.');
    if (publishing.current) return false;
    publishing.current = true;
    controller.current = new AbortController();
    const signal = controller.current.signal;
    const segments = clips.map(part => {
      const { start, end, speed, muted } =
        part.path === file.path
          ? edit
          : drafts.current.get(part.path)?.edit || part.edit;
      return { start, end, speed, muted, bytes: part.size };
    });
    const totalBytes = clips.reduce((sum, part) => sum + part.size, 0);
    const totalDuration = projectDuration(segments, transition, transitionDuration);
    setProgress(0);
    setStatus('Envoi de votre vidéo…');
    try {
      let current = id
        ? ((await request('/videos/' + id)) as Upload)
        : ((await request('/videos', 'api', 'POST', {
            title: title.trim(),
            description,
            visibility,
            kind: totalDuration <= 180 ? 'short' : 'long',
            size: totalBytes,
            thumbnailTime: Math.max(
              0,
              Math.min(
                totalDuration - 0.05,
                sourceTime(
                  segments,
                  transition,
                  clips.findIndex(clip => clip.path === file.path),
                  cover,
                  transitionDuration,
                ),
              ),
            ),
            editRecipe: {
              ...(clips.length > 1
                ? {
                    clips: segments,
                    transition,
                    transitionDuration,
                    framing: edit.framing,
                    timedTexts: edit.timedTexts,
                    grading: edit.grading,
                    vfx: edit.vfx,
                  }
                : edit),
              overlay: !!overlay,
              ...(customCover ? { customCover: true } : {}),
            },
          })) as Upload);
      if (mounted.current) setId(current.id);
      if (owner && latestDraft.current)
        await saveDraft(owner, {
          ...latestDraft.current,
          serverId: current.id,
        });
      if (signal.aborted) throw new Error('Envoi suspendu.');
      if (['draft', 'uploading'].includes(current.status)) {
        for (let offset = current.uploadedBytes; offset < totalBytes; ) {
          if (signal.aborted)
            throw new Error(
              'Envoi suspendu. Votre brouillon reste dans Mes vidéos.',
            );
          const previousOffset = offset;
          if (!Number.isFinite(current.chunkBytes) || current.chunkBytes <= 0)
            throw new Error(
              'L’envoi ne peut pas reprendre. Réessayez depuis Mes vidéos.',
            );
          let local = offset;
          const part = clips.find(clip => {
            if (local < clip.size) return true;
            local -= clip.size;
            return false;
          });
          if (!part) throw new Error('Position d’envoi invalide.');
          current = (await uploadVideoBlock(
            current.id,
            part.path,
            local,
            Math.min(current.chunkBytes, part.size - local),
            signal,
            offset,
          )) as Upload;
          offset = current.uploadedBytes;
          if (
            !Number.isFinite(offset) ||
            offset <= previousOffset ||
            offset > totalBytes
          )
            throw new Error(
              'L’envoi a été interrompu. Reprenez la publication pour réessayer.',
            );
          if (mounted.current)
            setProgress(Math.floor((offset / totalBytes) * 100));
        }
        if (signal.aborted) throw new Error('Envoi suspendu.');
        if (overlay) await uploadVideoOverlay(current.id, overlay, signal);
        if (customCover)
          await uploadVideoOverlay(current.id, customCover, signal, 'cover');
        if (challengeId !== linkedChallenge.current) {
          await request(
            '/videos/' + current.id + '/discovery-links',
            'api',
            'PUT',
            { challengeId: challengeId || null },
          );
          linkedChallenge.current = challengeId;
        }
        if (signal.aborted) throw new Error('Envoi suspendu.');
        await request('/videos/' + current.id + '/complete', 'api', 'POST', {});
      } else if (current.status === 'failed')
        await request('/videos/' + current.id + '/retry', 'api', 'POST', {});
      if (mounted.current) {
        setProgress(100);
        setStatus('Montage et préparation en cours…');
      }
      const deadline = Date.now() + 15 * 60 * 1000;
      while (!signal.aborted && Date.now() < deadline) {
        current = (await request('/videos/' + current.id)) as Upload;
        if (signal.aborted) throw new Error('Envoi suspendu.');
        if (current.status === 'published') {
          if (signal.aborted) throw new Error('Envoi suspendu.');
          await reload();
          if (mounted.current && !signal.aborted) {
            await clearProject();
            posted(current.id);
          }
          return;
        }
        if (current.status === 'ready') {
          if (previewOnly) {
            const playback = (await request(
              '/videos/' + current.id + '/playback',
            )) as { url: string };
            if (mounted.current && !signal.aborted) setFinalPreview(playback);
            return false;
          }
          await request(
            '/videos/' + current.id + '/publish',
            'api',
            'POST',
            {},
          );
          if (signal.aborted) throw new Error('Envoi suspendu.');
          await reload();
          if (mounted.current && !signal.aborted) {
            await clearProject();
            posted(current.id);
          }
          return;
        }
        if (mounted.current)
          setStatus(
            (
              {
                queued: 'En attente du traitement…',
                analyzing: 'Analyse des médias…',
                optimizing: 'Encodage du montage…',
                transferring: 'Transfert vers la diffusion…',
                mux_processing: 'Préparation de la diffusion…',
              } as Record<string, string>
            )[current.status] || 'Préparation du montage…',
          );
        if (['failed', 'rejected', 'deleted'].includes(current.status))
          throw new Error(
            'La préparation n’a pas abouti. Retrouvez votre vidéo dans Mes vidéos pour vérifier son format ou réessayer.',
          );
        await new Promise<void>(resolve => setTimeout(resolve, 2000));
      }
      if (mounted.current) {
        await reload();
        throw new Error(
          'Votre brouillon est conservé dans Mes vidéos. Vous pourrez le publier après sa préparation.',
        );
      }
    } catch (error) {
      if (signal.aborted) {
        if (!mounted.current) return false;
        throw new Error(
          'Votre brouillon est conservé dans Mes vidéos. Vous pourrez reprendre sa préparation et sa publication.',
        );
      }
      throw error;
    } finally {
      publishing.current = false;
      if (mounted.current) {
        setProgress(null);
        setStatus('');
      }
    }
  }
  async function composed(result: Composition) {
    if (file) drafts.current.set(file.path, result);
    const cuts = clips.map(
      part => drafts.current.get(part.path)?.edit || part.edit,
    );
    if (
      cuts.some(
        cut =>
          !cut?.end ||
          (transitionOverlap(transition, transitionDuration) > 0 && clipDuration(cut) + .000001 < 2 * transitionOverlap(transition, transitionDuration)),
      )
    ) {
      if (result.overlay) releaseCapture(result.overlay);
      Alert.alert(
        'Vérifiez les séquences',
        'Ouvrez chaque clip. Réduisez la durée de transition ou rallongez les séquences.',
      );
      return;
    }
    const total = projectDuration(
      cuts.filter((cut): cut is ClipEdit => !!cut),
      transition,
      transitionDuration,
    );
    if (clips.length > 1 && transition !== 'cut' && transitionDuration !== undefined &&
        transitionDuration > transitionLimit(transition, cuts.map(cut => clipDuration(cut!))) + .000001) {
      if (result.overlay) releaseCapture(result.overlay);
      Alert.alert('Vérifiez la transition', 'Réduisez sa durée ou rallongez les séquences.');
      return;
    }
    if (result.edit.timedTexts?.some(layer => layer.end > total + 0.05)) {
      if (result.overlay) releaseCapture(result.overlay);
      Alert.alert(
        'Vérifiez les textes minutés',
        'La fin du texte doit se trouver dans le montage.',
      );
      return;
    }
    if (result.edit.vfx && result.edit.vfx.start + result.edit.vfx.duration > total + .05) {
      if (result.overlay) releaseCapture(result.overlay);
      Alert.alert('Vérifiez le VFX', 'Ajustez le début et la durée du VFX pour le garder dans le montage.');
      return;
    }
    if (result.overlay && owner) {
      try {
        const persistent =
          studioDirectory() + '/tala-upload-overlay-' + Date.now() + '.png';
        await BlobUtil.fs.cp(
          result.overlay.replace(/^file:\/\//, ''),
          persistent,
        );
        releaseCapture(result.overlay);
        result = { ...result, overlay: persistent };
      } catch {
        Alert.alert(
          'Sauvegarde impossible',
          'Le décor ne peut pas être enregistré. Gardez le montage ouvert et réessayez.',
        );
        return;
      }
    }
    setComposition(result);
    setEdit(result.edit);
    setCover(result.cover);
    setDuration(result.duration);
    setPreviewError('');
    if (overlayFile.current && overlayFile.current !== result.overlay) {
      if (overlayFile.current.startsWith(studioDirectory() + '/'))
        await BlobUtil.fs.unlink(overlayFile.current).catch(() => {});
      else releaseCapture(overlayFile.current);
    }
    overlayFile.current = result.overlay;
    setOverlay(result.overlay);
    setStep(2);
  }
  async function captured(
    source: string,
    effect: Artwork['effect'],
    others: string[] = [],
  ) {
    const imported: LocalClip[] = [];
    try {
      for (const [index, take] of [source, ...others].entries()) {
        await BlobUtil.fs.mkdir(studioDirectory()).catch(() => {});
        const path =
          studioDirectory() +
          '/tala-upload-' +
          Date.now() +
          '-' +
          index +
          '.mp4';
        const entry: LocalClip = {
          path,
          size: 0,
          duration: 0,
          width: 9,
          height: 16,
          thumbnails: [],
          edit: { ...emptyEdit },
        };
        imported.push(entry);
        cached.current.add(path);
        await BlobUtil.fs.cp(take.replace(/^file:\/\//, ''), path);
        Object.assign(
          entry,
          await inspectClip(path, Number((await BlobUtil.fs.stat(path)).size)),
        );
        if (
          !Number.isFinite(entry.size) ||
          entry.size <= 0 ||
          imported.reduce((sum, part) => sum + part.size, 0) > 536870912
        )
          throw new Error('Le montage ne doit pas dépasser 512 Mo.');
      }
      if (!mounted.current) throw new Error('Création interrompue.');
    } catch (error) {
      await Promise.all(imported.map(part => removeCopy(part.path)));
      throw error;
    }
    await Promise.all([...cached.current].filter(path => !imported.some(part => part.path === path)).map(path => removeCopy(path)));
    projectHistory.current.reset();
    drafts.current.clear();
    for (const part of imported)
      drafts.current.set(part.path, {
        edit: part.edit,
        cover: 0,
        duration: part.duration,
        art: { ...emptyArtwork(), effect },
      });
    if (customCover) await removeCopy(customCover);
    setCustomCover(undefined);
    setChallengeId('');
    linkedChallenge.current = '';
    setTransition('cut');
    setTransitionDuration(undefined);
    setClips(imported);
    setFile(imported[0]);
    setId('');
    setTitle('Mon moment');
    setDuration(0);
    setCover(0);
    setPreviewError('');
    setEdit({ start: 0, end: 0, speed: 1, muted: false });
    setComposition({
      edit: { start: 0, end: 0, speed: 1, muted: false },
      cover: 0,
      duration: 0,
      art: { ...emptyArtwork(), effect },
    });
    if (
      overlayFile.current &&
      !overlayFile.current.startsWith(studioDirectory())
    )
      releaseCapture(overlayFile.current);
    overlayFile.current = undefined;
    setOverlay(undefined);
    setStep(1);
  }
  return (
    <KeyboardAvoidingView
      style={[s.flex, { paddingBottom: keyboardInset }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          s.root,
          (step === 2 || step === 3) && { paddingTop: insets.top + 8 },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {step === 3 && file && (
          <View style={s.draftBanner}>
            <Text style={s.help}>
              {saveStatus || 'Votre montage est enregistré sur ce téléphone.'}
            </Text>
            <Text accessibilityRole="header" style={s.sectionTitle}>
              Votre montage vous attend
            </Text>
            <Button
              title={id ? 'Reprendre la publication' : 'Reprendre mon montage'}
              onPress={() => setStep(id ? 2 : 1)}
            />
            <Action
              secondary
              title="Importer une autre vidéo"
              work={async () => {
                if (!(await choose())) return false;
              }}
            />
            <Button
              secondary
              title="Supprimer le brouillon local"
              onPress={() =>
                Alert.alert(
                  'Supprimer ce montage ?',
                  'Les médias et réglages locaux seront retirés. Un envoi déjà créé reste dans Mes vidéos.',
                  [
                    { text: 'Annuler', style: 'cancel' },
                    {
                      text: 'Supprimer',
                      style: 'destructive',
                      onPress: () => {
                        clearProject().then(() => {
                          setFile(null);
                          setClips([]);
                          setComposition(undefined);
                          setId('');
                          setStep(0);
                        });
                      },
                    },
                  ],
                )
              }
            />
            <Button
              secondary
              title="Quitter la création"
              onPress={exitCreation}
            />
          </View>
        )}
        {!draftReady && (
          <ActivityIndicator
            color="#ffc64b"
            accessibilityLabel="Chargement du studio"
          />
        )}
        {draftReady && step === 0 && (
          <CaptureScreen
            close={exitCreation}
            gallery={choose}
            captured={captured}
            discard={discardTake}
          />
        )}
        {step === 1 && file && (
          <ClipComposer
            uri={'file://' + file.path}
            initial={composition}
            sequenceOptions={{
              revision: editorRevision,
              history: {
                canUndo: current => projectHistory.current.canUndo || projectHistory.current.differs(snapshot(current)),
                canRedo: current => projectHistory.current.canRedo && !projectHistory.current.differs(snapshot(current)),
                undo: current => {
                  checkpoint(current);
                  restoreProject(projectHistory.current.undo());
                },
                redo: current => {
                  checkpoint(current);
                  restoreProject(projectHistory.current.redo());
                },
              },
              count: clips.length,
              selected: clips.findIndex(part => part.path === file.path),
              ready: clips.map(
                part =>
                  !!(drafts.current.get(part.path)?.edit.end || part.edit.end),
              ),
              transition,
              transitionDuration,
              offset:
                projectTimeline(projectEdits, transition, transitionDuration)[
                  clips.findIndex(part => part.path === file.path)
                ]?.start || 0,
              clips: clips.map(clip => ({
                ...clip,
                edit: drafts.current.get(clip.path)?.edit || clip.edit,
              })),
              seekTo,
              change: checkpoint,
              setTransition: (value, current, seconds) => {
                checkpoint(current);
                setTransition(value);
                setTransitionDuration(seconds);
              },
              add: choose,
              select: (index, current, position) => {
                if (clips[index].path !== file.path)
                  selectClip(clips[index], current, position);
              },
              move: (index, delta, current) => {
                const next = [...clips],
                  to = index + delta;
                if (to < 0 || to >= next.length) return;
                checkpoint(current);
                const [moved] = next.splice(index, 1);
                next.splice(to, 0, moved);
                setClips(next);
              },
              remove: (index, current) => {
                checkpoint(current);
                const part = clips[index];
                const next = clips.filter(clip => clip.path !== part.path);
                if (!next.length) return;
                if (file.path === part.path)
                  selectClip(next[Math.min(index, next.length - 1)], current);
                drafts.current.delete(part.path);
                // Keep the private media while Undo can restore its clip.
                setClips(next);
                if (next.length === 1) setTransition('cut');
              },
            }}
            done={composed}
            cancel={value => {
              drafts.current.set(file.path, value);
              setComposition(value);
              setStep(3);
            }}
          />
        )}
        {step === 2 && (
          <>
            <View style={s.stepHeader}>
              <Text accessibilityRole="header" style={s.sectionTitle}>
                Derniers détails
              </Text>
              <Text style={s.help}>Montage terminé · Publication</Text>
            </View>
            <View style={s.review}>
              <View style={s.coverPreview}>
                {file && !finalPreview && (
                  <Video
                    ref={player}
                    source={{ uri: 'file://' + file.path }}
                    style={s.fill}
                    resizeMode="contain"
                    paused
                    muted
                    onLoad={() => player.current?.seek(cover)}
                  />
                )}
                {overlay && (
                  <Image
                    source={{
                      uri: overlay.startsWith('file:')
                        ? overlay
                        : 'file://' + overlay,
                    }}
                    style={s.fill}
                    resizeMode="contain"
                  />
                )}
                {customCover && (
                  <Image
                    source={{ uri: 'file://' + customCover }}
                    style={s.fill}
                    resizeMode="contain"
                    accessibilityLabel="Couverture personnalisée"
                  />
                )}
              </View>
              <View style={s.reviewCopy}>
                <Text style={s.sectionTitle}>Votre aperçu</Text>
                <Text style={s.help}>
                  {totalDuration.toFixed(2)} s · {clips.length} clip
                  {clips.length > 1 ? 's' : ''} ·{' '}
                  {edit.framing?.ratio || 'Original'}
                  {' · '}
                  {totalDuration <= 180 ? 'Short' : 'Vidéo longue'}
                </Text>
                {!busy && !id && (
                  <Button
                    secondary
                    title="Modifier le montage"
                    onPress={() => setStep(1)}
                  />
                )}
              </View>
            </View>
            <Field
              label="Titre"
              value={title}
              onChangeText={setTitle}
              maxLength={140}
              editable={!busy && !id}
            />
            <Field
              label="Votre légende"
              value={description}
              onChangeText={setDescription}
              multiline
              maxLength={5000}
              placeholder="Racontez votre moment… #tala"
              editable={!busy && !id}
            />
            <Text style={s.sectionTitle}>Qui peut regarder ?</Text>
            <View style={s.privacy}>
              {(['public', 'private', 'unlisted'] as const).map(value => (
                <Pressable
                  key={value}
                  disabled={busy || !!id}
                  accessibilityRole="button"
                  accessibilityLabel={
                    {
                      public: 'Tout le monde',
                      private: 'Moi uniquement',
                      unlisted: 'Par lien',
                    }[value]
                  }
                  accessibilityState={{ selected: visibility === value }}
                  style={[s.chip, visibility === value && s.chipSelected]}
                  onPress={() => setVisibility(value)}
                >
                  <Text style={s.chipText}>
                    {
                      {
                        public: 'Tout le monde',
                        private: 'Moi uniquement',
                        unlisted: 'Par lien',
                      }[value]
                    }
                  </Text>
                </Pressable>
              ))}
            </View>
            {!busy && !id && (
              <>
                <Action
                  title="Choisir une couverture personnalisée"
                  secondary
                  work={async () => {
                    const selectedCover = await pickCover();
                    if (!selectedCover) return false;
                    const path = await retainMedia(selectedCover);
                    if (!mounted.current || publishing.current) {
                      await removeCopy(path);
                      return false;
                    }
                    if (customCover) await removeCopy(customCover);
                    cached.current.add(path);
                    setCustomCover(path);
                    return false;
                  }}
                />
                {customCover && (
                  <Button
                    title="Utiliser une image de la vidéo"
                    secondary
                    onPress={() => {
                      void removeCopy(customCover);
                      setCustomCover(undefined);
                    }}
                  />
                )}
              </>
            )}
            <ChallengePicker
              value={challengeId}
              change={setChallengeId}
              disabled={busy || !!id}
            />
            {busy && (
              <View
                accessibilityLiveRegion="polite"
                accessibilityRole="progressbar"
                accessibilityValue={{
                  min: 0,
                  max: 100,
                  ...(progress !== 100 ? { now: progress || 0 } : {}),
                  text: status,
                }}
              >
                <Text style={s.status}>
                  {status}
                  {progress !== 100 ? ' ' + progress + ' %' : ''}
                </Text>
                <View style={s.progressTrack}>
                  <View
                    style={[
                      s.progressFill,
                      { width: ((progress || 0) + '%') as `${number}%` },
                    ]}
                  />
                </View>
                <Button
                  secondary
                  title="Continuer plus tard"
                  onPress={() => controller.current?.abort()}
                />
              </View>
            )}
            {finalPreview && (
              <View style={s.encoded}>
                <Text style={s.sectionTitle}>Aperçu encodé</Text>
                <Video
                  source={{ uri: finalPreview.url }}
                  controls
                  resizeMode="contain"
                  style={s.encodedVideo}
                />
                <Text style={s.help}>
                  Ce fichier inclut les transitions et les calques traités par
                  le serveur.
                </Text>
              </View>
            )}
            {!busy && (
              <Action
                secondary
                title={id ? 'Revoir l’export encodé' : 'Prévisualiser l’export'}
                work={() => publish(true)}
              />
            )}
            {!busy && !!id && (
              <Action
                secondary
                title="Choisir une autre vidéo"
                work={async () => {
                  if (!(await choose())) return false;
                }}
              />
            )}
          </>
        )}
      </ScrollView>
      {step === 2 && (
        <View
          style={[
            s.publishFooter,
            {
              paddingBottom: keyboardInset
                ? 12
                : Math.max(12, insets.bottom),
            },
          ]}
        >
          <Action
            title={
              id
                ? 'Reprendre la publication'
                : visibility === 'private'
                ? 'Enregistrer ma vidéo privée'
                : 'Publier ma vidéo'
            }
            work={() => publish()}
          />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
const s = StyleSheet.create({
  flex: { flex: 1 },
  publishFooter: {
    padding: 12,
    borderTopWidth: 1,
    borderColor: '#33353b',
    backgroundColor: '#101114',
  },
  encoded: { gap: 8 },
  encodedVideo: {
    width: '100%',
    height: 280,
    backgroundColor: '#08090b',
    borderRadius: 16,
  },
  root: { gap: 16, paddingBottom: 24 },
  draftBanner: {
    padding: 16,
    gap: 12,
    borderRadius: 16,
    backgroundColor: '#242629',
  },
  stepHeader: { gap: 4, paddingVertical: 8 },
  import: {
    minHeight: 300,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 22,
    padding: 24,
    borderWidth: 1,
    borderColor: '#38342f',
    borderRadius: 22,
    backgroundColor: '#17191b',
  },
  importTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#fff',
    textAlign: 'center',
    letterSpacing: -0.8,
  },
  help: { fontSize: 13, lineHeight: 20, color: '#aaa6a1' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  review: { flexDirection: 'row', gap: 20, alignItems: 'center' },
  coverPreview: {
    width: 102,
    height: 150,
    backgroundColor: '#08090a',
    borderRadius: 16,
    overflow: 'hidden',
  },
  reviewCopy: { flex: 1, gap: 12 },
  sectionTitle: { color: '#fff', fontSize: 19, fontWeight: '700' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#494a4e',
    borderRadius: 14,
  },
  chipSelected: { borderColor: '#ffc64b', backgroundColor: '#30271c' },
  chipText: { color: '#fff', fontSize: 12 },
  privacy: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  status: { color: '#ffc64b', fontSize: 14, marginBottom: 12 },
  progressTrack: {
    height: 4,
    backgroundColor: '#303236',
    borderRadius: 2,
    marginBottom: 18,
  },
  progressFill: { height: 4, backgroundColor: '#ffc64b', borderRadius: 2 },
});
