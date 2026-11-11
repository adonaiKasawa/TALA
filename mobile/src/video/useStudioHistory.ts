import { useEffect, useMemo, useRef, useState } from 'react';
import type { Artwork } from './artwork';
import type { ClipEdit } from './editing';
type Snapshot = { edit: ClipEdit; art: Artwork; cover: number };

/** Gesture bursts are one checkpoint. Metadata, playback and zoom are excluded. */
export function useStudioHistory(
  uri: string,
  snapshot: Snapshot,
  apply: (value: Snapshot) => void,
) {
  const history = useRef<{
    uri: string;
    past: Snapshot[];
    present: Snapshot;
    future: Snapshot[];
  }>({ uri, past: [], present: snapshot, future: [] });
  const [revision, setRevision] = useState(0);
  const { edit, art, cover } = snapshot;
  const key = useMemo(
    () => JSON.stringify({ edit, art, cover }),
    [edit, art, cover],
  );
  useEffect(() => {
    const timer = setTimeout(() => {
      const h = history.current;
      if (h.uri !== uri) {
        history.current = { uri, past: [], present: snapshot, future: [] };
        setRevision(v => v + 1);
        return;
      }
      if (JSON.stringify(h.present) === key) return;
      // Initial duration discovery is not a user edit.
      if (h.present.edit.end === 0) h.present = snapshot;
      else {
        h.past = [...h.past.slice(-11), h.present];
        h.present = snapshot;
        h.future = [];
      }
      setRevision(v => v + 1);
    }, 280);
    return () => clearTimeout(timer);
    // Snapshots are immutable. The serialized recipe groups a continuous gesture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri, key]);
  const h = history.current;
  return {
    revision,
    canUndo: h.uri === uri && h.past.length > 0,
    canRedo: h.uri === uri && h.future.length > 0,
    undo() {
      const previous = h.past.pop();
      if (!previous) return;
      h.future.push(h.present);
      h.present = previous;
      apply(previous);
      setRevision(v => v + 1);
    },
    redo() {
      const next = h.future.pop();
      if (!next) return;
      h.past.push(h.present);
      h.present = next;
      apply(next);
      setRevision(v => v + 1);
    },
  };
}
