import { clipDuration, type ClipEdit, type Transition } from './editing';

export type StudioClip = {
  path: string;
  size: number;
  duration: number;
  width: number;
  height: number;
  thumbnails: string[];
  edit: ClipEdit;
};
export type TimelineSegment = {
  index: number;
  start: number;
  end: number;
  duration: number;
};
export const dissolveSeconds = 0.25;

/** All times are output seconds; trim bounds remain source seconds. */
export function projectTimeline(edits: ClipEdit[], transition: Transition) {
  let end = 0;
  return edits.map((edit, index): TimelineSegment => {
    const duration = Math.max(0, clipDuration(edit));
    const start =
      end - (index && transition === 'dissolve' ? dissolveSeconds : 0);
    end = start + duration;
    return { index, start, end, duration };
  });
}
export function projectDuration(edits: ClipEdit[], transition: Transition) {
  return projectTimeline(edits, transition).at(-1)?.end || 0;
}
export function locateTime(
  edits: ClipEdit[],
  transition: Transition,
  seconds: number,
) {
  const timeline = projectTimeline(edits, transition);
  const last = timeline.at(-1);
  if (!last) return { index: 0, source: 0, time: 0 };
  const time = Math.max(0, Math.min(seconds, last.end - 0.001));
  // During a dissolve the incoming clip owns the global playhead.
  const part =
    [...timeline].reverse().find(segment => time >= segment.start) ||
    timeline[0];
  const edit = edits[part.index];
  return {
    index: part.index,
    source: edit.start + (time - part.start) * edit.speed,
    time,
  };
}
export function sourceTime(
  edits: ClipEdit[],
  transition: Transition,
  index: number,
  source: number,
) {
  const part = projectTimeline(edits, transition)[index];
  return part
    ? part.start +
        Math.max(
          0,
          Math.min(
            part.duration,
            (source - edits[index].start) / edits[index].speed,
          ),
        )
    : 0;
}
