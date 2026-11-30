"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon, type IconName } from "../Icon";
import type { Send } from "../types";
import type { VideoItem } from "../Videos";
import { TimedTextControls, type TimedText } from "./TimedTextControls";
import { ChallengePicker } from "./Challenges";
import { CustomCover } from "./CustomCover";
import { transitionCatalog, transitionOverlap, transitionLength, transitionLimit, type Transition } from "./transitions";
import { CreationHistory } from "./project-history";
import { StudioRail, StickerPicker } from './StudioCatalog';
import { ClipThumbnail, TransitionPicker, TransitionDurationControl } from './TransitionPicker';
import { VfxOverlay, VfxPicker } from './VfxPicker';
import type { VfxEdit } from './vfx-catalog';
import { effectCatalog } from './effect-catalog';
import { textMotion, textStyles } from './text-motion';
import "./creation.css";
import { PrecisionTrim } from './PrecisionTrim';
type TextLayer = { text: string; x: number; y: number; color: string; sticker?: string };
const graphics = new Map<string, HTMLImageElement>();
async function loadGraphic(path: string) {
  if (graphics.get(path)?.complete) return;
  const image = new window.Image(); image.src = path;
  await image.decode(); graphics.set(path, image);
}
type Stroke = { points: { x: number; y: number }[]; color: string };
type Clip = { file: File; start: number; end?: number; speed: number; muted: boolean; cover?: number };
type Framing = { ratio: "9:16" | "1:1" | "16:9"; zoom: number; x: number; y: number };
const toolIcons: Record<string, IconName> = { text: "text", stickers: "sticker", draw: "pen", effects: "sparkles", trim: "scissors", speed: "speed", cover: "image", framing: "image", clips: "scissors", timed: "text" };
const newClip = (file: File): Clip => ({ file, start: 0, speed: 1, muted: false, cover: 0 });
const neutralGrading = { contrast: 1, saturation: 1, intensity: 1 };
type Project = { vfx?: VfxEdit; clips: Clip[]; selected: number; texts: TextLayer[]; strokes: Stroke[];
  framing?: Framing; timedTexts: TimedText[]; transition: Transition; transitionDuration?: number;
  grading: typeof neutralGrading; effect: string; graphicEffect?: string; graphicOpacity?: number };
