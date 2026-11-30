import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { isAbsolute, resolve, relative, dirname } from 'node:path';

export const verifications = ['identified', 'opened', 'tested', 'export-verified', 'blocked', 'failed'];
export const availabilities = ['unknown', 'free', 'paid', 'login-required', 'region-unavailable', 'offline', 'unavailable'];
export const families = ['project', 'timeline', 'transform', 'transitions', 'video-effects', 'filters', 'text', 'fonts', 'text-animations', 'stickers', 'audio', 'templates', 'export', 'camera', 'beauty', 'ar', 'publication'];
const inspected = new Set(['opened', 'tested', 'export-verified']);
const tested = new Set(['tested', 'export-verified']);
const unavailable = new Set(['login-required', 'region-unavailable', 'offline', 'unavailable']);
const requiredText = ['id', 'timestamp', 'application', 'version', 'screen', 'category', 'featureId', 'featureName', 'action', 'initialState', 'finalState', 'result'];

/** Compatibility aliases only rename supplied evidence; they never infer verification. */
export function normalize(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw TypeError('Une observation doit être un objet JSON');
  return {
    ...record,
    subcategory: record.subcategory ?? record.subCategory ?? null,
    control: record.control ?? null,
    value: record.value ?? null,
    durationMs: record.durationMs ?? null,
    screenshots: record.screenshots ?? {
      before: record.captureBefore ?? null,
      after: record.captureAfter ?? record.screenshot ?? record.capture ?? null,
      variants: [],
    },
    video: record.video ?? null,
    availability: record.availability ?? 'unknown',
    error: record.error ?? null,
    verification: record.verification ?? record.verificationStatus,
  };
}

function evidencePaths(event) {
  const screenshots = event.screenshots || {};
  return [screenshots.before, screenshots.after, ...(Array.isArray(screenshots.variants) ? screenshots.variants : []), event.video, event.exportProof, ...(Array.isArray(event.evidenceFiles) ? event.evidenceFiles : [])].filter(Boolean);
}

export function validateRecord(input, { root, checkFiles = true } = {}) {
  const event = normalize(input);
  const errors = [];
  for (const key of requiredText)
    if (typeof event[key] !== 'string' || !event[key].trim()) errors.push(`${key} : texte requis`);
  if (!['CapCut', 'TikTok'].includes(event.application)) errors.push('application : CapCut ou TikTok attendu');
  if (!Number.isFinite(Date.parse(event.timestamp))) errors.push('timestamp : date ISO requise');
  if (!verifications.includes(event.verification)) errors.push('verification : statut inconnu');
  if (!availabilities.includes(event.availability)) errors.push('availability : état inconnu');
  if (event.family !== undefined && !families.includes(event.family)) errors.push('family : famille inconnue');
  if (event.environmentId !== undefined && (typeof event.environmentId !== 'string' || !event.environmentId.trim())) errors.push('environmentId : texte non vide requis');
  if (event.evidenceFiles !== undefined && (!Array.isArray(event.evidenceFiles) || event.evidenceFiles.some(path => typeof path !== 'string'))) errors.push('evidenceFiles : tableau de chemins requis');
  if (event.durationMs !== null && (!Number.isFinite(event.durationMs) || event.durationMs < 0)) errors.push('durationMs : nombre positif ou null');
  if (event.subcategory !== null && typeof event.subcategory !== 'string') errors.push('subcategory : texte ou null');
  if (event.control !== null && typeof event.control !== 'string') errors.push('control : texte ou null');
  if (event.error !== null && typeof event.error !== 'string') errors.push('error : texte ou null');
  if (!event.screenshots || typeof event.screenshots !== 'object' || Array.isArray(event.screenshots)) errors.push('screenshots : objet requis');
  if (!Array.isArray(event.screenshots?.variants)) errors.push('screenshots.variants : tableau requis');
  for (const key of ['before', 'after'])
    if (event.screenshots?.[key] !== null && typeof event.screenshots?.[key] !== 'string') errors.push(`screenshots.${key} : chemin ou null`);
  if (event.video !== null && typeof event.video !== 'string') errors.push('video : chemin ou null');
  const paths = evidencePaths(event);
  if (!paths.length) errors.push('preuve : au moins une capture, une vidéo ou un fichier de vérification requis');
  if (tested.has(event.verification) && !(event.video || (event.screenshots?.before && event.screenshots?.after))) errors.push('essai : captures avant ET après, ou vidéo, requises');
  if (event.verification === 'export-verified' && !event.exportProof) errors.push('exportProof : preuve de sortie requise');
  if (['blocked', 'failed'].includes(event.verification) && !event.error) errors.push('error : motif requis pour un blocage ou un échec');
  for (const path of paths) {
    if (typeof path !== 'string') { errors.push('preuve : chemin texte requis'); continue; }
    if (isAbsolute(path) || /^[a-z]:/i.test(path) || path.includes('://')) { errors.push(`preuve : chemin relatif requis (${path})`); continue; }
    if (root) {
      const target = resolve(root, path), rel = relative(resolve(root), target);
      if (rel === '..' || rel.startsWith('../') || rel.startsWith('..\\') || isAbsolute(rel)) errors.push(`preuve : chemin extérieur au dossier de recherche (${path})`);
      else if (checkFiles && (!existsSync(target) || !statSync(target).isFile())) errors.push(`fichier de preuve absent : ${path}`);
    }
  }
  if (event.catalog !== undefined) {
    if (!event.catalog || typeof event.catalog !== 'object' || typeof event.catalog.id !== 'string' || typeof event.catalog.dynamic !== 'boolean' || typeof event.catalog.exhausted !== 'boolean')
      errors.push('catalog : id, dynamic et exhausted requis');
  }
  return { event, errors };
}

