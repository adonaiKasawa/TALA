import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename, dirname, resolve } from 'node:path';
import { validateRecord, featureInventory, coverage, readActions, generate } from './catalog-lib.mjs';

// Synthetic fixtures exist only in this test module, never in the research journal.
const fixture = (overrides = {}) => ({
  id: 'TEST-OBS-001', timestamp: '2026-11-11T10:00:00.000Z', application: 'CapCut', version: 'test-fixture',
  screen: 'Écran synthétique', category: 'Transitions', subcategory: 'Test', family: 'transitions',
  featureId: 'TEST-TRANSITION-001', featureName: 'Transition de test', action: 'Ouvrir', control: 'Test', value: null,
  initialState: 'État initial fictif', finalState: 'État final fictif', result: 'Résultat de test',
  screenshots: { before: 'screenshots/before.png', after: 'screenshots/after.png', variants: [] },
  video: null, durationMs: null, availability: 'unknown', error: null, verification: 'opened', ...overrides,
});

test('un élément identifié ne devient pas testé par la présence de plusieurs captures', () => {
  const features = featureInventory([fixture({ verification: 'identified' })]);
  const row = coverage(features)[0];
  assert.equal(row.identified, 1);
  assert.equal(row.inspected, 0);
  assert.equal(row.tested, 0);
  assert.equal(row.documented, 1);
  assert.equal(row.testedPercentOfIdentified, 0);
});

test('déduplication par application, version, environnement et ID, sans fusionner deux versions', () => {
  const features = featureInventory([fixture(), fixture({ id: 'TEST-OBS-002', verification: 'tested' }), fixture({ id: 'TEST-OBS-003', version: 'another-fixture' })]);
  assert.equal(features.length, 2);
  assert.equal(features[0].events.length, 2);
  assert.equal(features[0].tested, true);
});

test('100 % des éléments identifiés ne clôt pas un catalogue dynamique', () => {
  const row = coverage(featureInventory([fixture({ verification: 'tested', catalog: { id: 'dynamic-fixture', dynamic: true, exhausted: true } })]))[0];
  assert.equal(row.testedPercentOfIdentified, 100);
  assert.equal(row.catalogEndVerified, false);
  assert.equal(row.completeWithinObservedScope, false);
});

test('un export ne peut pas être déclaré vérifié sans preuve de sortie', () => {
  const invalid = validateRecord(fixture({ verification: 'export-verified' }), { checkFiles: false });
  assert.ok(invalid.errors.some(error => error.includes('exportProof')));
  assert.equal(validateRecord(fixture({ verification: 'export-verified', exportProof: 'metadata/export-fixture.json' }), { checkFiles: false }).errors.length, 0);
});

test('un essai nécessite avant/après ou une vidéo, et une preuve ne peut sortir du dossier', () => {
  const noBefore = fixture({ verification: 'tested', screenshots: { before: null, after: 'screenshots/after.png', variants: [] } });
  assert.ok(validateRecord(noBefore, { checkFiles: false }).errors.some(error => error.includes('avant ET après')));
  const escaped = fixture({ screenshots: { before: null, after: '../private.png', variants: [] } });
  assert.ok(validateRecord(escaped, { root: '/research', checkFiles: false }).errors.some(error => error.includes('extérieur')));
});

test('génération traçable et rejet des lignes invalides sans inventer de catalogue', () => {
  const root = mkdtempSync(join(tmpdir(), 'tala-catalog-test-'));
  try {
    mkdirSync(join(root, 'screenshots'));
    writeFileSync(join(root, 'screenshots/before.png'), 'synthetic fixture');
    writeFileSync(join(root, 'screenshots/after.png'), 'synthetic fixture');
    mkdirSync(join(root, 'action-logs'));
    const source = join(root, 'action-logs/actions.jsonl');
    writeFileSync(source, JSON.stringify(fixture()) + '\n');
    const result = generate(root, source);
    assert.equal(result.errors.length, 0);
    assert.equal(result.summary.actions, 1);
    assert.match(readFileSync(join(root, 'transitions.md'), 'utf8'), /TEST-TRANSITION-001/);
    assert.match(readFileSync(join(root, 'beauty-filters.md'), 'utf8'), /Aucune observation/);
    assert.equal(result.summary.coverage[0].tested, 0);
    writeFileSync(source, JSON.stringify(fixture()) + '\n{broken\n');
    assert.equal(readActions(source, { root }).errors.length, 1);
    assert.equal(generate(root, source).summary, undefined);
  } finally {
    assert.equal(dirname(resolve(root)), resolve(tmpdir()));
    assert.ok(basename(root).startsWith('tala-catalog-test-'));
    rmSync(root, { recursive: true, force: true });
  }
});