const fileIdentities = new WeakMap<File, number>();
let nextFileIdentity = 0;
function projectKey(project: Project) {
  return JSON.stringify({ ...project, selected: undefined }, (_key, value) => {
    if (typeof File !== 'undefined' && value instanceof File) {
      if (!fileIdentities.has(value)) fileIdentities.set(value, ++nextFileIdentity);
      return fileIdentities.get(value);
    }
    return value;
  });
}
export function CreateVideo({
  csrf,
  send,
  close,
  completed,
}: {
  csrf: string;
  send: Send;
  close: () => void;
  completed: (id: string) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    stage = useRef<HTMLDivElement>(null),
    player = useRef<HTMLVideoElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    input = useRef<HTMLInputElement>(null),
    media = useRef<MediaStream | null>(null),
    recorder = useRef<MediaRecorder | null>(null),
    alive = useRef(true),
    abort = useRef<AbortController | null>(null),
    drawing = useRef(false);
  const cameraMuted = useRef(false);
  const [captureLimit, setCaptureLimit] = useState(180);
  const [timer, setTimer] = useState(0), [countdown, setCountdown] = useState(0);
  const arming = useRef(false);
  const [multi, setMulti] = useState(false), [takes, setTakes] = useState<File[]>([]);
  const [clips, setClips] = useState<Clip[]>([]), [clipIndex, setClipIndex] = useState(0);
  const [framing, setFraming] = useState<Framing>();
  const [timedTexts, setTimedTexts] = useState<TimedText[]>([]), [playhead, setPlayhead] = useState(0);
  const [transition, setTransition] = useState<Transition>("cut");
  const [transitionDuration, setTransitionDuration] = useState<number>();
  const [grading, setGrading] = useState(neutralGrading);
  const [graphicEffect, setGraphicEffect] = useState<string>();
  const [graphicOpacity, setGraphicOpacity] = useState(1);
  const [effectCategory, setEffectCategory] = useState('Animés'), [bypassEffects, setBypassEffects] = useState(false);
  const [vfx, setVfx] = useState<VfxEdit>();
  const [isPlaying, setIsPlaying] = useState(false);
  const [challengeId, setChallengeId] = useState("");
  const linkedChallenge = useRef("");
  const [customCover, setCustomCover] = useState<Blob>();
  const [draggingFile, setDraggingFile] = useState(false);
  const [step, setStep] = useState<"import" | "camera" | "edit" | "publish">("import"),
    [side, setSide] = useState<"user" | "environment">("environment"),
    [source, setSource] = useState(""),
    [recording, setRecording] = useState(false),
    [cameraReady, setCameraReady] = useState(false),
    [error, setError] = useState(""),
    [effect, setEffect] = useState("none"),
    [texts, setTexts] = useState<TextLayer[]>([]),
    [strokes, setStrokes] = useState<Stroke[]>([]),
    [tool, setTool] = useState(""),
    [color, setColor] = useState("#ffffff"),
    [text, setText] = useState(""),
    [duration, setDuration] = useState(0),
    [start, setStart] = useState(0),
    [end, setEnd] = useState(0),
    [speed, setSpeed] = useState(1),
    [muted, setMuted] = useState(false),
    [cover, setCover] = useState(0),
    [dimensions, setDimensions] = useState({ width: 720, height: 1280 }),
    [title, setTitle] = useState(""),
    [description, setDescription] = useState(""),
    [visibility, setVisibility] = useState("private"),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(""),
    [uploadId, setUploadId] = useState("");
  const [bounds, setBounds] = useState({ width: 1, height: 1 });
  const [historyPaused, setHistoryPaused] = useState(false);
  const [selectedLayer, setSelectedLayer] = useState<number | null>(null);
  const pendingEffectTime = useRef<number | null>(null);
  const file = clips[clipIndex]?.file;
  const editedClips = clips.map((clip, index) => index === clipIndex ? { ...clip, start, end: end || undefined, speed, muted, cover } : clip);
  const [history] = useState(() => new CreationHistory<Project>(projectKey));
  useSyncExternalStore(history.subscribe, history.getSnapshot, history.getSnapshot);
  const project: Project = { clips: editedClips, selected: clipIndex, texts, strokes, framing, timedTexts, transition, transitionDuration, grading, effect, graphicEffect, graphicOpacity, vfx };
  const recipeKey = projectKey(project);
  useEffect(() => {
    if (step !== 'edit' || !end) return;
    // Continuous drags share a checkpoint; discrete clicks remain separate.
    const focused = document.activeElement;
    const range = focused instanceof HTMLInputElement && focused.type === 'range';
    history.record(project, drawing.current || drag.current || range ? 'gesture:' + tool : '');
    // Only persistent recipe changes enter history, never the playback clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipeKey, step]);
  function restoreProject(value: Project | null) {
    if (!value) return;
    setSelectedLayer(null);
    player.current?.pause();
    setClips(value.clips);
    loadClip(value.clips[value.selected], value.selected);
    setHistoryPaused(true);
    setTexts(value.texts); setStrokes(value.strokes); setFraming(value.framing);
    setTimedTexts(value.timedTexts); setTransition(value.transition);
    setTransitionDuration(value.transitionDuration);
    setGrading(value.grading); setEffect(value.effect);
    setGraphicEffect(value.graphicEffect);
    setGraphicOpacity(value.graphicOpacity ?? 1);
    setVfx(value.vfx);
  }
  function replayEffect(value = vfx) {
    if (!value) return;
    setBypassEffects(false);
    let offset = 0, target = 0, targetStart = 0;
    for (let index = 0; index < editedClips.length; index++) {
      const at = offset - (index ? transitionOverlap(transition, transitionDuration) : 0);
      if (value.start >= at) { target = index; targetStart = at; }
      offset = at + ((editedClips[index].end ?? 0) - editedClips[index].start) / editedClips[index].speed;
    }
    const clip = editedClips[target], time = clip.start + (value.start - targetStart) * clip.speed;
    setHistoryPaused(false);
    if (target !== clipIndex) { pendingEffectTime.current = time; setClips(editedClips); loadClip(clip, target); }
    else if (player.current) { player.current.currentTime = time; setPlayhead(time); void player.current.play().catch(() => {}); }
  }
  function discoverDuration(seconds: number) {
    if (!file || !Number.isFinite(seconds) || seconds < 0.25) return;
    history.hydrate(value => ({ ...value, clips: value.clips.map(clip =>
      clip.file === file && !clip.end ? { ...clip, end: seconds } : clip) }));
  }
  const clipDurations = editedClips.map(clip => ((clip.end ?? clip.start) - clip.start) / clip.speed);
  const montageDuration = clipDurations.reduce((sum, duration) => sum + duration, 0) - transitionOverlap(transition, transitionDuration) * Math.max(0, clips.length - 1);
  const montageTime = Math.max(0, (playhead - start) / speed) + editedClips.slice(0, clipIndex).reduce((sum, clip) => sum + (clip.end ? (clip.end - clip.start) / clip.speed - transitionOverlap(transition, transitionDuration) : 0), 0);
  function chooseTransition(value: Transition) {
    player.current?.pause();
    setTransition(value);
    if (value !== 'cut') setTransitionDuration(Math.max(.1, Math.min(transitionLength(value, transitionDuration), Math.floor((transitionLimit(value, clipDurations) + .000001) * 20) / 20)));
  }
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    px: number;
    py: number;
  } | null>(null);
  useEffect(() => {
    if (step === "publish" || step === "import") return;
    const node = stage.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const box = entries[0].contentRect;
      setBounds({ width: box.width, height: box.height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [step]);
  const [ratioWidth, ratioHeight] = (framing?.ratio || "1:1").split(":").map(Number);
  const ratio = step === "camera" ? 9 / 16 : framing ? ratioWidth / ratioHeight : dimensions.width / dimensions.height;
  const frameWidth = Math.min(bounds.width, bounds.height * ratio),
    frameHeight = frameWidth / ratio;
  const previewScale = framing ? Math.max(frameWidth / dimensions.width, frameHeight / dimensions.height) * framing.zoom : 1;
  const cropStyle = step === "edit" && framing ? {
    width: dimensions.width * previewScale,
    height: dimensions.height * previewScale,
    left: (frameWidth - dimensions.width * previewScale) * framing.x,
    top: (frameHeight - dimensions.height * previewScale) * framing.y,
  } : undefined;
  const stopCamera = useCallback(() => {
    media.current?.getTracks().forEach((t) => t.stop());
    media.current = null;
    setCameraReady(false);
  }, []);
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.showModal();
    alive.current = true;
    const bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      alive.current = false;
      abort.current?.abort();
      if (recorder.current?.state === "recording") recorder.current.stop();
      media.current?.getTracks().forEach((t) => t.stop());
      document.body.style.overflow = bodyOverflow;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(""), 6500);
    return () => clearTimeout(timer);
  }, [error]);
  useEffect(() => {
    if (step !== "camera") return;
    let cancelled = false;
    void (async () => {
      try {
        stopCamera();
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: side },
              width: { ideal: 1080 },
              height: { ideal: 1920 },
            },
            audio: true,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: side } },
            audio: false,
          });
        }
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        media.current = stream;
        stream.getAudioTracks().forEach((track) => {
          track.enabled = !cameraMuted.current;
        });
        if (player.current) {
          player.current.srcObject = stream;
          await player.current.play();
        }
        setCameraReady(true);
      } catch {
        if (!cancelled)
          setError(
            "Caméra indisponible ou autorisation refusée. La galerie reste accessible.",
          );
      }
    })();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [step, side, stopCamera]);
  useEffect(
    () => () => {
      if (source) URL.revokeObjectURL(source);
    },
    [source],
  );
  function loadClip(clip: Clip, index: number) {
    setHistoryPaused(false);
    setClipIndex(index);
    setSource(URL.createObjectURL(clip.file));
    setStart(clip.start);
    setEnd(clip.end || 0);
    setSpeed(clip.speed);
    setMuted(clip.muted);
    setDuration(0);
    setCover(clip.cover ?? clip.start);
    setPlayhead(clip.start);
  }
  function choose(values: File[]) {
    setDraggingFile(false);
    if (!values.length) return;
    if (values.some((value) => value.type && !value.type.startsWith("video/"))) {
      setError("Choisissez un fichier vidéo MP4, MOV ou WebM.");
      return;
    }
    const adding = step === "edit" && clips.length > 0;
    const next = [...(adding ? editedClips : []), ...values.map(newClip)];
    if (next.length > 10 || next.some((clip) => !clip.file.size) || next.reduce((bytes, clip) => bytes + clip.file.size, 0) > 536870912) {
      setError("Le montage accepte jusqu’à 10 clips et 512 Mo au total.");
      return;
    }
    setError("");
    stopCamera();
    if (!adding) {
      history.reset();
      setGraphicEffect(undefined);
      setVfx(undefined);
      setTexts([]); setSelectedLayer(null); setStrokes([]);
      if (step !== "camera") setEffect("none");
      setFraming(undefined);
      setTimedTexts([]);
      setCustomCover(undefined);
      setChallengeId("");
      linkedChallenge.current = "";
      setTransition("cut");
      setTransitionDuration(undefined);
      setGrading(neutralGrading);
      setTitle(values[0].name.replace(/\.[^.]+$/, ""));
    }
    if (player.current) player.current.srcObject = null;
    setClips(next);
    loadClip(next[adding ? clips.length : 0], adding ? clips.length : 0);
    setUploadId("");
    setStep("edit");
  }
  async function capture() {
    if (arming.current) return;
    try {
      if (recording) {
        recorder.current?.stop();
        return;
      }
      if (!media.current || typeof MediaRecorder === "undefined")
        throw new Error(
          "Enregistrement non disponible dans ce navigateur. Utilisez la galerie.",
        );
      arming.current = true;
      for (let remaining = timer; remaining > 0; remaining--) {
        setCountdown(remaining);
        await new Promise((done) => setTimeout(done, 1000));
        if (!alive.current || !media.current) return;
      }
      setCountdown(0);
      const mime = [
        "video/mp4",
        "video/webm;codecs=vp8,opus",
        "video/webm",
      ].find((v) => MediaRecorder.isTypeSupported(v));
      const current = new MediaRecorder(
          media.current,
          mime ? { mimeType: mime } : undefined,
        ),
        chunks: Blob[] = [];
      recorder.current = current;
      current.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      current.onerror = () => {
        setRecording(false);
        setError("Enregistrement interrompu.");
      };
      const stopTimer = setTimeout(() => {
        if (current.state === "recording") current.stop();
      }, captureLimit * 1000);
      current.onstop = () => {
        clearTimeout(stopTimer);
        setRecording(false);
        if (!alive.current) return;
        const type = current.mimeType;
        const take = new File(
            chunks,
            "Mon moment." + (type.includes("mp4") ? "mp4" : "webm"),
            { type },
          );
        if (multi) {
          if (!take.size || takes.length >= 10 || takes.reduce((total, item) => total + item.size, take.size) > 536870912)
            setError("Limite de 10 prises et 512 Mo atteinte.");
          else setTakes((old) => [...old, take]);
        } else choose([take]);
      };
      current.start(1000);
      setRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Caméra indisponible.");
    } finally {
      arming.current = false;
      if (alive.current) setCountdown(0);
    }
  }
  const draw = useCallback(
    (target: HTMLCanvasElement, withoutEffects = false) => {
      const width = framing ? Math.min(1080, Math.round(1080 * ratio)) : dimensions.width,
        height = framing ? Math.round(width / ratio) : dimensions.height;
      target.width = width;
      target.height = height;
      const ctx = target.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      if (graphicEffect && !withoutEffects) {
        const image = graphics.get('/studio/effects/' + graphicEffect + '.png');
        if (image) { ctx.globalAlpha = graphicOpacity; ctx.drawImage(image, 0, 0, width, height); ctx.globalAlpha = 1; }
      }
      if (!withoutEffects && (effect === "warm" || effect === "cool")) {
        ctx.fillStyle = effect === "warm" ? "#ffad5533" : "#6d9dff2e";
        ctx.fillRect(0, 0, width, height);
      }
      if (!withoutEffects && effect === "vignette") {
        const gradient = ctx.createRadialGradient(
          width / 2,
          height / 2,
          Math.min(width, height) * 0.15,
          width / 2,
          height / 2,
          Math.max(width, height) * 0.7,
        );
        gradient.addColorStop(0, "#0000");
        gradient.addColorStop(1, "#000a");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
      }
      for (const stroke of strokes) {
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = width * 0.014;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        stroke.points.forEach((p, i) => {
          if (i) ctx.lineTo(p.x * width, p.y * height);
          else ctx.moveTo(p.x * width, p.y * height);
        });
        ctx.stroke();
      }
      ctx.font = `700 ${Math.round(width * 0.06)}px sans-serif`;
      ctx.textBaseline = "top";
      for (const layer of texts) {
        if (layer.sticker) {
          const image = graphics.get('/studio/stickers/' + layer.sticker + '.png');
          if (image) ctx.drawImage(image, layer.x * width, layer.y * height, width * .24, width * .24);
          continue;
        }
        ctx.fillStyle = layer.color;
        ctx.shadowColor = "#000b";
        ctx.shadowBlur = 3;
        ctx.fillText(
          layer.text,
          layer.x * width,
          layer.y * height,
          width * 0.9,
        );
      }
    },
    [dimensions, effect, framing, ratio, strokes, texts, graphicEffect, graphicOpacity],
  );
  useEffect(() => {
    let active = true;
    const paths = texts.flatMap(layer => layer.sticker ? ['/studio/stickers/' + layer.sticker + '.png'] : []);
    if (graphicEffect) paths.push('/studio/effects/' + graphicEffect + '.png');
    void Promise.all(paths.map(loadGraphic)).then(() => { if (active && canvas.current) draw(canvas.current, bypassEffects && tool === 'effects'); }).catch(() => setError('Une ressource graphique ne peut pas être chargée.'));
    return () => { active = false; };
  }, [draw, step, texts, graphicEffect, bypassEffects, tool]);
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  }
  async function publish() {
    if (!file || !duration || busy) return;
    setBusy(true);
    setError("");
    abort.current = new AbortController();
    const signal = abort.current.signal;
    const bundle = clips.length > 1 ? new Blob(editedClips.map((clip) => clip.file)) : file;
    const recipe = clips.length > 1
      ? { clips: editedClips.map(({ file: part, start, end, speed, muted }) => ({ start, end, speed, muted, bytes: part.size })), transition, transitionDuration }
      : { start, end, speed, muted };
    try {
      let item = (await send(
        uploadId ? "/api/videos/" + uploadId : "/api/videos",
        uploadId ? "GET" : "POST",
        uploadId
          ? undefined
          : {
              title: title.trim(),
              description,
              visibility,
              kind: montageDuration <= 180 ? "short" : "long",
              size: bundle.size,
              thumbnailTime: clips.length > 1 ? 0 : Math.max(0, Math.min(montageDuration - 0.05, (cover - start) / speed)),
              editRecipe: {
                ...recipe,
                framing,
                ...(customCover ? { customCover: true } : {}),
                ...(grading !== neutralGrading ? { grading } : {}),
                ...(timedTexts.length ? { timedTexts } : {}),
                ...(vfx ? { vfx } : {}),
                overlay:
                  !!graphicEffect || effect !== "none" || texts.length > 0 || strokes.length > 0,
              },
            },
      )) as VideoItem;
      setUploadId(item.id);
      for (let offset = item.uploadedBytes; offset < bundle.size;) {
        if (signal.aborted) throw new Error("Envoi suspendu.");
        setProgress("Envoi " + Math.round((offset / bundle.size) * 100) + " %");
        const response = await fetch(`/api/videos/${item.id}/content`, {
          method: "PUT",
          headers: {
            "content-type": "application/octet-stream",
            "upload-offset": String(offset),
            "x-csrf-token": csrf,
          },
          body: bundle.slice(offset, offset + item.chunkBytes),
          signal,
        });
        const value = await response.json();
        if (!response.ok) throw new Error(value.message || "Envoi interrompu.");
        item = value;
        if (!Number.isSafeInteger(item.uploadedBytes) || item.uploadedBytes <= offset || item.uploadedBytes > bundle.size)
          throw new Error("Position d’envoi invalide. Réessayez.");
        offset = item.uploadedBytes;
      }
      if (graphicEffect || effect !== "none" || texts.length || strokes.length) {
        setProgress("Préparation du montage…");
        const art = document.createElement("canvas");
        await Promise.all([
          ...texts.flatMap(layer => layer.sticker ? ['/studio/stickers/' + layer.sticker + '.png'] : []),
          ...(graphicEffect ? ['/studio/effects/' + graphicEffect + '.png'] : []),
        ].map(loadGraphic));
        draw(art);
        const blob = await new Promise<Blob>((resolve, reject) =>
          art.toBlob(
            (value) =>
              value ? resolve(value) : reject(new Error("Export impossible.")),
            "image/png",
          ),
        );
        if (blob.size > 4194304)
          throw new Error("Le montage dépasse 4 Mo. Réduisez les dessins.");
        if (signal.aborted) throw new Error("Envoi suspendu.");
        const response = await fetch(`/api/videos/${item.id}/overlay`, {
          method: "PUT",
          headers: { "content-type": "image/png", "x-csrf-token": csrf },
          body: blob,
          signal,
        });
        if (!response.ok)
          throw new Error(
            (await response.json()).message || "Export interrompu.",
          );
      }
      if (customCover && ["draft", "uploading"].includes(item.status)) {
        const response = await fetch(`/api/videos/${item.id}/cover`, {
          method: "PUT",
          headers: { "content-type": "image/png", "x-csrf-token": csrf },
          body: customCover,
          signal,
        });
        if (!response.ok) throw new Error((await response.json()).message || "Couverture non envoyée.");
      }
      if (signal.aborted) throw new Error("Envoi suspendu.");
      if (challengeId !== linkedChallenge.current && ["draft", "uploading"].includes(item.status)) {
        await send(`/api/community/videos/${item.id}/discovery-links`, "PUT", { challengeId: challengeId || null });
        linkedChallenge.current = challengeId;
      }
      await send(`/api/videos/${item.id}/complete`, "POST", {});
      if (alive.current) await completed(item.id);
    } catch (e) {
      if (alive.current)
        setError(e instanceof Error ? e.message : "Envoi interrompu.");
    } finally {
      if (alive.current) {
        setBusy(false);
        setProgress("");
      }
    }
  }
  return (
    <dialog
      ref={dialog}
      className={"creation-dialog" + (draggingFile ? " is-dragging-file" : "")}
      onDragOver={event => { if (busy || recording || step === "publish") return; event.preventDefault(); event.dataTransfer.dropEffect = "copy"; setDraggingFile(true); }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDraggingFile(false); }}
      onDrop={event => { event.preventDefault(); setDraggingFile(false); if (busy || recording || countdown || step === "publish") return; choose(Array.from(event.dataTransfer.files)); }}
      data-stage={step}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy && !recording && !countdown) close();
      }}
      aria-label="Créer une vidéo"
    >
      <header className="creation-header">
        <button
          aria-label="Fermer la création"
          disabled={busy || recording || !!countdown}
          onClick={close}
        >
          <Icon name="close" size={20} />
        </button>
        {step === "camera" ? (
          <button
            className="camera-sound"
            aria-label={
              muted ? "Activer le son original" : "Couper le son original"
            }
            disabled={recording}
            onClick={() => {
              const value = !muted;
              cameraMuted.current = value;
              setMuted(value);
              media.current?.getAudioTracks().forEach((track) => {
                track.enabled = !value;
              });
            }}
          >
            ♪ {muted ? "Sans son" : "Son original"}
          </button>
        ) : (
          <strong>{step === "import" ? "Créer une vidéo" : step === "edit" ? "Votre montage" : "Publier"}</strong>
        )}
        <span>
          {(step === "edit" || step === "publish") && Math.round(montageDuration) + " s"}
        </span>
      </header>
      {error && (
        <button
          className="creation-toast"
          role="alert"
          onClick={() => setError("")}
        >
          {error} ×
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="video/*"
        multiple
        hidden
        onChange={(e) => {
          choose(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <nav className="creation-steps" aria-label="Étapes de création">{[["import", "Importer"], ["edit", "Prévisualiser"], ["publish", "Préparer la publication"]].map(([value, label], index) => <span key={value} aria-current={step === value || (step === "camera" && value === "import") ? "step" : undefined}><b>{index + 1}</b>{label}</span>)}</nav>
      {step === "import" ? <section className="creation-import">
        <span className="eyebrow">VOTRE REGARD MÉRITE D’ÊTRE PARTAGÉ</span>
        <h1>Une histoire à raconter.</h1><p>Importez votre vidéo, trouvez le bon rythme, puis choisissez comment la partager.</p>
        <button type="button" className="creation-dropzone" onClick={() => input.current?.click()}><Icon name="plus" size={36} /><strong>Déposez votre vidéo ici</strong><span>ou choisissez un fichier</span><small>MP4, MOV, WebM · 512 Mo maximum</small></button>
        <div className="creation-import-alternative"><span>Un moment à capturer ?</span><button type="button" onClick={() => setStep("camera")}>Ouvrir la caméra</button></div>
      </section> : step === "publish" ? (
        <form
          className="creation-publication"
          onSubmit={(e) => {
            e.preventDefault();
            void publish();
          }}
        >
          <button
            type="button"
            disabled={busy || !!uploadId}
            onClick={() => setStep("edit")}
          >
            ← Modifier le montage
          </button>
          <h2>Prête à partager.</h2>
          {file && <div className="publication-file"><Icon name="play" /><span><strong>{file.name}</strong><small>{(file.size / 1048576).toFixed(1)} Mo · {Math.round((end - start) / speed)} s</small></span></div>}
          {busy && <p role="status" className="publication-status">{progress || "Préparation de l’envoi…"}</p>}
          <label>
            Titre
            <input
              required
              maxLength={140}
              value={title}
              disabled={busy || !!uploadId}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Légende
            <textarea
              maxLength={5000}
              value={description}
              disabled={busy || !!uploadId}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label>
            Qui peut regarder ?
            <select
              value={visibility}
              disabled={busy || !!uploadId}
              onChange={(e) => setVisibility(e.target.value)}
            >
              <option value="public">Tout le monde</option>
              <option value="private">Moi uniquement</option>
              <option value="unlisted">Par lien</option>
            </select>
          </label>
          <CustomCover value={customCover} change={setCustomCover} disabled={busy || !!uploadId} onError={setError} />
          <ChallengePicker value={challengeId} change={setChallengeId} disabled={busy} />
          <button className="creation-primary" disabled={busy}>
            {busy
              ? progress
              : uploadId
                ? "Reprendre l’envoi"
                : "Envoyer ma vidéo"}
          </button>
          <p>
            Après la préparation, vérifiez votre vidéo puis confirmez sa
            publication.
          </p>
        </form>
      ) : (
        <>
          <div className="creation-stage" ref={stage}>
            <div
              className="creation-frame"
              style={{
                width: frameWidth,
                height: frameHeight,
              }}
            >
              <video
                key={step === "camera" ? "camera" : source}
                ref={player}
                src={step === "edit" ? source : undefined}
                style={step === "edit" ? { ...cropStyle, filter: bypassEffects && tool === 'effects' ? 'none' : `contrast(${1 + (grading.contrast - 1) * grading.intensity}) saturate(${1 + (grading.saturation - 1) * grading.intensity})` } : undefined}
                autoPlay={!historyPaused}
                playsInline
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                muted={step === "camera" || muted}
                loop={step === "camera"}
                onDurationChange={(e) => {
                  const v = e.currentTarget;
                  if (
                    step === "edit" &&
                    Number.isFinite(v.duration) &&
                    v.duration >= 0.25
                  ) {
                    discoverDuration(v.duration);
                    setDuration(v.duration);
                    setEnd((old) => old || v.duration);
                    if (v.currentTime > v.duration) {
                      v.currentTime = 0;
                      void v.play().catch(() => {});
                    }
                  }
                }}
                onLoadedMetadata={(e) => {
                  if (step !== "edit") return;
                  const v = e.currentTarget;
                  if (Number.isFinite(v.duration) && v.duration < 0.25) {
                    setError("Cette vidéo ne peut pas être montée.");
                    return;
                  }
                  if (Number.isFinite(v.duration)) {
                    discoverDuration(v.duration);
                    setDuration(v.duration);
                    setEnd((old) => old || v.duration);
                  } else {
                    v.currentTime = 1e10;
                  }
                  const scale = Math.min(
                    1,
                    1920 / Math.max(v.videoWidth, v.videoHeight),
                  );
                  setDimensions({
                    width: Math.max(16, Math.round(v.videoWidth * scale)),
                    height: Math.max(16, Math.round(v.videoHeight * scale)),
                  });
                  v.playbackRate = speed;
                  if (pendingEffectTime.current !== null) { v.currentTime = pendingEffectTime.current; pendingEffectTime.current = null; } else if (start > 0 && Number.isFinite(v.duration)) v.currentTime = start;
                }}
                onTimeUpdate={(e) => {
                  if (step === "edit") setPlayhead(e.currentTarget.currentTime);
                  if (
                    step === "edit" &&
                    end &&
                    e.currentTarget.currentTime >= end
                  )
                    e.currentTarget.currentTime = start;
                }}
                onEnded={() => {
                  if (player.current) {
                    player.current.currentTime = start;
                    void player.current.play();
                  }
                }}
                onClick={() => {
                  if (step === "edit" && player.current) {
                    if (player.current.paused) void player.current.play();
                    else player.current.pause();
                  }
                }}
                onError={() => {
                  if (step === "edit")
                    setError(
                      "Ce format ne peut pas être prévisualisé. Essayez un MP4.",
                    );
                }}
              />
              {step === 'edit' && <VfxOverlay value={bypassEffects && tool === 'effects' ? undefined : vfx} time={montageTime} width={frameWidth} height={frameHeight} playing={isPlaying} />}
              {step === "camera" ? (
                <div className={"camera-effect " + effect} />
              ) : (
                <canvas
                  ref={canvas}
                  className={tool === "draw" ? "drawing" : ""}
                  style={{ pointerEvents: tool === "draw" ? "auto" : "none" }}
                  onPointerDown={(e) => {
                    if (strokes.length >= 40) return;
                    drawing.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setStrokes((old) => [
                      ...old,
                      { color, points: [point(e)] },
                    ]);
                  }}
                  onPointerMove={(e) => {
                    if (drawing.current) {
                      const p = point(e);
                      setStrokes((old) =>
                        old.map((s, i) =>
                          i === old.length - 1 && s.points.length < 300
                            ? { ...s, points: [...s.points, p] }
                            : s,
                        ),
                      );
                    }
                  }}
                  onPointerUp={() => {
                    drawing.current = false;
                  }}
                  onPointerCancel={() => {
                    drawing.current = false;
                  }}
                />
              )}
              {step === "edit" && <div className="creation-timed-preview" style={{ fontSize: Math.max(8, Math.min(frameHeight * 0.052, frameWidth * 0.08)) }}>
                {timedTexts.filter((layer) => montageTime >= layer.start && montageTime < layer.end).map((layer, index) => {
                  const motion = textMotion(layer, montageTime), preset = textStyles.find(item => item.id === layer.style);
                  return <div key={index} style={{ opacity: motion.opacity, transform: `translate(${motion.x * frameWidth}px, ${motion.y * frameHeight}px) scale(${motion.scale})`, transformOrigin: 'center bottom', ...(preset ? { color: preset.color, textShadow: `0 0 ${preset.border}px ${preset.outline}`, fontStyle: preset.italic ? 'italic' : 'normal' } : {}) }}>{layer.text}</div>;
                })}
              </div>}
              {step === "edit" &&
                tool !== "draw" &&
                texts.map((layer, id) => (
                  <button
                    className="creation-text-handle"
                    key={id}
                    aria-label={layer.sticker ? 'Sélectionner le sticker ' + layer.sticker : "Déplacer le texte " + layer.text}
                    aria-pressed={selectedLayer === id}
                    onClick={() => setSelectedLayer(id)}
                    style={{
                      left: layer.x * frameWidth,
                      top: layer.y * frameHeight,
                      fontSize: frameWidth * (layer.sticker ? .24 : .06),
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); setTexts(old => old.filter((_, index) => index !== id)); setSelectedLayer(null); return; }
                      const delta = {
                        ArrowLeft: [-0.01, 0],
                        ArrowRight: [0.01, 0],
                        ArrowUp: [0, -0.01],
                        ArrowDown: [0, 0.01],
                      }[e.key];
                      if (delta) {
                        e.preventDefault();
                        setTexts((old) =>
                          old.map((t, i) =>
                            i === id
                              ? {
                                  ...t,
                                  x: Math.max(0, Math.min(0.9, t.x + delta[0])),
                                  y: Math.max(0, Math.min(0.9, t.y + delta[1])),
                                }
                              : t,
                          ),
                        );
                      }
                    }}
                    onPointerDown={(e) => {
                      setSelectedLayer(id);
                      e.currentTarget.setPointerCapture(e.pointerId);
                      drag.current = {
                        id,
                        x: layer.x,
                        y: layer.y,
                        px: e.clientX,
                        py: e.clientY,
                      };
                    }}
                    onPointerMove={(e) => {
                      const value = drag.current;
                      if (!value || value.id !== id) return;
                      setTexts((old) =>
                        old.map((t, i) =>
                          i === id
                            ? {
                                ...t,
                                x: Math.max(
                                  0,
                                  Math.min(
                                    0.9,
                                    value.x +
                                      (e.clientX - value.px) / frameWidth,
                                  ),
                                ),
                                y: Math.max(
                                  0,
                                  Math.min(
                                    0.9,
                                    value.y +
                                      (e.clientY - value.py) / frameHeight,
                                  ),
                                ),
                              }
                            : t,
                        ),
                      );
                    }}
                    onPointerUp={() => {
                      drag.current = null;
                    }}
                    onPointerCancel={() => {
                      drag.current = null;
                    }}
                  >
                    {layer.text}
                  </button>
                ))}
            </div>
            {step === 'edit' && selectedLayer !== null && texts[selectedLayer] && <div className="creation-layer-actions">
              <span>{texts[selectedLayer].sticker ? 'Sticker sélectionné' : 'Texte sélectionné'}</span>
              <button aria-label={texts[selectedLayer].sticker ? 'Supprimer le sticker sélectionné' : 'Supprimer le texte sélectionné'} onClick={() => { setTexts(old => old.filter((_, index) => index !== selectedLayer)); setSelectedLayer(null); }}>Supprimer</button>
              <button aria-label="Désélectionner l’élément" onClick={() => setSelectedLayer(null)}>Terminer</button>
            </div>}
            {step === "edit" && (
              <nav className="creation-tools" aria-label="Outils de montage" hidden={!!tool}>
                <StudioRail label="Outils de montage">
                {[
                  ["text", "Aa", "Texte"],
                  ["stickers", "☺", "Stickers"],
                  ["draw", "✎", "Dessiner"],
                  ["effects", "✦", "Effets"],
                  ["trim", "✂", "Découper"],
                  ["speed", "1×", "Vitesse"],
                  ["cover", "▣", "Couverture"],
                  ["clips", "▤", "Séquences"],
                  ["framing", "▣", "Recadrer"],
                  ["timed", "Aa", "Texte minuté"],
                ].map(([id, , label]) => (
                  <button
                    key={id}
                    aria-pressed={tool === id}
                    aria-label={label}
                    onClick={() => setTool((v) => (v === id ? "" : id))}
                  >
                    <Icon name={toolIcons[id]} size={24} />
                    {label}
                  </button>
                ))}
                <button onClick={() => setMuted((v) => !v)}>
                  {muted ? "Son coupé" : "Son activé"}
                </button>
                </StudioRail>
              </nav>
            )}
            {step === "camera" && (
              <button
                className="camera-flip"
                aria-label="Changer de caméra"
                disabled={recording || !!countdown}
                onClick={() =>
                  setSide((v) => (v === "user" ? "environment" : "user"))
                }
              >
                ↻
              </button>
            )}
            {!!tool && step === "edit" && (
              <section className={'creation-panel' + (['clips', 'effects'].includes(tool) ? ' creation-panel-clips' : '')}>
                <button
                  className="panel-close"
                  aria-label="Fermer les outils"
                  onClick={() => { setBypassEffects(false); setTool(""); }}
                >
                  ×
                </button>
                {tool === 'clips' && clips.length > 1 && <TransitionDurationControl value={transition} duration={transitionDuration}
                  maxDuration={transitionLimit(transition, clipDurations)} change={value => { player.current?.pause(); setTransitionDuration(value); }} />}
                {tool === 'effects' && <div className="creation-effect-tabs">
                  <StudioRail label="Catégories d’effets">{['Animés', 'Lumières', 'Ambiances', 'Cadres', 'Textures', 'Couleur'].map(category => <button key={category} aria-label={'Effets ' + category} aria-pressed={effectCategory === category} onClick={() => setEffectCategory(category)}>{category}</button>)}</StudioRail>
                  <button onClick={() => setBypassEffects(value => !value)} aria-pressed={bypassEffects}>{bypassEffects ? 'Afficher les effets' : 'Comparer sans effets'}</button>
                </div>}
                <div className="creation-panel-scroll">
                {tool === "text" && (
                  <>
                    <label>
                      Votre texte
                      <input
                        maxLength={80}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                      />
                    </label>
                    <input
                      aria-label="Couleur du texte"
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                    />
                    <button
                      disabled={texts.length >= 8 || !text.trim()}
                      onClick={() => {
                        setTexts((old) => [
                          ...old,
                          {
                            text: text.trim(),
                            x: 0.1,
                            y: 0.15 + old.length * 0.08,
                            color,
                          },
                        ]);
                        setText("");
                        setTool("");
                      }}
                    >
                      Ajouter
                    </button>
                    <button onClick={() => setTexts((old) => old.slice(0, -1))}>
                      Retirer le dernier texte
                    </button>
                    <button disabled={!text.trim() || timedTexts.length >= 8} onClick={() => {
                      setTimedTexts(old => [...old, { text: text.trim(), start: 0, end: Math.min(3, montageDuration), animation: 'fade', style: 'classic' }]);
                      setClips(editedClips); loadClip(editedClips[0], 0); setHistoryPaused(true);
                      setText(''); setTool('timed');
                    }}>Créer un texte animé</button>
                  </>
                )}
                {tool === 'stickers' && <StickerPicker add={sticker => {
                  if (texts.length >= 8) { setError('Huit textes ou stickers maximum.'); return; }
                  setSelectedLayer(texts.length); setTexts(old => [...old, { sticker, text: '✦', x: .35, y: .4, color: '#fff' }]); setTool('');
                }} />}
                {tool === "stickers" &&
                  ["❤️", "🔥", "✨", "😂", "👏", "🎉"].map((emoji) => (
                    <button
                      key={emoji}
                      disabled={texts.length >= 8}
                      onClick={() => {
                        setTexts((old) => [
                          ...old,
                          {
                            text: emoji,
                            x: 0.35,
                            y: 0.3 + old.length * 0.08,
                            color: "#ffffff",
                          },
                        ]);
                        setTool("");
                      }}
                    >
                      {emoji}
                    </button>
                  ))}
                {tool === "draw" && (
                  <>
                    <label>
                      Couleur
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                      />
                    </label>
                    <button
                      onClick={() => setStrokes((old) => old.slice(0, -1))}
                    >
                      Annuler le trait
                    </button>
                    <button onClick={() => setStrokes([])}>Tout effacer</button>
                  </>
                )}
                {tool === "effects" && (
                  <div className="creation-frame-tools">
                    {effectCategory === 'Animés' && <VfxPicker value={vfx} total={montageDuration} replay={() => replayEffect()} change={value => { setVfx(value); setBypassEffects(false); if (value && (!vfx || vfx.id !== value.id)) replayEffect(value); }} />}
                    {!['Animés', 'Couleur'].includes(effectCategory) && <>
                      <div className="studio-effects-grid">{effectCatalog.filter(item => item.category === effectCategory).map(item => <button className="studio-effect-preview" key={item.id} aria-label={item.label} aria-pressed={graphicEffect === item.id} onClick={() => { setBypassEffects(false); setGraphicEffect(item.id); setGraphicOpacity(.45); }}>
                        <ClipThumbnail clip={editedClips[clipIndex]} /><span className="studio-effect-image" style={{ backgroundImage: `url(/studio/effects/${item.id}.png)`, opacity: .45 }} /><span className="studio-effect-name">{item.label}</span>
                      </button>)}</div>
                      {graphicEffect && <><small>Actif : {effectCatalog.find(item => item.id === graphicEffect)?.label}</small><label>Intensité du décor<input type="range" min={0} max={1} step={.01} value={graphicOpacity} onChange={event => setGraphicOpacity(Number(event.target.value))} /></label><button onClick={() => setGraphicEffect(undefined)}>Retirer le décor</button></>}
                    </>}
                    {effectCategory === 'Couleur' && <>
                    <Effects value={effect} change={setEffect} />
                    {([['contrast', 'Contraste', 0.75, 1.5], ['saturation', 'Saturation', 0, 2], ['intensity', 'Intensité', 0, 1]] as const).map(([key, label, min, max]) => (
                      <label key={key}>{label}<input type="range" min={min} max={max} step={0.01} value={grading[key]} onChange={(event) => setGrading({ ...grading, [key]: Number(event.target.value) })} /></label>
                    ))}
                    <button onClick={() => setGrading(neutralGrading)}>Réinitialiser la couleur</button>
                    </>}
                  </div>
                )}{" "}
                {tool === "speed" &&
                  [0.5, 1, 1.5, 2].map((value) => (
                    <button
                      aria-pressed={speed === value}
                      key={value}
                      onClick={() => {
                        setSpeed(value);
                        if (player.current) player.current.playbackRate = value;
                      }}
                    >
                      {value}×
                    </button>
                  ))}
                {tool === "trim" && file && duration > 0 && <PrecisionTrim file={file} duration={duration} start={start} end={end} change={(a, b) => { setStart(a); setEnd(b); setCover(value => Math.max(a, Math.min(b - .05, value))); player.current?.pause(); if (player.current) player.current.currentTime = a !== start ? a : Math.max(a, b - .001); }} preview={seconds => { player.current?.pause(); if (player.current) player.current.currentTime = seconds; }} />}
                {tool === "framing" && (
                  <div className="creation-frame-tools">
                    <strong>Recadrer</strong>
                    <div className="creation-tool-row" aria-label="Modèles TALA">
                      <button onClick={() => { setFraming({ ratio: "9:16", zoom: 1, x: 0.5, y: 0.5 }); setGrading({ contrast: 1.1, saturation: 1.2, intensity: 0.7 }); }}>Portrait lumineux</button>
                      <button onClick={() => { setFraming({ ratio: "1:1", zoom: 1, x: 0.5, y: 0.5 }); setGrading({ contrast: 1.2, saturation: 0, intensity: 1 }); }}>Carré noir et blanc</button>
                    </div>
                    <div className="creation-tool-row">
                      <button aria-pressed={!framing} onClick={() => setFraming(undefined)}>Original</button>
                      {(["9:16", "1:1", "16:9"] as const).map((value) => <button key={value} aria-pressed={framing?.ratio === value} onClick={() => setFraming({ ratio: value, zoom: 1, x: 0.5, y: 0.5 })}>{value}</button>)}
                    </div>
                    {framing && ([['zoom', 'Zoom', 1, 3], ['x', 'Position horizontale', 0, 1], ['y', 'Position verticale', 0, 1]] as const).map(([key, label, min, max]) => (
                      <label key={key}>{label}<input type="range" min={min} max={max} step={0.01} value={framing[key]} onChange={(event) => setFraming({ ...framing, [key]: Number(event.target.value) })} /></label>
                    ))}
                  </div>
                )}
                {tool === "timed" && <TimedTextControls layers={timedTexts} change={setTimedTexts} seconds={montageTime} />}
                {tool === "clips" && (
                  <div className="creation-frame-tools">
                    <strong>Séquences</strong>
                    <button onClick={() => input.current?.click()} disabled={clips.length >= 10}>Ajouter des clips</button>
                    <ol className="creation-clips">
                      {editedClips.map((clip, index) => (
                        <li key={index}>
                          <button className="creation-clip-button" aria-pressed={index === clipIndex} onClick={() => { if (index !== clipIndex) { setClips(editedClips); loadClip(clip, index); } }}><ClipThumbnail clip={clip} /><span>Clip {index + 1}{clip.end ? "" : " · à ouvrir"}</span></button>
                          {[-1, 1].map((delta) => <button key={delta} aria-label={`Déplacer le clip ${index + 1} ${delta < 0 ? "avant" : "après"}`} disabled={index + delta < 0 || index + delta >= clips.length} onClick={() => {
                            const next = [...editedClips], to = index + delta;
                            [next[index], next[to]] = [next[to], next[index]];
                            setClips(next);
                            setClipIndex(clipIndex === index ? to : clipIndex === to ? index : clipIndex);
                          }}>{delta < 0 ? "↑" : "↓"}</button>)}
                          <button aria-label={`Supprimer le clip ${index + 1}`} disabled={clips.length < 2} onClick={() => {
                            const next = editedClips.filter((_, position) => index !== position);
                            setClips(next);
                            if (index === clipIndex) loadClip(next[Math.min(index, next.length - 1)], Math.min(index, next.length - 1));
                            else if (index < clipIndex) setClipIndex(clipIndex - 1);
                            if (next.length < 2) setTransition("cut");
                          }}>×</button>
                        </li>
                      ))}
                    </ol>
                    {clips.length > 1 && <label>Transition<select value={transition} onChange={(event) => chooseTransition(event.target.value as Transition)}>{transitionCatalog.map(({ id, label, detail }) => <option key={id} value={id}>{label} · {detail}</option>)}</select></label>}
                    {editedClips.length > 1 && <TransitionPicker before={editedClips[0]} after={editedClips[1]} value={transition} duration={transitionDuration} change={chooseTransition} send={send} />}
                  </div>
                )}
                {tool === "cover" && (
                  <label>
                    Couverture · {cover.toFixed(1)} s
                    <input
                      type="range"
                      min={start}
                      max={Math.max(start, end - 0.05)}
                      step={0.1}
                      value={cover}
                      onChange={(e) => {
                        setCover(Number(e.target.value));
                        if (player.current) {
                          player.current.pause();
                          player.current.currentTime = Number(e.target.value);
                        }
                      }}
                    />
                  </label>
                )}
                </div>
              </section>
            )}
          </div>
          <footer className="creation-footer">
            {step === "camera" ? (
              <>
                {countdown > 0 && <div className="camera-countdown" role="status">{countdown}</div>}
                <div className="camera-sequences">
                  <button disabled={recording || !!countdown} onClick={() => setTimer((value) => value === 0 ? 3 : value === 3 ? 10 : 0)} aria-label={`Minuteur : ${timer ? timer + " secondes" : "désactivé"}`}>{timer ? timer + " s" : "Minuteur"}</button>
                  <button disabled={recording || !!countdown || takes.length > 0} aria-pressed={multi} onClick={() => setMulti((value) => !value)}>Prises multiples</button>
                  {takes.length > 0 && <>
                    <button disabled={recording || !!countdown} onClick={() => setTakes((old) => old.slice(0, -1))}>Annuler la prise</button>
                    <button disabled={recording || !!countdown} onClick={() => choose(takes)}>Monter ({takes.length})</button>
                  </>}
                </div>
                <div className="camera-durations">
                  {[180, 60, 15].map((value) => (
                    <button
                      key={value}
                      aria-label={"Durée " + value + " secondes"}
                      aria-pressed={captureLimit === value}
                      disabled={recording}
                      onClick={() => setCaptureLimit(value)}
                    >
                      {value === 180 ? "3 min" : value + " s"}
                    </button>
                  ))}
                </div>
                <Effects
                  value={effect}
                  change={setEffect}
                  disabled={recording}
                />
                <div className="capture-controls">
                  <span />
                  <button
                    className="camera-shutter"
                    aria-label={
                      recording
                        ? "Terminer l’enregistrement"
                        : "Enregistrer une vidéo"
                    }
                    disabled={!cameraReady || !!countdown || (!recording && takes.length >= 10)}
                    onClick={() => void capture()}
                  >
                    <span className={recording ? "is-recording" : ""} />
                  </button>
                  <span />
                </div>
              </>
            ) : (
              <>
                <div className="creation-history" role="group" aria-label="Historique du montage">
                  <button aria-label="Annuler la modification" title="Annuler la modification" disabled={!history.canUndo}
                    onClick={() => restoreProject(history.undo())}>↶ <span>Annuler</span></button>
                  <button aria-label="Refaire la modification" title="Refaire la modification" disabled={!history.canRedo}
                    onClick={() => restoreProject(history.redo())}>↷ <span>Rétablir</span></button>
                </div>
                <button
                  className="creation-primary"
                  disabled={!duration}
                  onClick={() => {
                    if (editedClips.some((clip) => !clip.end)) {
                      setTool("clips"); setError("Ouvrez chaque séquence pour vérifier sa durée avant de continuer."); return;
                    }
                    if (transition !== 'cut' && transitionDuration !== undefined && transitionDuration > transitionLimit(transition, clipDurations) + .000001) {
                      setTool("clips"); setError("Réduisez la durée de transition ou rallongez les séquences."); return;
                    }
                    if (timedTexts.some((layer) => layer.end > montageDuration + 0.05)) {
                      setTool("timed"); setError("La fin du texte doit se trouver dans le montage."); return;
                    }
                    if (vfx && vfx.start + vfx.duration > montageDuration + .05) { setTool('effects'); setError('Le VFX dépasse la durée du montage. Ajustez son début ou sa durée.'); return; }
                    player.current?.pause();
                    setTool("");
                    setStep("publish");
                  }}
                >
                  Suivant →
                </button>
              </>
            )}
          </footer>
          {step === "camera" && (
            <div className="camera-bottom">
              <button
                aria-label="Ouvrir la galerie"
                disabled={recording || !!countdown || takes.length > 0}
                onClick={() => input.current?.click()}
              >
                ▧
              </button>
              <strong>CAMÉRA</strong>
              <button
                aria-label="Créer depuis la galerie"
                disabled={recording || !!countdown || takes.length > 0}
                onClick={() => input.current?.click()}
              >
                CRÉER
              </button>
            </div>
          )}
        </>
      )}
    </dialog>
  );
}
function Effects({
  value,
  change,
  disabled,
}: {
  value: string;
  change: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="creation-effects">
      {[
        ["none", "Normal"],
        ["warm", "Soleil"],
        ["cool", "Azur"],
        ["vignette", "Cinéma"],
      ].map(([id, label]) => (
        <button
          key={id}
          disabled={disabled}
          aria-pressed={value === id}
          onClick={() => change(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
