import { useCallback, useEffect, useRef, useState } from 'react';
import { feedRequest, type FeedPage } from '../feed/api';
import type { GridItem } from '../screens/VideoGrid';

// Each video format has its own signed cursor; never reuse it for another feed.
export function useProfilePosts(username: string, signedIn: boolean) {
  const [extra, setExtra] = useState<GridItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);
  const cursors = useRef<{ short?: string | null; long?: string | null }>({});
  const generation = useRef(0);
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  const reset = useCallback(() => {
    generation.current++;
    cursors.current = {};
    setExtra([]);
    setFinished(false);
    setBusy(false);
    setError('');
  }, []);
  useEffect(() => {
    reset();
    return invalidate;
  }, [username, signedIn, reset, invalidate]);
  async function more() {
    if (busy || finished) return;
    const version = generation.current;
    setBusy(true);
    setError('');
    try {
      const kinds = (['short', 'long'] as const).filter(
        kind => cursors.current[kind] !== null,
      );
      const pages = await Promise.all(
        kinds.map(async kind => {
          const params = new URLSearchParams({
            creator: username,
            kind,
            limit: '20',
          });
          const cursor = cursors.current[kind];
          if (cursor) params.set('cursor', cursor);
          return {
            kind,
            page: await feedRequest<FeedPage>(
              signedIn,
              '/feed?' + params.toString(),
            ),
          };
        }),
      );
      if (version !== generation.current) return;
      pages.forEach(({ kind, page }) => {
        cursors.current[kind] = page.nextCursor;
      });
      setExtra(current => {
        const unique = new Map(current.map(item => [item.id, item]));
        pages.forEach(({ page }) =>
          page.items.forEach(item => unique.set(item.id, item)),
        );
        return [...unique.values()];
      });
      setFinished(
        cursors.current.short === null && cursors.current.long === null,
      );
    } catch (failure) {
      if (version === generation.current) setError((failure as Error).message);
    } finally {
      if (version === generation.current) setBusy(false);
    }
  }
  return { extra, more, busy, error, finished };
}