export function readActions(file, options = {}) {
  if (!existsSync(file)) return { events: [], errors: [], raw: '' };
  const raw = readFileSync(file, 'utf8');
  const events = [], errors = [], ids = new Set();
  for (const [index, line] of raw.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    try {
      const result = validateRecord(JSON.parse(line), options);
      if (ids.has(result.event.id)) result.errors.push('id : action déjà présente');
      ids.add(result.event.id);
      if (result.errors.length) errors.push({ line: index + 1, id: result.event.id, errors: result.errors });
      else events.push(result.event);
    } catch (error) { errors.push({ line: index + 1, errors: [`JSON invalide : ${error.message}`] }); }
  }
  return { events, errors, raw };
}

const featureKey = event => [event.application, event.version, event.environmentId || '', event.category, event.subcategory || '', event.featureId].join('\u001f');
export function featureInventory(events) {
  const groups = new Map();
  for (const event of events) {
    const key = featureKey(event);
    let feature = groups.get(key);
    if (!feature) {
      feature = { key, application: event.application, version: event.version, environmentId: event.environmentId || null, id: event.featureId, name: event.featureName, category: event.category, subcategory: event.subcategory, family: event.family || null, events: [] };
      groups.set(key, feature);
    }
    feature.events.push(event);
  }
  for (const feature of groups.values()) {
    feature.inspected = feature.events.some(event => inspected.has(event.verification));
    feature.tested = feature.events.some(event => tested.has(event.verification));
    feature.exportVerified = feature.events.some(event => event.verification === 'export-verified');
    feature.documented = feature.events.length > 0;
    feature.failed = feature.events.some(event => event.verification === 'failed');
    feature.blocked = feature.events.some(event => event.verification === 'blocked');
    feature.availability = feature.events.at(-1).availability;
    feature.inaccessible = !feature.inspected && (feature.blocked || unavailable.has(feature.availability));
  }
  return [...groups.values()];
}

export function coverage(features) {
  const groups = new Map();
  for (const feature of features) {
    const key = [feature.application, feature.version, feature.environmentId || '', feature.category].join('\u001f');
    if (!groups.has(key)) groups.set(key, { application: feature.application, version: feature.version, environmentId: feature.environmentId, category: feature.category, features: [] });
    groups.get(key).features.push(feature);
  }
  return [...groups.values()].map(group => {
    const count = predicate => group.features.filter(predicate).length;
    const catalogs = group.features.flatMap(feature => feature.events.flatMap(event => event.catalog ? [event.catalog] : []));
    const catalogGroups = new Map();
    for (const catalog of catalogs) catalogGroups.set(catalog.id, catalog);
    const exhausted = catalogGroups.size > 0 && [...catalogGroups.values()].every(catalog => catalog.exhausted && !catalog.dynamic);
    const identified = group.features.length, testedCount = count(feature => feature.tested), inaccessible = count(feature => feature.inaccessible);
    return { application: group.application, version: group.version, environmentId: group.environmentId, category: group.category,
      identified, inspected: count(feature => feature.inspected), tested: testedCount, documented: count(feature => feature.documented),
      inaccessible, failed: count(feature => feature.failed), exportVerified: count(feature => feature.exportVerified),
      testedPercentOfIdentified: identified ? Math.round(testedCount / identified * 1000) / 10 : null,
      dynamic: [...catalogGroups.values()].some(catalog => catalog.dynamic), catalogEndVerified: exhausted,
      completeWithinObservedScope: exhausted && testedCount === identified - inaccessible && !count(feature => feature.failed),
    };
  });
}

