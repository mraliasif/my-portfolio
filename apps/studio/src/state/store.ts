import { create } from 'zustand';
import { AMBIENT_IDS, ambientInfo, type AmbientId } from '../ambient/catalog.ts';
import { computePeaks, outline } from '../audio/peaks.ts';
import { player, SAMPLE_RATE, synth, type TrackAudio } from '../audio/player.ts';
import { pcm, wavHeader } from '../audio/wav.ts';
import type { ExportReply, ExportRequest } from '../workers/export.worker.ts';
import ExportWorker from '../workers/export.worker.ts?worker';
import { db, putCreation, putProject, removeCreation, removeProject, type Creation, type Project } from './db.ts';
import { applyPreset, type Preset } from './presets.ts';
import {
  activeAmbient,
  activeEffects,
  ambientOf,
  DEFAULTS,
  normalise,
  toEngine,
  type AmbientMix,
  type Settings,
} from './settings.ts';

export type View = 'home' | 'studio' | 'presets' | 'ambient' | 'creations';
export type Tab = 'time' | 'reverb' | 'tone' | 'effects' | 'lofi' | 'ambience';
export const VIEWS: View[] = ['home', 'studio', 'presets', 'ambient', 'creations'];

export interface Track {
  project: Project;
  audio: TrackAudio;
  frames: number;
  peaks: Float32Array;
}

export interface ExportState {
  status: 'idle' | 'preparing' | 'rendering' | 'done' | 'error';
  progress: number;
  message: string;
  startedAt: number;
  result: { blob: Blob; format: 'wav' | 'mp3'; duration: number } | null;
}
const EXPORT_IDLE: ExportState = { status: 'idle', progress: 0, message: '', startedAt: 0, result: null };

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error';
}

interface State {
  view: View;
  tab: Tab;
  track: Track | null;
  loading: string | null;
  loadError: string | null;
  settings: Settings;
  presetId: string | null;
  past: Snapshot[];
  future: Snapshot[];
  playing: boolean;
  compare: boolean;
  repeat: boolean;
  volume: number;
  auditions: Partial<Record<AmbientId, boolean>>;
  beds: Partial<Record<AmbientId, 'loading' | 'ready'>>;
  projects: Project[];
  creations: Creation[];
  custom: Preset[];
  exportOpen: boolean;
  exporting: ExportState;
  toasts: Toast[];
}
type Snapshot = { settings: Settings; presetId: string | null };

const savedVolume = Number(localStorage.getItem('volume') ?? 0.85);

// Each view has its own path under the folder the app is served from, such as
// /studio/presets. A build with a relative base does not know its folder, so
// it falls back to #links.
const SLUGS: Record<View, string> = {
  home: '',
  studio: 'my-studio',
  presets: 'presets',
  ambient: 'ambient-sounds',
  creations: 'my-creations',
};
const BASE = import.meta.env.BASE_URL.startsWith('/') ? import.meta.env.BASE_URL : null;
const viewFromHash = () => VIEWS.find((v) => location.hash === `#${v}`);
const viewFromUrl = (): View => {
  if (BASE === null) return viewFromHash() ?? 'home';
  const slug = location.pathname.slice(BASE.length).replace(/\/$/, '');
  return VIEWS.find((v) => SLUGS[v] === slug) ?? 'home';
};
export const viewHref = (view: View) => (BASE === null ? `#${view}` : BASE + SLUGS[view]);

function readView(): View {
  // A #link saved before views had paths still opens the right view.
  const old = BASE === null ? undefined : viewFromHash();
  if (old) history.replaceState(null, '', viewHref(old));
  return old ?? viewFromUrl();
}

export const useStudio = create<State>(() => ({
  view: readView(),
  tab: 'time',
  track: null,
  loading: null,
  loadError: null,
  settings: structuredClone(DEFAULTS),
  presetId: null,
  past: [],
  future: [],
  playing: false,
  compare: false,
  repeat: false,
  volume: Number.isFinite(savedVolume) ? savedVolume : 0.85,
  auditions: {},
  beds: {},
  projects: [],
  creations: [],
  custom: [],
  exportOpen: false,
  exporting: EXPORT_IDLE,
  toasts: [],
}));
const { getState: get, setState: set } = useStudio;

