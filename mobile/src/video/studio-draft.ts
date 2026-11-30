import BlobUtil from 'react-native-blob-util';
import { NativeModules } from 'react-native';
import type { Composition } from './ClipComposer';
import type { StudioClip } from './studio-project';
import { transitionCatalog, type Transition } from './editing';

export type StudioDraft = {
  version: 1;
  clips: StudioClip[];
  selected: number;
  composition?: Composition;
  transition: Transition;
  transitionDuration?: number;
  title: string;
  description: string;
  visibility: 'private' | 'public' | 'unlisted';
  customCover?: string;
  challengeId: string;
  serverId: string;
  overlay?: string;
  /** Private files retained for session Undo; reclaimed with this draft. */
  retainedPaths?: string[];
  covers?: Record<string, number>;
};
export const studioDirectory = () =>
  BlobUtil.fs.dirs.DocumentDir + '/tala-studio';
async function ensureDirectory() {
  if (!(await BlobUtil.fs.exists(studioDirectory())))
    await BlobUtil.fs.mkdir(studioDirectory());
}
let pending: Promise<unknown> = Promise.resolve();
export async function inspectClip(
  path: string,
  size: number,
): Promise<StudioClip> {
  const metadata = NativeModules.StudioMedia
    ? await NativeModules.StudioMedia.inspect(path)
    : { duration: 0, width: 0, height: 0, thumbnails: [] };
  return {
    path,
    size,
    ...metadata,
    edit: { start: 0, end: metadata.duration, speed: 1, muted: false },
  };
}
export async function retainMedia(path: string) {
  const directory = studioDirectory();
  await ensureDirectory();
  const target = directory + '/' + path.split('/').at(-1);
  await BlobUtil.fs.mv(path, target);
  return target;
}
const manifest = (owner: string) =>
  studioDirectory() + '/draft-' + owner.replace(/[^a-zA-Z0-9-]/g, '') + '.json';
export function saveDraft(owner: string, value: StudioDraft) {
  const write = async () => {
    await ensureDirectory();
    const file = manifest(owner),
      temp = file + '.tmp';
    if (NativeModules.StudioMedia?.writeDraft) {
      await NativeModules.StudioMedia.writeDraft(file, JSON.stringify(value));
      return;
    }
    await BlobUtil.fs.writeFile(temp, JSON.stringify(value), 'utf8');
    await BlobUtil.fs.mv(temp, file);
  };
  const result = pending.then(write, write);
  pending = result.catch(() => {});
  return result;
}
export function deleteDraft(owner: string) {
  const result = pending.then(() =>
    BlobUtil.fs.unlink(manifest(owner)).catch(() => {}),
  );
  pending = result.catch(() => {});
  return result;
}
export async function loadDraft(owner: string): Promise<StudioDraft | null> {
  try {
    const value = JSON.parse(
      await BlobUtil.fs.readFile(manifest(owner), 'utf8'),
    ) as StudioDraft;
    if (
      value.version !== 1 ||
      !Array.isArray(value.clips) ||
      !value.clips.length ||
      value.clips.length > 10 ||
      !transitionCatalog.some(entry => entry.id === value.transition)
    )
      return null;
    if (value.transitionDuration !== undefined &&
        (!Number.isFinite(value.transitionDuration) || value.transitionDuration < .1 || value.transitionDuration > 3)) return null;
    for (const clip of value.clips) {
      if (
        !clip.path.startsWith(studioDirectory() + '/') ||
        !(await BlobUtil.fs.exists(clip.path)) ||
        !Number.isFinite(clip.duration) ||
        clip.edit.start < 0 ||
        clip.edit.end > clip.duration ||
        clip.edit.end - clip.edit.start < 0.25 ||
        ![0.5, 1, 1.5, 2].includes(clip.edit.speed)
      )
        return null;
      // Cache eviction is normal; regenerate only on restore, never on a timeline gesture.
      const metadata = await inspectClip(clip.path, clip.size);
      clip.thumbnails = metadata.thumbnails;
    }
    value.retainedPaths = Array.isArray(value.retainedPaths)
      ? value.retainedPaths.filter(path => typeof path === 'string' &&
          path.startsWith(studioDirectory() + '/tala-upload-') &&
          !path.slice(studioDirectory().length + 1).includes('/') && !path.includes('..'))
      : [];
    return value;
  } catch {
    return null;
  }
}
