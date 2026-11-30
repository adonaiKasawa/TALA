#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sourceFiles = [
  'mobile/src/video/editing.ts',
  'mobile/src/video/studio-project.ts',
  'api/src/videos/transitions.ts',
  'api/src/videos/timeline-graph.ts',
  'api/src/videos/video.schema.ts',
];
const source = new Map(sourceFiles.map(file => [resolve(repo, file), readFileSync(resolve(repo, file), 'utf8')]));
const hash = text => createHash('sha256').update(text).digest('hex');
const scope = 'graph-smoke-only';
const help = `Vérifie les contrats temporels TALA et rend les huit graphes FFmpeg en mémoire.

Usage:
  node scripts/research/check-tala-transitions.mjs --ffmpeg <chemin> --ffprobe <chemin> [--output <rapport.json>]
  node scripts/research/check-tala-transitions.mjs --dry-run [--output <plan.json>]

Options:
  --ffmpeg       Chemin explicite vers l’exécutable FFmpeg.
  --ffprobe      Chemin explicite vers l’exécutable FFprobe.
  --output       Rapport JSON ; stdout si absent. Aucun média n’est écrit.
  --overwrite    Autoriser le remplacement du rapport JSON indiqué.
  --timeout-ms   Timeout par sous-processus, de 1000 à 120000 ms (défaut 20000).
  --dry-run      Vérifier les sources/contrats et produire le plan sans lancer FFmpeg.
  --help         Afficher cette aide.

Prérequis : dépendances API installées (TypeScript et Zod déjà présents dans le projet).
Le script ne lit aucun .env, n’accède à aucune base, n’appelle aucune API ou appareil.
Ce smoke test ne valide ni le worker complet, ni l’aperçu Android, ni CapCut/TikTok.
`;

function options() {
  const { values } = parseArgs({
    options: {
      ffmpeg: { type: 'string' }, ffprobe: { type: 'string' }, output: { type: 'string' },
      overwrite: { type: 'boolean', default: false }, 'dry-run': { type: 'boolean', default: false },
      'timeout-ms': { type: 'string', default: '20000' }, help: { type: 'boolean', default: false },
    },
    allowPositionals: false,
  });
  const timeoutMs = Number(values['timeout-ms']);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120000)
    throw Error('--timeout-ms doit être un entier entre 1000 et 120000.');
  if (!values.help && !values['dry-run'] && (!values.ffmpeg || !values.ffprobe))
    throw Error('--ffmpeg et --ffprobe sont requis ; utiliser --dry-run pour un plan sans exécutables.');
  const output = values.output ? resolve(values.output) : undefined;
  if (output && !output.toLowerCase().endsWith('.json')) throw Error('--output doit désigner un fichier .json.');
  if (output && existsSync(output) && !values.overwrite) throw Error('Le rapport existe déjà ; préciser --overwrite pour le remplacer.');
  return { ...values, output, timeoutMs, dryRun: values['dry-run'] };
}

/** Only the five audited pure modules can be loaded; no stale dist/ or app bootstrap. */
function modules() {
  const apiRequire = createRequire(resolve(repo, 'api/package.json'));
  const ts = apiRequire('typescript');
  const cache = new Map();
  function load(file) {
    file = resolve(file);
    if (!source.has(file)) throw Error('Module non autorisé dans ce contrôle : ' + file);
    if (cache.has(file)) return cache.get(file).exports;
    const result = ts.transpileModule(source.get(file), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
      fileName: file,
      reportDiagnostics: true,
    });
    const errors = (result.diagnostics || []).filter(item => item.category === ts.DiagnosticCategory.Error);
    if (errors.length) throw Error(errors.map(item => ts.flattenDiagnosticMessageText(item.messageText, '\n')).join('\n'));
    const module = { exports: {} };
    cache.set(file, module);
    const localRequire = name => {
      if (name.startsWith('.')) return load(resolve(dirname(file), name.replace(/\.js$/, '') + '.ts'));
      if (name === 'zod' && file === resolve(repo, 'api/src/videos/video.schema.ts')) return apiRequire('zod');
      throw Error('Dépendance inattendue dans un module pur : ' + name);
    };
    new Function('require', 'module', 'exports', result.outputText)(localRequire, module, module.exports);
    return module.exports;
  }
  return {
    typescriptVersion: ts.version,
    mobile: load(resolve(repo, sourceFiles[0])),
    project: load(resolve(repo, sourceFiles[1])),
    backend: load(resolve(repo, sourceFiles[2])),
    graph: load(resolve(repo, sourceFiles[3])),
    schema: load(resolve(repo, sourceFiles[4])),
  };
}

