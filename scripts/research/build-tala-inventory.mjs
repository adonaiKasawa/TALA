import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = 'docs/research';
function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(file) : [file.replaceAll('\\', '/')];
  });
}
const files = walk(root).sort().map(file => {
  const bytes = fs.readFileSync(file);
  const extension = path.extname(file).toLowerCase();
  const text = ['.md', '.txt', '.json', '.jsonl', '.html'].includes(extension);
  return { file, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    type: text ? 'text' : ['.png', '.jpg', '.jpeg'].includes(extension) ? 'image' : 'video',
    // Inventory of files is distinct from semantic/visual review.
    review: 'Inventorié ; lecture visuelle individuelle non certifiée',
    ...(text ? { lines: bytes.toString('utf8').split('\n').length } : {}),
  };
});
const log = 'docs/research/capcut-tiktok/action-logs/actions.jsonl';
const observations = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse);
const features = new Map();
for (const observation of observations) {
  const key = [observation.application, observation.version, observation.environmentId || '', observation.category, observation.subcategory || '', observation.featureId].join(':');
  const feature = features.get(key) || { id: observation.featureId, application: observation.application,
    name: observation.featureName, category: observation.category, observations: [] };
  feature.observations.push(observation);
  features.set(key, feature);
}
const escape = value => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
const rows = [...features.values()].map(feature => {
  const proofs = feature.observations.map(o => {
    const screenshot = o.screenshots.after || o.screenshots.before;
    return screenshot ? `[${o.id}](research/capcut-tiktok/${screenshot})` : o.id;
  }).join(', ');
  const levels = [...new Set(feature.observations.map(o => o.verification))].join(', ');
  const observed = feature.observations.filter(o => ['tested', 'export-verified'].includes(o.verification));
  return `| ${escape(feature.id)} — ${escape(feature.name)} | ${escape(feature.category)} | ${levels} | ${proofs} | ${escape(observed.at(-1)?.result || 'Comportement insuffisamment démontré ; ne pas déduire la fonction de son libellé.')} |`;
});
fs.mkdirSync('docs/qa/tala-transformation', { recursive: true });
fs.writeFileSync('docs/qa/tala-transformation/research-inventory.json', JSON.stringify({
  generatedAt: new Date().toISOString(), journalSha256: crypto.createHash('sha256').update(fs.readFileSync(log)).digest('hex'),
  fileCount: files.length, observations: observations.length, features: features.size, files,
}, null, 2) + '\n');
fs.writeFileSync('docs/tala-reference-inventory.md', `# TALA — inventaire des références\n\n` +
  `Recensement récursif : **${files.length} fichiers**, **${observations.length} observations**, **${features.size} identités fonctionnelles**. ` +
  `Les fichiers sont indexés avec taille et empreinte dans [le manifeste](qa/tala-transformation/research-inventory.json).\n\n` +
  `Ce recensement ne certifie pas que chaque image a été relue visuellement. Les états du journal décrivent la référence, jamais une validation TALA. ` +
  `Les anciens JPEG masqués sont historiques ; les nouvelles preuves restent des PNG natifs. Aucun média synthétique supplémentaire n'est créé.\n\n` +
  `Sources de compréhension : [architecture](research/capcut-tiktok/tala-implementation-matrix.md), [session CapCut réelle](research/capcut-tiktok/real-media-session-20261112.md), [session TikTok réelle](research/capcut-tiktok/tiktok-camera-session-20261112.md).\n\n` +
  `Les 47 noms de filtres ne décrivent pas 47 traitements connus. Les polices identifiées ne sont pas des ressources licenciées pour TALA. ` +
  `Flash In a changé la durée du clip et Undo/Redo l'a restaurée ; aucun export TikTok n'en certifie encore le rendu.\n\n` +
  `| Fonction observée | Catégorie | Niveau de preuve de la référence | Preuves | Résultat observé / limite |\n| --- | --- | --- | --- | --- |\n${rows.join('\n')}\n`);
console.log(JSON.stringify({ files: files.length, observations: observations.length, features: features.size }));
