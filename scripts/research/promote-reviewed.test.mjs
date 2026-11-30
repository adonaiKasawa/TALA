import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { promoteReviewed } from './promote-reviewed.mjs';

// Artificial metadata and JPEG signatures stay in a checked temporary directory.
const rawEvent = id => ({
  id, timestamp: '2026-11-11T10:00:00.000Z', application: 'CapCut', version: 'test-fixture',
  screen: 'Écran de test', category: 'timeline', subcategory: '', featureId: 'TEST-TIMELINE', featureName: 'Test', action: 'tap', control: 'Test',
  value: { actualParameter: 1, visible: ['PRIVATE-FIXTURE'], nested: { rawBefore: 'PRIVATE-FIXTURE' } }, initialState: null, finalState: null, result: null,
  screenshots: { before: null, after: null, variants: [] }, video: null, durationMs: null, availability: 'unknown', error: null, verification: 'opened',
  rawBefore: 'PRIVATE-FIXTURE.png', rawAfter: 'PRIVATE-FIXTURE.png', visible: ['PRIVATE-FIXTURE'], notInSchema: 'PRIVATE-FIXTURE',
});
const reviewed = id => ({ id, verification: 'tested', initialState: 'Avant observé dans le test', finalState: 'Après observé dans le test', result: 'Réaction de test', screenshots: { before: `screenshots/${id}-BEFORE.jpg`, after: `screenshots/${id}-AFTER.jpg` } });

function setup(run) {
  const temp = mkdtempSync(join(tmpdir(), 'tala-promote-test-'));
  const root = join(temp, 'docs'), rawRoot = join(temp, 'raw'), reviewPath = join(temp, 'review.json');
  mkdirSync(join(root, 'screenshots'), { recursive: true }); mkdirSync(rawRoot);
  const events = [rawEvent('TEST-001'), rawEvent('TEST-002')];
  writeFileSync(join(rawRoot, 'index.jsonl'), events.map(event => JSON.stringify(event)).join('\n') + '\n');
  const jpeg = (id, suffix) => writeFileSync(join(root, 'screenshots', `${id}-${suffix}.jpg`), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  for (const id of ['TEST-001', 'TEST-002']) for (const suffix of ['BEFORE', 'AFTER']) jpeg(id, suffix);
  const review = entries => writeFileSync(reviewPath, JSON.stringify({ entries }));
  const importReview = options => promoteReviewed({ root, rawRoot, reviewPath, ...options });
  const journal = join(root, 'action-logs/actions.jsonl');
  try { run({ root, rawRoot, reviewPath, review, importReview, journal, events }); }
  finally {
    assert.equal(dirname(resolve(temp)), resolve(tmpdir())); assert.ok(basename(temp).startsWith('tala-promote-test-'));
    rmSync(temp, { recursive: true, force: true });
  }
}

test('ne promeut que les IDs explicitement relus, sans données privées ni images brutes', () => setup(({ review, importReview, journal }) => {
  review([reviewed('TEST-001')]);
  const result = importReview();
  assert.deepEqual(result.appended, ['TEST-001']);
  const raw = readFileSync(journal, 'utf8'), event = JSON.parse(raw.trim());
  assert.doesNotMatch(raw, /PRIVATE-FIXTURE|rawBefore|rawAfter|visible|notInSchema/);
  assert.equal(event.subcategory, null);
  assert.equal(event.family, 'timeline');
  assert.equal(event.value.actualParameter, 1);
  assert.equal(event.verification, 'tested');
  assert.match(event.screenshots.before, /^screenshots\//);
}));

test('est idempotent et n’écrase jamais une observation existante', () => setup(({ review, importReview, journal }) => {
  review([reviewed('TEST-001')]); importReview();
  const before = readFileSync(journal, 'utf8');
  review([{ ...reviewed('TEST-001'), result: 'Révision qui ne doit pas écraser la ligne' }, reviewed('TEST-002')]);
  const result = importReview();
  assert.deepEqual(result.skippedExisting, ['TEST-001']);
  assert.deepEqual(result.appended, ['TEST-002']);
  assert.ok(readFileSync(journal, 'utf8').startsWith(before));
}));

test('accepte des PNG natifs approuvés sans en modifier les octets', () => setup(({ root, review, importReview, journal }) => {
  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const screenshots = { before: 'screenshots/TEST-001-BEFORE.png', after: 'screenshots/TEST-001-AFTER.png' };
  for (const file of Object.values(screenshots)) writeFileSync(join(root, file), bytes);
  review([{ ...reviewed('TEST-001'), screenshots }]);
  importReview();
  const event = JSON.parse(readFileSync(journal, 'utf8').trim());
  assert.deepEqual(event.screenshots.before, screenshots.before);
  for (const file of Object.values(screenshots)) assert.deepEqual(readFileSync(join(root, file)), bytes);
}));

test('ne publie pas un lot partiellement valide et refuse les IDs absents ou répétés', () => setup(({ review, importReview, journal }) => {
  review([reviewed('TEST-001'), { ...reviewed('TEST-002'), result: null }]);
  assert.throws(importReview, /annoté explicitement/); assert.equal(existsSync(journal), false);
  review([reviewed('MISSING')]); assert.throws(importReview, /absente de l’index/);
  review([reviewed('TEST-001'), reviewed('TEST-001')]); assert.throws(importReview, /répété/);
}));

test('refuse les formats non approuvés, les preuves absentes et les chemins extérieurs', () => setup(({ root, review, importReview }) => {
  const entry = reviewed('TEST-001');
  writeFileSync(join(root, 'screenshots/private.gif'), 'test raw');
  review([{ ...entry, screenshots: { ...entry.screenshots, before: 'screenshots/private.gif' } }]); assert.throws(importReview, /PNG ou JPEG/);
  review([{ ...entry, screenshots: { ...entry.screenshots, before: 'screenshots/missing.jpg' } }]); assert.throws(importReview, /absent/);
  review([{ ...entry, screenshots: { ...entry.screenshots, before: '../private.jpg' } }]); assert.throws(importReview, /sous screenshots/);
}));

test('dry-run valide sans écrire et refuse une famille inventée', () => setup(({ review, importReview, journal }) => {
  review([{ ...reviewed('TEST-001'), family: 'transform' }]);
  const result = importReview({ dryRun: true });
  assert.deepEqual(result.ready, ['TEST-001']); assert.equal(existsSync(journal), false);
  review([{ ...reviewed('TEST-001'), family: 'invented-family' }]); assert.throws(importReview, /famille inconnue/);
}));

test('une identité source ne peut être réattribuée et une preuve d’export doit être explicite', () => setup(({ review, importReview }) => {
  review([{ ...reviewed('TEST-001'), application: 'TikTok' }]); assert.throws(importReview, /diffère de l’action source/);
  review([{ ...reviewed('TEST-001'), verification: 'export-verified' }]); assert.throws(importReview, /exportProof/);
}));
