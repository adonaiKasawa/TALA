// Local validation against real existing media, without DB, Mux or app services.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { MediaProcess } = require('../../api/dist/videos/media-process.service.js');
const { TransitionPreview } = require('../../api/dist/videos/transition-preview.service.js');
process.chdir(path.resolve(__dirname, '../..'));
const directory = path.resolve('.local/transition-duration');
const evidence = path.resolve('docs/qa/transition-duration');
const bin = path.resolve('.local/ffmpeg/ffmpeg-9.0.2-essentials_build/bin');
const config = { value: { FFMPEG_PATH: path.join(bin, 'ffmpeg.exe'), FFPROBE_PATH: path.join(bin, 'ffprobe.exe'), MEDIA_PROCESS_TIMEOUT_MS: 60000, MEDIA_MAX_DURATION: 3600 } };
const storage = { path: async (id, name) => { const folder = path.join(directory, id); fs.mkdirSync(folder, { recursive: true }); return path.join(folder, name); } };
function duration(file) {
  return Number(execFileSync(config.value.FFPROBE_PATH, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { windowsHide: true }).toString().trim());
}
async function main() {
  fs.mkdirSync(evidence + '/exports', { recursive: true });
  const sourcePath = path.resolve(process.env.TALA_REAL_MEDIA || '.local/reference-discovery/real-media/TALA-REF-REAL-PORTRAIT.mp4');
  const bytes = fs.readFileSync(sourcePath);
  assert.ok(duration(sourcePath) >= 9, 'Le média réel doit durer au moins neuf secondes.');
  const media = new MediaProcess(config, storage);
  const report = { at: new Date().toISOString(), scope: 'vrai MediaProcess et FFmpeg, média réel existant, sans DB ni Mux', exports: [], previews: [] };
  for (const [transition, seconds] of [['slide', .1], ['slide', 1.5], ['slide', 3], ['fade', 2]]) {
    const id = transition + '-' + seconds;
    const video = { id, expectedBytes: bytes.length * 2, kind: 'short', driver: 'local', thumbnailTime: 0,
      editRecipe: { transition, transitionDuration: seconds, clips: [{ bytes: bytes.length, start: 0, end: 6 }, { bytes: bytes.length, start: 3, end: 9 }] } };
    fs.writeFileSync(await storage.path(id, 'source.bin'), Buffer.concat([bytes, bytes]));
    const info = await media.analyze(video);
    const result = await media.prepare(video, info);
    const output = await storage.path(id, 'prepared.mp4');
    const measured = duration(output), expected = 12 - (transition === 'fade' ? 0 : seconds);
    assert.ok(Math.abs(measured - expected) < .11, `${id}: durée ${measured}, attendue ${expected}`);
    fs.copyFileSync(output, evidence + '/exports/' + id + '.mp4');
    report.exports.push({ transition, transitionDuration: seconds, expectedDuration: expected, measuredDuration: measured, ...result });
    console.log(id + ' : export vérifié (' + measured + ' s)');
  }
  const id = 'short-clips-rejected';
  fs.writeFileSync(await storage.path(id, 'source.bin'), Buffer.concat([bytes, bytes]));
  let rejected = false;
  try {
    await media.analyze({ id, expectedBytes: bytes.length * 2, kind: 'short', driver: 'local', thumbnailTime: 0, editRecipe: {
      transition: 'slide', transitionDuration: .75,
      clips: [{ bytes: bytes.length, start: 0, end: 1 }, { bytes: bytes.length, start: 2, end: 3 }],
    } });
  } catch (error) { rejected = error.message === 'MEDIA_EDIT_RANGE'; }
  assert.equal(rejected, true, 'Le serveur doit refuser une transition trop longue pour les clips.');
  report.shortClipsRejected = rejected;
  const images = [1, 8].map(time => execFileSync(config.value.FFMPEG_PATH, ['-hide_banner', '-loglevel', 'error', '-ss', String(time), '-i', sourcePath, '-frames:v', '1', '-vf', 'scale=120:120:force_original_aspect_ratio=decrease', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-'], { windowsHide: true }).toString('base64'));
  const previews = new TransitionPreview(config);
  for (const seconds of [.25, 1.5, 3]) {
    const result = await previews.render('local-duration-proof', { transition: 'slide', transitionDuration: seconds, before: images[0], after: images[1] });
    const file = path.join(directory, 'preview-' + seconds + '.mp4');
    fs.writeFileSync(file, Buffer.from(result.data, 'base64'));
    const measured = duration(file), expected = 2 * Math.max(1, 2 * seconds) - seconds;
    assert.ok(Math.abs(measured - expected) < .12, 'Aperçu incohérent avec la durée demandée.');
    report.previews.push({ transitionDuration: seconds, expectedDuration: expected, measuredDuration: measured });
  }
  fs.writeFileSync(evidence + '/pipeline-validation.json', JSON.stringify(report, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