export const ambientName = (id: AmbientId) => ambientInfo(id)!.name;

// --- messages --------------------------------------------------------------

let toastId = 0;
export function toast(text: string, tone: Toast['tone'] = 'info') {
  const t = { id: ++toastId, text, tone };
  set((s) => ({ toasts: [...s.toasts.slice(-2), t] }));
  setTimeout(() => dismissToast(t.id), tone === 'error' ? 8000 : 3500);
}
export const dismissToast = (id: number) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));

const wake = () =>
  player.wake().catch((e: Error) => {
    toast(`Audio could not start. ${e.message}`, 'error');
    throw e;
  });

// --- navigation ------------------------------------------------------------

export function go(view: View) {
  if (viewFromUrl() !== view) {
    if (BASE === null) location.hash = view;
    else history.pushState(null, '', viewHref(view));
  }
  set({ view });
  window.scrollTo({ top: 0 });
}
window.addEventListener(BASE === null ? 'hashchange' : 'popstate', () => set({ view: readView() }));

// --- engine sync -----------------------------------------------------------

player.setVolume(get().volume);

const sentAmbient = new Map<AmbientId, string>();
function syncEngine() {
  const { settings, compare, auditions } = get();
  player.setParams(toEngine(settings), compare);
  for (const id of AMBIENT_IDS) {
    const m = ambientOf(settings, id);
    const audition = !!auditions[id];
    const st = { volume: m.volume / 100, loop: m.loop, inMix: m.on, audition };
    const key = JSON.stringify(st);
    if (m.on || audition) loadBed(id);
    if (sentAmbient.get(id) !== key && (sentAmbient.has(id) || m.on || audition)) {
      sentAmbient.set(id, key);
      player.setAmbient(id, st);
    }
  }
}

function loadBed(id: AmbientId) {
  if (get().beds[id]) return;
  set((s) => ({ beds: { ...s.beds, [id]: 'loading' } }));
  player.bed(id).then(
    () => set((s) => ({ beds: { ...s.beds, [id]: 'ready' } })),
    () => {
      set((s) => ({ beds: { ...s.beds, [id]: undefined } }));
      toast(`${ambientName(id)} could not be generated. Switch it off and on to try again.`, 'error');
    },
  );
}

useStudio.subscribe((s, p) => {
  if (s.settings !== p.settings || s.auditions !== p.auditions) syncEngine();
  if (s.track && s.track === p.track && s.settings !== p.settings) autosave();
});

player.onStatus = (st) => {
  if (st.playing !== get().playing) set({ playing: st.playing });
  if (st.finished.length)
    set((s) => {
      const auditions = { ...s.auditions };
      for (const id of st.finished) delete auditions[id as AmbientId];
      return { auditions };
    });
};

// --- editing ---------------------------------------------------------------

let lastTag = '';
let lastEdit = 0;

/**
 * Change settings. Edits that share a tag within a moment of each other, such
 * as one slider drag, become a single undo step.
 */
export function edit(tag: string, fn: (s: Settings) => Settings, presetId?: string | null) {
  const s = get();
  const next = fn(s.settings);
  if (next === s.settings) return;
  const now = performance.now();
  const merge = tag === lastTag && now - lastEdit < 900 && s.past.length > 0;
  lastTag = tag;
  lastEdit = now;
  set({
    settings: next,
    presetId: presetId === undefined ? s.presetId : presetId,
    past: merge ? s.past : [...s.past.slice(-99), { settings: s.settings, presetId: s.presetId }],
    future: [],
  });
}

type Group = 'reverb' | 'eq' | 'echo' | 'distortion' | 'lofi';
export function patch<G extends Group>(group: G, p: Partial<Settings[G]>) {
  edit(`${group}.${Object.keys(p).join()}`, (s) => ({ ...s, [group]: { ...s[group], ...p } }));
}
export function setTop(p: Partial<Pick<Settings, 'speed' | 'pitch' | 'preservePitch' | 'width' | 'output'>>) {
  edit(Object.keys(p).join(), (s) => ({ ...s, ...p }));
}
export function setAmbient(id: AmbientId, p: Partial<AmbientMix>) {
  if (p.on) void wake().catch(() => {});
  edit(`ambient.${id}.${Object.keys(p).join()}`, (s) => ({
    ...s,
    ambient: { ...s.ambient, [id]: { ...ambientOf(s, id), ...p } },
  }));
}

