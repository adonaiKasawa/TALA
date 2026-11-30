import type { Composition } from './ClipComposer';
import type { StudioClip } from './studio-project';
import type { Transition } from './editing';

/** Media paths reference private files. History never copies video buffers. */
export type ProjectSnapshot = {
  clips: StudioClip[];
  selected: string;
  compositions: Record<string, Composition>;
  transition: Transition;
  transitionDuration?: number;
};

function recipeKey(snapshot: ProjectSnapshot) {
  return JSON.stringify({
    transition: snapshot.transition,
    transitionDuration: snapshot.transitionDuration,
    clips: snapshot.clips.map(clip => ({
      path: clip.path,
      ...snapshot.compositions[clip.path],
      duration: undefined,
      // Encoded decoration is a derived cache, not a project command.
      overlay: undefined,
    })),
  }, (_key, value) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
    : value);
}

/** Bounded metadata history. Selection/seek do not create commands. */
export class ProjectHistory {
  private past: ProjectSnapshot[] = [];
  private future: ProjectSnapshot[] = [];
  private present: ProjectSnapshot | null = null;
  private group = '';
  private changedAt = 0;

  reset(snapshot: ProjectSnapshot | null = null) {
    this.past = [];
    this.future = [];
    this.present = snapshot;
    this.group = '';
  }

  differs(snapshot: ProjectSnapshot) {
    return !!this.present && recipeKey(snapshot) !== recipeKey(this.present);
  }

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }

  record(snapshot: ProjectSnapshot, group = '', now = Date.now()) {
    if (!this.present) { this.present = snapshot; return; }
    if (!this.differs(snapshot)) {
      this.present = snapshot;
      if (!group) this.group = '';
      return;
    }
    // Duration discovery is metadata, not an edit to undo back to an invalid clip.
    if (this.present.clips.some(clip => !this.present!.compositions[clip.path]?.edit.end)) {
      this.present = snapshot;
      return;
    }
    // Adjacent speed/mute/text clicks are separate commands even in the same clip.
    const changes = snapshot.clips.flatMap(clip => {
      const before = this.present?.compositions[clip.path];
      const after = snapshot.compositions[clip.path];
      if (!before || !after) return ['structure'];
      return [
        ...Object.keys(after.edit).filter(key => JSON.stringify(before.edit[key as keyof typeof before.edit]) !== JSON.stringify(after.edit[key as keyof typeof after.edit])).map(key => clip.path + ':edit:' + key),
        ...(['art', 'cover'] as const).filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key])).map(key => clip.path + ':' + key),
      ];
    }).join('|');
    const commandGroup = group ? group + ':' + changes : '';
    if (!commandGroup || commandGroup !== this.group || now - this.changedAt > 400) {
      this.past = [...this.past.slice(-39), this.present];
    }
    this.present = snapshot;
    this.future = [];
    this.group = commandGroup;
    this.changedAt = now;
  }

  undo() {
    const previous = this.past.pop();
    if (!previous || !this.present) return null;
    this.future.push(this.present);
    this.present = previous;
    this.group = '';
    return previous;
  }

  redo() {
    const next = this.future.pop();
    if (!next || !this.present) return null;
    this.past.push(this.present);
    this.present = next;
    this.group = '';
    return next;
  }
}