const escape = value => String(value ?? 'Non relevé').replaceAll('|', '\\|').replace(/\r?\n/g, ' ');
const cellValue = value => value === null || value === undefined ? 'Non relevé' : typeof value === 'object' ? JSON.stringify(value) : String(value);
function links(event) {
  const items = [];
  for (const [label, path] of [['avant', event.screenshots.before], ['après', event.screenshots.after], ...event.screenshots.variants.map((path, i) => [`variante ${i + 1}`, path]), ['vidéo', event.video], ['export', event.exportProof], ...(event.evidenceFiles || []).map((path, i) => [`métadonnées ${i + 1}`, path])])
    if (path) items.push(`[${label}](${encodeURI(path.replaceAll('\\', '/'))})`);
  return items.join(' · ');
}
const evidence = feature => feature.events.map(links).filter(Boolean).join('<br>');
const familyMatch = (feature, family, fallback) => feature.family ? family.includes(feature.family) : fallback.test(`${feature.category} ${feature.subcategory || ''}`);
const documents = [
  ['capcut-catalog.md', 'CapCut — catalogue des observations', feature => feature.application === 'CapCut'],
  ['tiktok-camera-catalog.md', 'TikTok — caméra et création observées', feature => feature.application === 'TikTok'],
  ['transitions.md', 'Transitions — éléments observés', feature => familyMatch(feature, ['transitions'], /transition/i)],
  ['video-effects.md', 'Effets vidéo — éléments observés', feature => familyMatch(feature, ['video-effects'], /effets? vid[eé]o|video.effects/i)],
  ['audio-effects.md', 'Audio et effets sonores — éléments observés', feature => familyMatch(feature, ['audio'], /audio|musiqu|sonore|voix/i)],
  ['stickers.md', 'Stickers et overlays — éléments observés', feature => familyMatch(feature, ['stickers'], /sticker|overlay|superposition/i)],
  ['text-animations.md', 'Animations de texte — éléments observés', feature => familyMatch(feature, ['text-animations'], /animation.*text|text.*animation/i)],
  ['beauty-filters.md', 'Beauté — réglages observés', feature => familyMatch(feature, ['beauty', 'ar'], /beaut|retouch|maquillage|visage|\bar\b/i)],
];
function intro(title, summary) {
  return `# ${title}\n\nGénéré à partir du journal structuré : ${summary.actions} observation(s), ${summary.features} identité(s) de fonctionnalité. Empreinte SHA-256 du journal : \`${summary.logSha256}\`.\n\nLes compteurs incluent les relevés de libellés sans clic individuel ; ils ne constituent pas un compteur de clics. Ils portent sur les éléments identifiés dans les environnements consignés et ne mesurent pas la totalité mondiale de CapCut ou TikTok. « Identifié » ne signifie ni ouvert, ni testé, ni exporté. Les anciens relevés Markdown restent des archives et ne sont pas comptés automatiquement.\n\n`;
}
function catalogue(title, features, summary) {
  let text = intro(title, summary);
  if (!features.length) return text + 'Aucune observation de cette famille dans le journal structuré. Couverture non établie ; aucun élément déclaré testé.\n';
  text += '| ID | Application / version | Catégorie / sous-catégorie | Nom affiché | Disponibilité | Ouvert | Testé | Export vérifié | Preuves |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n';
  for (const feature of features) text += `| ${escape(feature.id)} | ${escape(feature.application)} ${escape(feature.version)} | ${escape(feature.category)} / ${escape(feature.subcategory)} | ${escape(feature.name)} | ${escape(feature.availability)} | ${feature.inspected ? 'Oui' : 'Non'} | ${feature.tested ? 'Oui' : 'Non'} | ${feature.exportVerified ? 'Oui' : 'Non'} | ${evidence(feature)} |\n`;
  for (const feature of features) {
    text += `\n## ${escape(feature.id)} — ${escape(feature.name)}\n\n`;
    for (const event of feature.events) {
      text += `- **${escape(event.id)} · ${escape(event.timestamp)} · ${escape(event.verification)}** — ${escape(event.screen)} : ${escape(event.action)}. Contrôle : ${escape(event.control)}. Valeur : ${escape(cellValue(event.value))}.\n`;
      text += `  État initial : ${escape(event.initialState)}. État final : ${escape(event.finalState)}. Résultat : ${escape(event.result)}. ${event.durationMs === null ? 'Durée non mesurée.' : `Durée déclarée : ${event.durationMs} ms${event.measurementMethod ? ` (${escape(event.measurementMethod)})` : ' (méthode à préciser)'}.`} ${event.error ? `Erreur/blocage : ${escape(event.error)}. ` : ''}${links(event)}\n`;
    }
  }
  return text;
}