function travel(from: 'past' | 'future', to: 'past' | 'future') {
  const s = get();
  const snap = s[from].at(-1);
  if (!snap) return;
  lastTag = '';
  set({
    ...snap,
    [from]: s[from].slice(0, -1),
    [to]: [...s[to], { settings: s.settings, presetId: s.presetId }],
  } as Partial<State>);
}
export const undo = () => travel('past', 'future');
export const redo = () => travel('future', 'past');

export function resetAll() {
  edit(`reset${performance.now()}`, () => structuredClone(DEFAULTS), null);
}

export function choosePreset(p: Preset) {
  edit(`preset${performance.now()}`, (s) => applyPreset(s, p), p.kind === 'lofi' ? undefined : p.id);
  if (get().compare) setCompare(false);
  if (!get().track) toast(`${p.name} is set. Add a track to hear it.`);
}

export const isPresetLive = (s: Settings, p: Preset) =>
  p.kind === 'lofi'
    ? JSON.stringify(s.lofi) === JSON.stringify(p.settings.lofi)
    : JSON.stringify(s) === JSON.stringify(p.settings);

export async function savePreset(name: string) {
  const { settings, custom } = get();
  const fx = activeEffects(settings, ambientName).map((e) => e.label);
  const p: Preset & { createdAt: number } = {
    id: `custom-${crypto.randomUUID()}`,
    name,
    character: fx.length ? fx.slice(0, 4).join(', ') : 'No effects',
    kind: 'custom',
    settings: structuredClone(settings),
    createdAt: Date.now(),
  };
  try {
    await (await db()).put('presets', p);
    set({ custom: [p, ...custom], presetId: p.id });
    toast(`Saved “${name}” to your presets.`);
  } catch {
    toast('The preset could not be saved. Browser storage may be full or blocked.', 'error');
  }
}
export async function deletePreset(id: string) {
  await (await db()).delete('presets', id);
  set((s) => ({ custom: s.custom.filter((p) => p.id !== id), presetId: s.presetId === id ? null : s.presetId }));
}

// --- transport -------------------------------------------------------------

export async function togglePlay() {
  const { track, playing } = get();
  if (!track) {
    go('studio');
    return;
  }
  await wake();
  player.transport(playing ? 'pause' : 'play');
  set({ playing: !playing });
}
export function stop() {
  player.stop();
  set({ playing: false });
}
/** Seek to a position in the source track, in samples. */
export function seek(at: number) {
  const { track } = get();
  if (track) player.seek(Math.max(0, Math.min(track.frames - 1, Math.round(at))));
}
export function setCompare(on: boolean) {
  set({ compare: on });
  player.setBypass(on, get().settings.speed);
}
export function setRepeat(on: boolean) {
  set({ repeat: on });
  player.setRepeat(on);
}
export function setVolume(v: number) {
  set({ volume: v });
  player.setVolume(v);
  localStorage.setItem('volume', String(v));
}
export async function toggleAudition(id: AmbientId) {
  await wake();
  set((s) => ({ auditions: { ...s.auditions, [id]: !s.auditions[id] } }));
}
export const stopAuditions = () => set({ auditions: {} });

/** How fast source time passes at the output. */
export const timeScale = (s: Pick<State, 'compare' | 'settings'>) => (s.compare ? 1 : s.settings.speed);

// --- tracks ----------------------------------------------------------------

export const MAX_BYTES = 500 * 1024 * 1024;
const cleanTitle = (name: string) => name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim() || 'Untitled';

async function install(project: Project, audio: TrackAudio, settings: Settings, presetId: string | null) {
  set({ loading: 'Drawing the waveform' });
  const peaks = await computePeaks(audio.L, audio.R);
  project.duration = audio.L.length / SAMPLE_RATE;
  project.outline = outline(peaks);
  project.settings = settings;
  player.setTrack(audio);
  player.setBypass(false, settings.speed);
  set({
    track: { project, audio, frames: audio.L.length, peaks },
    settings,
    presetId,
    past: [],
    future: [],
    compare: false,
    playing: false,
    loading: null,
    exporting: EXPORT_IDLE,
  });
  syncEngine();
  go('studio');
}

