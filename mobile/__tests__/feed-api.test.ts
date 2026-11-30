import { feedRequest } from '../src/feed/api';
import { ClientError, request } from '../src/services/session';

jest.mock('../src/services/session', () => ({
  request: jest.fn(),
  ClientError: class extends Error {
    readonly status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
}));

const publicFeed = '/feed?kind=short&mode=latest';
const page = { items: [], nextCursor: null };
let fetchMock: jest.SpyInstance;

beforeEach(() => {
  jest.mocked(request).mockReset();
  fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => page,
  } as Response);
});

afterEach(() => fetchMock.mockRestore());

test('un invité ouvre le fil sans requête authentifiée', async () => {
  await expect(feedRequest(false, publicFeed)).resolves.toEqual(page);
  expect(request).not.toHaveBeenCalled();
});

test('une session refusée ne bloque pas le fil ou la lecture publique', async () => {
  jest.mocked(request).mockRejectedValue(new ClientError('Session expirée', 401));
  for (const path of [publicFeed, '/videos/video-id/playback']) {
    await expect(feedRequest(true, path)).resolves.toEqual(page);
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining('/api/v1' + path),
      { signal: expect.anything() },
    );
  }
});

test('les lectures privées et les écritures ne basculent pas en invité', async () => {
  const expired = new ClientError('Session expirée', 401);
  jest.mocked(request).mockRejectedValue(expired);
  for (const path of ['/feed?mode=saved', '/feed?mode=following', '/me/history']) {
    await expect(feedRequest(true, path)).rejects.toBe(expired);
  }
  await expect(
    feedRequest(true, '/videos/video-id/comments', 'POST', { text: 'Bonjour' }),
  ).rejects.toBe(expired);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('un refus d’accès reste visible', async () => {
  const forbidden = new ClientError('Accès refusé', 403);
  jest.mocked(request).mockRejectedValue(forbidden);
  await expect(feedRequest(true, publicFeed)).rejects.toBe(forbidden);
  expect(fetchMock).not.toHaveBeenCalled();
});