function checkContract({ mobile, project, backend, graph, schema }) {
  assert.deepEqual(mobile.transitionCatalog.map(entry => entry.id), backend.transitionNames);
  assert.equal(backend.transitionNames.length, 8, 'Le catalogue a changé : réviser le protocole et la couverture.');
  const clips = [
    { start: 2, end: 10, speed: 2, muted: false },
    { start: 1, end: 5, speed: 0.5, muted: false },
    { start: 0, end: 3, speed: 1.5, muted: false },
  ];
  const results = backend.transitionNames.map(transition => {
    const overlap = backend.transitionOverlap(transition);
    assert.equal(mobile.transitionOverlap(transition), overlap);
    const total = 14 - overlap * 2;
    const starts = overlap ? [0, 3.75, 11.5] : [0, 4, 12];
    assert.equal(project.projectDuration(clips, transition), total);
    assert.deepEqual(project.projectTimeline(clips, transition).map(item => item.start), starts);
    let roundtrips = 0;
    for (let time = 0; time < total; time += 0.031) {
      const located = project.locateTime(clips, transition, time);
      assert.ok(Math.abs(project.sourceTime(clips, transition, located.index, located.source) - time) < 1e-9);
      roundtrips++;
    }
    const recipe = schema.createVideo.parse({
      title: 'Contrat non persiste', size: 300,
      editRecipe: { clips: clips.map(clip => ({ ...clip, bytes: 100 })), transition },
    });
    assert.equal(recipe.editRecipe.transition, transition);
    const compiled = graph.timelineGraph({
      width: 160, height: 284, overlap, transition, overlay: false, timedTexts: [],
      clips: clips.map(clip => ({ duration: (clip.end - clip.start) / clip.speed, videoFilters: 'null', audioFilters: 'anull', audio: [{}], muted: clip.muted })),
    }, true);
    if (overlap) {
      for (const offset of starts.slice(1)) assert.ok(compiled.includes(':offset=' + offset.toFixed(6)));
      assert.ok(compiled.includes('acrossfade=d=0.25'));
    } else assert.ok(!compiled.includes('xfade='));
    return { transition, overlap, totalDuration: total, segmentStarts: starts, roundtripSamples: roundtrips, result: 'passed' };
  });
  assert.equal(schema.createVideo.safeParse({ title: 'Invalide', size: 100, editRecipe: { transition: 'invented' } }).success, false);
  return { result: 'passed', clips, sampleStepSeconds: 0.031, roundtripToleranceSeconds: 1e-9, results };
}

function renderPlan(transition, { backend, graph }, timeoutMs) {
  const overlap = backend.transitionOverlap(transition);
  const input = {
    width: 160, height: 284, overlap, transition, overlay: false, timedTexts: [],
    clips: [false, true].map(muted => ({
      videoFilters: 'trim=start=0:end=2,setpts=PTS-STARTPTS',
      audioFilters: 'atrim=start=0:end=2,asetpts=PTS-STARTPTS', audio: [{}], muted, duration: 2,
    })),
  };
  return {
    transition, overlap, expectedDuration: 4 - overlap, input,
    ffmpegArguments: [
      '-nostdin', '-hide_banner', '-loglevel', 'error', '-threads', '2', '-filter_complex_threads', '1',
      '-f', 'lavfi', '-i', 'testsrc2=size=160x284:rate=30[out0];sine=frequency=440:sample_rate=48000[out1]',
      '-f', 'lavfi', '-i', 'smptebars=size=160x284:rate=30[out0];sine=frequency=660:sample_rate=48000[out1]',
      '-filter_complex', graph.timelineGraph(input, true), '-map', '[edited]', '-map', '[audio]',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-threads', '2', '-c:a', 'aac',
      '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-f', 'mp4', 'pipe:1',
    ],
    ffprobeArguments: ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', '-i', 'pipe:0'],
    limits: { timeoutMs, maxMediaBufferBytes: 8 * 1024 * 1024, maxProbeBufferBytes: 1024 * 1024 },
  };
}

function executable(file, timeoutMs) {
  const executablePath = resolve(file);
  if (!statSync(executablePath).isFile()) throw Error('Exécutable introuvable : ' + executablePath);
  const version = execFileSync(executablePath, ['-version'], {
    encoding: 'utf8', timeout: timeoutMs, maxBuffer: 1024 * 1024, windowsHide: true,
  }).split(/\r?\n/)[0];
  return { path: executablePath, version };
}