function decodeError(e: unknown, name: string): string {
  if (e instanceof Error && e.message === 'too-short') return `“${name}” is shorter than a quarter of a second.`;
  if (e instanceof RangeError) return `“${name}” needs more memory than this browser tab can use. Try a shorter track.`;
  return `“${name}” could not be read as audio. It may be damaged, copy-protected, or in a format this browser does not support. MP3 and WAV work everywhere.`;
}

/** The upload card shows load errors; anywhere it is not on screen, use a toast. */
function reportLoadError(message: string) {
  const { track, view } = get();
  if (view === 'home' || (view === 'studio' && !track)) set({ loadError: message });
  else toast(message, 'error');
}

export async function loadFile(file: File) {
  if (get().loading) return;
  if (file.size > MAX_BYTES) {
    reportLoadError(`“${file.name}” is ${Math.round(file.size / 1048576)} MB. The limit is 500 MB.`);
    return;
  }
  set({ loading: 'Decoding audio', loadError: null });
  try {
    const audio = await player.decode(file);
    const s = get();
    // Settings picked before the first upload carry over; a second track starts clean.
    const keep = !s.track;
    const now = Date.now();
    const project: Project = {
      id: crypto.randomUUID(),
      title: cleanTitle(file.name),
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      duration: 0,
      createdAt: now,
      updatedAt: now,
      settings: DEFAULTS,
      presetId: keep ? s.presetId : null,
      outline: [],
    };
    await install(project, audio, keep ? s.settings : structuredClone(DEFAULTS), project.presetId);
    try {
      await putProject(project, file);
      set((st) => ({ projects: [project, ...st.projects] }));
    } catch {
      toast('This track is open, but the browser has no room to keep it for next time.', 'error');
    }
  } catch (e) {
    reportLoadError(decodeError(e, file.name));
  } finally {
    set({ loading: null });
  }
}

export async function loadDemo() {
  if (get().loading) return;
  set({ loading: 'Playing in the demo track', loadError: null });
  try {
    const { L, R } = await synth('demo');
    const data = pcm(L, R, 16);
    const file = new File([wavHeader(data.length, SAMPLE_RATE, 16), data], 'Studio demo.wav', { type: 'audio/wav' });
    set({ loading: null });
    await loadFile(file);
  } catch {
    set({ loading: null, loadError: 'The demo track could not be generated.' });
  }
}

export async function openProject(id: string) {
  const s = get();
  if (s.track?.project.id === id) return go('studio');
  if (s.loading) return;
  const p = s.projects.find((x) => x.id === id);
  if (!p) return;
  set({ loading: `Opening ${p.title}`, loadError: null });
  try {
    const file = await (await db()).get('files', id);
    if (!file) throw new Error('missing');
    const audio = await player.decode(file);
    await install({ ...p }, audio, normalise(p.settings), p.presetId);
  } catch {
    toast(`“${p.title}” could not be opened. Its audio is no longer in this browser’s storage.`, 'error');
  } finally {
    set({ loading: null });
  }
}

let saveTimer = 0;
function autosave() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => void saveNow(), 700);
}
async function saveNow() {
  const { track, settings, presetId } = get();
  if (!track) return;
  const p: Project = { ...track.project, settings, presetId, updatedAt: Date.now() };
  // Only update tracks that made it into storage.
  if (!get().projects.some((x) => x.id === p.id)) return;
  await putProject(p).catch(() => {});
  set((s) => ({ projects: s.projects.map((x) => (x.id === p.id ? p : x)) }));
}
export function renameTrack(title: string) {
  const { track } = get();
  const t = title.trim();
  if (!track || !t) return;
  set({ track: { ...track, project: { ...track.project, title: t } } });
  autosave();
}
export async function deleteProject(id: string) {
  await removeProject(id);
  set((s) => ({ projects: s.projects.filter((p) => p.id !== id) }));
}
export async function deleteCreation(id: string) {
  await removeCreation(id);
  set((s) => ({ creations: s.creations.filter((c) => c.id !== id) }));
}

