import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(resolve(root, 'api/package.json'));
const { generateVAPIDKeys } = require('web-push');
const subject = process.argv.find(value => value.startsWith('--subject='))?.slice(10);
if (!subject || !/^(mailto:[^\s@]+@[^\s@]+\.[^\s@]+|https:\/\/[^\s]+)$/.test(subject)) throw new Error('Fournir --subject=mailto:contact@votre-domaine.tld (contact VAPID réel).');
const folder = resolve(root, 'api/.local');
await mkdir(folder, { recursive: true });
try {
  await writeFile(resolve(folder, 'push-keys.json'), JSON.stringify({ encryptionKey: randomBytes(32).toString('hex'), ...generateVAPIDKeys(), subject }, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  console.log('Clés créées dans api/.local/push-keys.json. Aucun fournisseur activé. Conserver une sauvegarde privée de cette clé de chiffrement.');
} catch (error) {
  if (error.code === 'EEXIST') throw new Error('Clés déjà présentes : conservation des clés existantes. Aucune rotation automatique.');
  throw error;
}