const durationToleranceSeconds = 1 / 30 + 1024 / 48000;
function render(job, executables) {
  const started = performance.now();
  try {
    const output = execFileSync(executables.ffmpeg.path, job.ffmpegArguments, {
      timeout: job.limits.timeoutMs, maxBuffer: job.limits.maxMediaBufferBytes, windowsHide: true,
    });
    const probe = JSON.parse(execFileSync(executables.ffprobe.path, job.ffprobeArguments, {
      input: output, encoding: 'utf8', timeout: job.limits.timeoutMs,
      maxBuffer: job.limits.maxProbeBufferBytes, windowsHide: true,
    }));
    const video = probe.streams?.find(stream => stream.codec_type === 'video');
    const audio = probe.streams?.find(stream => stream.codec_type === 'audio');
    assert.ok(video && audio, 'Pistes vidéo/audio attendues.');
    assert.equal(video.codec_name, 'h264');
    assert.equal(video.width, job.input.width);
    assert.equal(video.height, job.input.height);
    assert.equal(video.r_frame_rate, '30/1');
    assert.equal(audio.codec_name, 'aac');
    assert.equal(audio.sample_rate, '48000');
    const duration = Number(probe.format?.duration);
    assert.ok(Number.isFinite(duration) && duration > 0, 'Durée conteneur invalide.');
    assert.ok(Math.abs(duration - job.expectedDuration) <= durationToleranceSeconds,
      `Durée ${duration} s, attendue ${job.expectedDuration} s.`);
    return {
      transition: job.transition, result: 'passed', expectedDuration: job.expectedDuration,
      containerDuration: duration, durationDifferenceSeconds: duration - job.expectedDuration,
      videoDuration: Number(video.duration), audioDuration: Number(audio.duration), bytes: output.length,
      videoCodec: video.codec_name, width: video.width, height: video.height,
      nominalFps: video.r_frame_rate, averageFps: video.avg_frame_rate,
      audioCodec: audio.codec_name, audioSampleRate: Number(audio.sample_rate),
      processWallMs: Math.round(performance.now() - started),
    };
  } catch (error) {
    return {
      transition: job.transition, result: 'failed', error: error.message,
      stderr: error.stderr?.toString('utf8').slice(-4000), processWallMs: Math.round(performance.now() - started),
    };
  }
}

function main() {
  const opts = options();
  if (opts.help) { process.stdout.write(help); return; }
  const startedAt = new Date().toISOString();
  const loaded = modules();
  const contractCheck = checkContract(loaded);
  const jobs = loaded.backend.transitionNames.map(name => renderPlan(name, loaded, opts.timeoutMs));
  const executables = opts.dryRun ? null : {
    ffmpeg: executable(opts.ffmpeg, opts.timeoutMs), ffprobe: executable(opts.ffprobe, opts.timeoutMs),
  };
  const results = opts.dryRun ? [] : jobs.map(job => render(job, executables));
  const sourceSnapshots = sourceFiles.map(file => ({
    path: file, sha256: hash(source.get(resolve(repo, file))),
    unchangedAfterRun: hash(readFileSync(resolve(repo, file), 'utf8')) === hash(source.get(resolve(repo, file))),
  }));
  const unchanged = sourceSnapshots.every(file => file.unchangedAfterRun);
  const result = !unchanged || results.some(item => item.result !== 'passed') ? 'failed' : opts.dryRun ? 'dry-run' : 'passed';
  const report = {
    schemaVersion: 1, scope, result, startedAt, completedAt: new Date().toISOString(),
    environment: { platform: process.platform, node: process.version, typescript: loaded.typescriptVersion, executables },
    isolation: { databaseAccess: false, deviceAccess: false, apiCalls: false, mediaFilesWritten: false },
    sourceSnapshots, contractCheck,
    graphRenderSmoke: {
      result: opts.dryRun ? 'not-run' : results.every(item => item.result === 'passed') ? 'passed' : 'failed',
      protocol: 'Graphe TypeScript courant compilé en mémoire ; lavfi → Buffer MP4 fragmenté → stdin FFprobe. Aucun dist/ utilisé.',
      durationToleranceSeconds,
      durationToleranceRationale: 'Une image à 30 fps + une trame AAC de 1024 échantillons à 48 kHz ; environ 54,7 ms.',
      jobs, results,
      limits: [
        'graph-smoke-only : pas de worker/API, de rendu Android, de CapCut/TikTok ou de diffusion Mux.',
        'MP4 fragmenté et preset ultrafast ; pas prepared.mp4 +faststart/preset medium/CRF14 ni contrôle SSIM.',
        'r_frame_rate nominal vérifié ; avg_frame_rate du MP4 fragmenté ne prouve pas une cadence de production exacte.',
        'Présence/configuration audio vérifiées ; silence et courbe du fondu non mesurés acoustiquement.',
        'processWallMs inclut lancement des sous-processus et probe ; ce n’est pas une latence de preview ou une mesure comparative de performance.',
      ],
    },
  };
  const json = JSON.stringify(report, null, 2) + '\n';
  if (opts.output) {
    mkdirSync(dirname(opts.output), { recursive: true });
    writeFileSync(opts.output, json, { flag: opts.overwrite ? 'w' : 'wx' });
    process.stderr.write(`${scope}: ${result} — ${opts.output}\n`);
  } else process.stdout.write(json);
  if (result === 'failed') process.exitCode = 1;
}

try { main(); }
catch (error) { process.stderr.write(`check-tala-transitions: ${error.message}\n`); process.exitCode = 1; }