export async function restore() {
  try {
    const d = await db();
    const [projects, creations, custom] = await Promise.all([
      d.getAll('projects'),
      d.getAll('creations'),
      d.getAll('presets'),
    ]);
    set({
      projects: projects.sort((a, b) => b.updatedAt - a.updatedAt),
      creations: creations.sort((a, b) => b.createdAt - a.createdAt),
      custom: custom.sort((a, b) => b.createdAt - a.createdAt),
    });
  } catch {
    toast('Browser storage is unavailable, so tracks and presets will not be kept after you close this tab.', 'error');
  }
}

// --- export ----------------------------------------------------------------

export const safeName = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Untitled';

export function suggestedName(s: Pick<State, 'track' | 'settings'>): string {
  const t = s.track?.project.title ?? 'Untitled';
  const bits = [
    s.settings.speed < 1 && 'slowed',
    s.settings.reverb.on && 'reverb',
    s.settings.lofi.on && 'lo-fi',
  ].filter(Boolean);
  return safeName(bits.length ? `${t} (${bits.join(' + ')})` : `${t} (edit)`);
}

let worker: Worker | null = null;
let run = 0;

export async function startExport(format: 'wav' | 'mp3', quality: 'standard' | 'high', name: string) {
  const { track, settings } = get();
  if (!track) return;
  const id = ++run;
  const fail = (message: string) => {
    worker?.terminate();
    worker = null;
    if (id === run) set({ exporting: { ...EXPORT_IDLE, status: 'error', message } });
  };
  set({ exporting: { ...EXPORT_IDLE, status: 'preparing', message: 'Preparing sounds', startedAt: performance.now() } });
  try {
    const ambient = await Promise.all(
      activeAmbient(settings).map(async (aid) => {
        const m = ambientOf(settings, aid);
        return { id: aid as string, volume: m.volume / 100, loop: m.loop, ...(await player.bed(aid)) };
      }),
    );
    if (id !== run) return;
    worker = new ExportWorker();
    worker.onerror = (e) => fail(e.message || 'The renderer stopped unexpectedly.');
    worker.onmessage = async ({ data: m }: MessageEvent<ExportReply>) => {
      if (id !== run) return;
      if (m.type === 'error') return fail(m.message);
      if (m.type === 'progress') {
        const message = m.stage === 'render' ? 'Rendering effects' : m.stage === 'tail' ? 'Letting the tail ring out' : 'Writing the file';
        set((s) => ({ exporting: { ...s.exporting, status: 'rendering', progress: m.value, message } }));
        return;
      }
      worker?.terminate();
      worker = null;
      set((s) => ({
        exporting: { ...s.exporting, status: 'done', progress: 1, message: '', result: { blob: m.blob, format, duration: m.duration } },
      }));
      const c: Creation = {
        id: crypto.randomUUID(),
        projectId: track.project.id,
        fileName: `${safeName(name)}.${format}`,
        format,
        quality,
        size: m.blob.size,
        duration: m.duration,
        createdAt: Date.now(),
        summary: activeEffects(settings, ambientName).map((e) => e.label),
        outline: m.outline,
      };
      try {
        await putCreation(c, m.blob);
        set((s) => ({ creations: [c, ...s.creations] }));
      } catch {
        toast('Export finished, but there is no room to keep a copy in My Creations. Download it now.', 'error');
      }
    };
    const req: ExportRequest = {
      job: { sampleRate: SAMPLE_RATE, L: track.audio.L, R: track.audio.R, params: toEngine(settings), ambient },
      format,
      quality,
      title: name,
    };
    worker.postMessage(req);
  } catch (e) {
    fail(e instanceof Error ? e.message : 'Export failed.');
  }
}
export function cancelExport() {
  run++;
  worker?.terminate();
  worker = null;
  set({ exporting: EXPORT_IDLE });
}
export const openExport = () =>
  set((s) => ({ exportOpen: true, exporting: s.exporting.status === 'rendering' ? s.exporting : EXPORT_IDLE }));
export const closeExport = () => set({ exportOpen: false });
export const clearExport = () => set({ exporting: EXPORT_IDLE });

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