export function generate(root, source = resolve(root, 'action-logs/actions.jsonl'), { checkFiles = true } = {}) {
  const loaded = readActions(source, { root, checkFiles });
  if (loaded.errors.length) return { errors: loaded.errors };
  const features = featureInventory(loaded.events), rows = coverage(features);
  const summary = { source: relative(root, source).replaceAll('\\', '/'), actions: loaded.events.length, features: features.length, logSha256: createHash('sha256').update(loaded.raw).digest('hex'), coverage: rows };
  mkdirSync(root, { recursive: true });
  for (const [name, title, predicate] of documents) writeFileSync(resolve(root, name), catalogue(title, features.filter(predicate), summary), 'utf8');
  let matrix = intro('Couverture des éléments identifiés', summary);
  matrix += 'La couverture est **testés / identifiés**, pas une estimation du catalogue total. Une fin de catalogue doit être attestée explicitement. Un catalogue dynamique ne peut pas être déclaré épuisé par ce générateur. Les éléments bloqués restent visibles dans les comptes.\n\n';
  matrix += '| Application / version | Environnement | Catégorie | Identifiés | Inspectés | Testés | Documentés | Non accessibles | Échecs | Exports vérifiés | Testés / identifiés | Catalogue dynamique | Fin attestée | Complète dans le périmètre observé |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n';
  for (const row of rows) matrix += `| ${escape(row.application)} ${escape(row.version)} | ${escape(row.environmentId)} | ${escape(row.category)} | ${row.identified} | ${row.inspected} | ${row.tested} | ${row.documented} | ${row.inaccessible} | ${row.failed} | ${row.exportVerified} | ${row.testedPercentOfIdentified} % | ${row.dynamic ? 'Oui' : 'Non attesté'} | ${row.catalogEndVerified ? 'Oui' : 'Non'} | ${row.completeWithinObservedScope ? 'Oui' : 'Non'} |\n`;
  if (!rows.length) matrix += '\nAucune action structurée enregistrée : pourcentage non calculable.\n';
  writeFileSync(resolve(root, 'feature-coverage.md'), matrix, 'utf8');
  let journal = intro('Journal structuré — index des actions', summary);
  journal += '| Action | Timestamp | Application / version | Fonction | Geste / commande | Résultat | Vérification | Preuves |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n';
  for (const event of loaded.events) journal += `| ${escape(event.id)} | ${escape(event.timestamp)} | ${escape(event.application)} ${escape(event.version)} | ${escape(event.featureId)} · ${escape(event.featureName)} | ${escape(event.action)} | ${escape(event.result)} | ${escape(event.verification)} | ${links(event)} |\n`;
  writeFileSync(resolve(root, 'action-journal.md'), journal, 'utf8');
  mkdirSync(resolve(root, 'metadata'), { recursive: true });
  writeFileSync(resolve(root, 'metadata/catalog-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
  return { summary, errors: [], files: [...documents.map(([name]) => name), 'feature-coverage.md', 'action-journal.md', 'metadata/catalog-summary.json'] };
}

export function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n', 'utf8');
}
