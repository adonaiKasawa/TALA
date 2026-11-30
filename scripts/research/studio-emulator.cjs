// Local Android UI checks. Explicit emulator target: never falls back to a phone.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const adb = path.join(process.env.LOCALAPPDATA, 'Android/Sdk/platform-tools/adb.exe');
const output = path.join(root, 'docs/qa/studio-tools/emulator');
fs.mkdirSync(output, { recursive: true });
const call = (...args) => execFileSync(adb, ['-s', 'emulator-5554', ...args], { timeout: 30000, maxBuffer: 32 * 1024 * 1024 });
const shell = (...args) => call('shell', ...args).toString();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function capture(name) {
  if (!/^[\w-]+$/.test(name)) throw Error('Nom de capture invalide');
  fs.writeFileSync(path.join(output, name + '.png'), call('exec-out', 'screencap', '-p'));
}
function tree() {
  const file = '/data/local/tmp/tala-studio-qa.xml';
  shell('rm', '-f', file);
  const result = shell('uiautomator', 'dump', '--compressed', file);
  if (result.includes('ERROR')) throw Error('Arbre Android indisponible : attendre un état stable ou inspecter une capture fraîche');
  const xml = shell('cat', file);
  return [...xml.matchAll(/<node\s+([^>]+)/g)].map(match => {
    const props = Object.fromEntries([...match[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2].replace(/&amp;/g, '&').replace(/&quot;/g, '"')]));
    const box = (props.bounds || '').match(/\d+/g)?.map(Number) || [];
    return { label: props['content-desc'] || props.text, text: props.text, type: props.class, enabled: props.enabled === 'true', box, x: (box[0] + box[2]) / 2 | 0, y: (box[1] + box[3]) / 2 | 0 };
  });
}
function guard() {
  if (!/com\.talamobile\//.test(shell('dumpsys', 'activity', 'activities').match(/topResumedActivity=[^\n]*/)?.[0] || '')) throw Error('TALA doit être au premier plan');
}
async function tap(label, name) {
  guard();
  const node = tree().find(n => n.label === label && n.enabled && n.box[2] > n.box[0] && n.box[3] > n.box[1]);
  if (!node) throw Error('Commande absente : ' + label);
  guard(); capture(name + '-before');
  shell('input', 'tap', String(node.x), String(node.y));
  await sleep(800); capture(name + '-after');
  fs.appendFileSync(path.join(output, 'actions.jsonl'), JSON.stringify({ at: new Date().toISOString(), label, name }) + '\n');
}
module.exports = { call, shell, sleep, capture, tree, tap, guard };
if (require.main === module) {
  const [command, ...args] = process.argv.slice(2);
  Promise.resolve(command === 'capture' ? capture(...args) : command === 'tap' ? tap(...args) : tree().filter(n => n.label)).then(value => { if (value) console.log(JSON.stringify(value, null, 2)); }).catch(error => { console.error(error.message); process.exitCode = 1; });
}
