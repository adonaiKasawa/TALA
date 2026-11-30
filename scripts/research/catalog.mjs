import { appendFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate, readActions, validateRecord } from './catalog-lib.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const command = args.shift() || 'help';
const option = name => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
const root = resolve(option('--root') || resolve(repo, 'docs/research/capcut-tiktok'));
const source = resolve(option('--source') || resolve(root, 'action-logs/actions.jsonl'));
const checkFiles = !args.includes('--skip-file-check');

try {
  if (command === 'append') {
    const input = option('--input');
    if (!input) throw Error('--input <fichier-observation.json> requis');
    const record = JSON.parse(readFileSync(resolve(input), 'utf8'));
    const validation = validateRecord(record, { root, checkFiles });
    const existing = readActions(source, { root, checkFiles });
    if (existing.errors.length) throw Error('Le journal existant contient des erreurs ; exécuter validate.');
    if (existing.events.some(event => event.id === validation.event.id)) validation.errors.push('id déjà utilisé');
    if (validation.errors.length) throw Error(validation.errors.join('\n'));
    mkdirSync(dirname(source), { recursive: true });
    appendFileSync(source, JSON.stringify(validation.event) + '\n', 'utf8');
    console.log(JSON.stringify({ appended: validation.event.id, source }));
  } else if (command === 'validate') {
    const result = readActions(source, { root, checkFiles });
    console.log(JSON.stringify({ source, exists: existsSync(source), actions: result.events.length, errors: result.errors }, null, 2));
    if (result.errors.length) process.exitCode = 1;
  } else if (command === 'generate') {
    const result = generate(root, source, { checkFiles });
    console.log(JSON.stringify(result, null, 2));
    if (result.errors.length) process.exitCode = 1;
  } else if (command === 'help') {
    console.log('Usage :\n  node scripts/research/catalog.mjs append --input observation.json\n  node scripts/research/catalog.mjs validate\n  node scripts/research/catalog.mjs generate\nOptions : --root <dossier> --source <journal.jsonl> --skip-file-check (validation syntaxique seulement)');
  } else throw Error(`Commande inconnue : ${command}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
