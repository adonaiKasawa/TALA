import { creatorQuery, periodQuery, range } from './creator.schema.js';
import { utcDay } from './metrics.js';
describe('fenêtres créateur', () => {
  it('utilise les jours UTC et inclut le jour courant dans les sept jours', () => {
    const now = new Date('2026-11-20T00:15:00+01:00');
    expect(utcDay(now).toISOString()).toBe('2026-11-19T00:00:00.000Z');
    expect(range(7, now).start.toISOString()).toBe('2026-11-13T00:00:00.000Z');
    expect(
      range(28, new Date('2026-01-01T12:00:00Z')).start.toISOString(),
    ).toBe('2025-12-05T00:00:00.000Z');
  });
  it('borne périodes et recherche, et refuse un identifiant de propriétaire fourni par le client', () => {
    expect(periodQuery.parse({}).days).toBe('28');
    expect(periodQuery.safeParse({ days: '365' }).success).toBe(false);
    expect(creatorQuery.safeParse({ q: 'x'.repeat(81) }).success).toBe(false);
    expect(creatorQuery.safeParse({ creatorId: 'other' }).success).toBe(false);
  });
});
