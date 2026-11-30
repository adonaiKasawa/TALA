import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, extname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { families, readActions, validateRecord } from './catalog-lib.mjs';

const schemaFields = [
  'id', 'timestamp', 'application', 'version', 'environmentId', 'screen', 'category', 'subcategory',
  'family', 'featureId', 'featureName', 'action', 'control', 'value', 'initialState', 'finalState',
  'result', 'screenshots', 'video', 'durationMs', 'measurementMethod', 'availability', 'error',
  'verification', 'exportProof', 'evidenceFiles', 'catalog',
];
const privateKeys = new Set(['visible', 'rawBefore', 'rawAfter']);
const immutableFields = ['id', 'timestamp', 'application', 'version'];

function omitPrivate(value) {
  if (Array.isArray(value)) return value.map(omitPrivate);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !privateKeys.has(key)).map(([key, item]) => [key, omitPrivate(item)]));
}
function schemaOnly(value) {
  return Object.fromEntries(schemaFields.filter(key => Object.hasOwn(value, key)).map(key => [key, omitPrivate(value[key])]));
}
function within(root, target) {
  const path = relative(root, target);
  return path !== '..' && !path.startsWith('../') && !path.startsWith('..\\') && !isAbsolute(path);
}
function assertReviewedImage(root, path, id) {
  if (typeof path !== 'string' || !path.trim() || isAbsolute(path) || /^[a-z]:/i.test(path) || path.includes('://')) throw Error(`${id} : chemin d’image relatif requis`);
  const directory = resolve(root, 'screenshots'), target = resolve(root, path);
  if (!within(directory, target)) throw Error(`${id} : Image approuvée attendue sous screenshots/`);
  if (!['.jpg', '.jpeg', '.png'].includes(extname(target).toLowerCase())) throw Error(`${id} : seuls les PNG ou JPEG approuvés sont admissibles`);
  if (!existsSync(target)) throw Error(`${id} : fichier approuvé absent (${path})`);
  if (!within(realpathSync(root), realpathSync(target))) throw Error(`${id} : lien de preuve extérieur au dossier documentaire`);
  const bytes = readFileSync(target);
  const png = extname(target).toLowerCase() === '.png';
  const valid = png
    ? bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    : bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!valid) throw Error(`${id} : signature ${png ? 'PNG' : 'JPEG'} absente (${path})`);
}
function readRawIndex(path, selected) {
  if (!existsSync(path)) throw Error(`Index brut absent : ${path}`);
  const matches = new Map();
  for (const [index, line] of readFileSync(path, 'utf8').split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    let raw;
    try { raw = JSON.parse(line); } catch { throw Error(`Index brut : JSON invalide à la ligne ${index + 1}`); }
    if (!selected.has(raw?.id)) continue;
    if (matches.has(raw.id)) throw Error(`ID brut ambigu : ${raw.id}`);
    matches.set(raw.id, raw);
  }
  return matches;
}
function familyFor(raw, review) {
  if (Object.hasOwn(review, 'family')) return review.family;
  if (raw.family !== undefined) return raw.family;
  const category = String(review.category ?? raw.category ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[\s_]+/g, '-');
  return families.includes(category) ? category : undefined;
}

/** No raw image is read, copied, converted or published by this importer. */
export function promoteReviewed({ reviewPath, rawRoot, root, dryRun = false }) {
  root = resolve(root);
  rawRoot = resolve(rawRoot);
  const review = JSON.parse(readFileSync(resolve(reviewPath), 'utf8').replace(/^\uFEFF/, ''));
  const entries = Array.isArray(review) ? review : review.entries;
  if (!Array.isArray(entries)) throw Error('Le review doit contenir entries: [...] (ou être un tableau JSON)');
  const ids = new Set();
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !entry.id.trim()) throw Error('Chaque entrée approuvée doit avoir un ID');
    if (ids.has(entry.id)) throw Error(`ID approuvé répété : ${entry.id}`);
    ids.add(entry.id);
  }
  const raw = readRawIndex(resolve(rawRoot, 'index.jsonl'), ids);
  const journal = resolve(root, 'action-logs/actions.jsonl');
  const existing = readActions(journal, { root });
  if (existing.errors.length) throw Error('Le journal documentaire contient des erreurs ; exécuter catalog.mjs validate');
  const existingIds = new Set(existing.events.map(event => event.id));
  const pending = [], skippedExisting = [];
  // Validate the entire review before the first append; a bad entry cannot publish half a batch.
  for (const entry of entries) {
    const source = raw.get(entry.id);
    if (!source) throw Error(`Action approuvée absente de l’index brut : ${entry.id}`);
    for (const key of ['verification', 'result', 'initialState', 'finalState'])
      if (typeof entry[key] !== 'string' || !entry[key].trim()) throw Error(`${entry.id} : ${key} doit être annoté explicitement dans le review`);
    for (const key of immutableFields)
      if (Object.hasOwn(entry, key) && entry[key] !== source[key]) throw Error(`${entry.id} : ${key} diffère de l’action source`);
    const screenshots = { before: entry.screenshots?.before, after: entry.screenshots?.after, variants: entry.screenshots?.variants || [] };
    if (!Array.isArray(screenshots.variants)) throw Error(`${entry.id} : screenshots.variants doit être un tableau`);
    for (const path of [screenshots.before, screenshots.after, ...screenshots.variants]) assertReviewedImage(root, path, entry.id);
    const event = { ...schemaOnly(source), ...schemaOnly(entry), screenshots };
    event.subcategory = typeof event.subcategory === 'string' && !event.subcategory.trim() ? null : event.subcategory ?? null;
    const family = familyFor(source, entry);
    if (family === undefined) delete event.family;
    else event.family = family;
    // Proof references must themselves be approved, even when present in the raw record.
    for (const key of ['video', 'exportProof', 'evidenceFiles'])
      if (!Object.hasOwn(entry, key)) {
        if (key === 'video') event.video = null;
        else delete event[key];
      }
    const validation = validateRecord(event, { root });
    if (validation.errors.length) throw Error(`${entry.id} : ${validation.errors.join('; ')}`);
    if (existingIds.has(entry.id)) skippedExisting.push(entry.id);
    else pending.push(validation.event);
  }
  // Root may still be exploring; do not overwrite observations appended meanwhile.
  const current = existsSync(journal) ? readFileSync(journal, 'utf8') : '';
  if (current !== existing.raw) throw Error('Le journal a changé pendant la validation ; relancer l’import');
  if (!dryRun && pending.length) {
    mkdirSync(dirname(journal), { recursive: true });
    appendFileSync(journal, (current && !current.endsWith('\n') ? '\n' : '') + pending.map(event => JSON.stringify(event)).join('\n') + '\n', 'utf8');
  }
  return { dryRun, reviewed: entries.length, appended: dryRun ? [] : pending.map(event => event.id), ready: pending.map(event => event.id), skippedExisting, journal };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2), command = args.shift() || 'help';
  const option = name => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  try {
    if (command === 'import') {
      const reviewPath = option('--review');
      if (!reviewPath) throw Error('--review <fichier.json> requis');
      const result = promoteReviewed({ reviewPath, rawRoot: option('--raw-root') || resolve(repo, '.local/reference-discovery'), root: option('--root') || resolve(repo, 'docs/research/capcut-tiktok'), dryRun: args.includes('--dry-run') });
      console.log(JSON.stringify(result, null, 2));
    } else if (command === 'help') console.log('Usage : node scripts/research/promote-reviewed.mjs import --review <review.json> --raw-root <dossier-brut> --root <dossier-docs> [--dry-run]');
    else throw Error(`Commande inconnue : ${command}`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
