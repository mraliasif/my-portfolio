/** Main-thread side of the audio engine: decoding, messaging, metering. */
import type { AmbientId } from '../ambient/catalog.ts';
import type { AmbientState } from '../dsp/engine.ts';
import type { EngineParams } from '../dsp/params.ts';
import processorUrl from '../workers/processor.ts?worker&url';
import SynthWorker from '../workers/synth.worker.ts?worker';
import type { FromEngine, ToEngine } from '../workers/processor.ts';

export const SAMPLE_RATE = 44100;

export interface TrackAudio {
  L: Float32Array;
  R: Float32Array;
}

/** Shared memory lets playback and export read one copy of the track. */
const canShare = typeof SharedArrayBuffer !== 'undefined' && globalThis.crossOriginIsolated;
function share(x: Float32Array): Float32Array {
  if (!canShare) return x;
  const s = new Float32Array(new SharedArrayBuffer(x.byteLength));
  s.set(x);
  return s;
}

class Player {
  private ctx: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private vol: GainNode | null = null;
  analyser: AnalyserNode | null = null;
  private booting: Promise<void> | null = null;
  private queue: ToEngine[] = [];
  private serial = 0;
  private loud = 0.85;

  /** Latest report from the audio thread, in source samples. */
  status: FromEngine = { pos: 0, playing: false, ended: false, peak: 0, limiting: 1, finished: [], serial: 0 };
  private statusAt = 0;
  private rate = 1;
  onStatus: ((s: FromEngine) => void) | null = null;

  private readonly beds = new Map<string, Promise<TrackAudio>>();

  /** Must be called from a click or key press the first time. */
  async wake() {
    await this.boot();
    if (this.ctx!.state !== 'running') await this.ctx!.resume();
  }

  private boot(): Promise<void> {
    return (this.booting ??= (async () => {
      const ctx = new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: 'balanced' });
      if (!ctx.audioWorklet) throw new Error('This browser has no AudioWorklet, which the studio needs for live effects.');
      await ctx.audioWorklet.addModule(processorUrl);
      const node = new AudioWorkletNode(ctx, 'studio-engine', { numberOfInputs: 0, outputChannelCount: [2] });
      node.port.onmessage = ({ data }: MessageEvent<FromEngine>) => {
        if (data.serial < this.serial) data.pos = this.status.pos; // a newer seek is still in flight
        this.status = data;
        this.statusAt = performance.now();
        this.onStatus?.(data);
      };
      const vol = ctx.createGain();
      vol.gain.value = this.loud;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0.78;
      analyser.minDecibels = -92;
      analyser.maxDecibels = -14;
      node.connect(analyser);
      node.connect(vol).connect(ctx.destination);
      this.ctx = ctx;
      this.node = node;
      this.vol = vol;
      this.analyser = analyser;
      for (const m of this.queue) node.port.postMessage(m);
      this.queue = [];
    })().catch((e) => {
      this.booting = null;
      throw e;
    }));
  }

  private send(m: ToEngine) {
    if (this.node) this.node.port.postMessage(m);
    else this.queue.push(m);
  }

  /** Decode at the studio's sample rate. Throws if the browser cannot read the file. */
  async decode(file: Blob): Promise<TrackAudio> {
    const bytes = await file.arrayBuffer();
    const off = new OfflineAudioContext(2, 1, SAMPLE_RATE);
    const buf = await off.decodeAudioData(bytes);
    if (buf.length < SAMPLE_RATE / 4) throw new Error('too-short');
    const L = share(buf.getChannelData(0));
    const R = buf.numberOfChannels > 1 ? share(buf.getChannelData(1)) : L;
    return { L, R };
  }

  setTrack(t: TrackAudio) {
    this.serial++;
    this.status = { ...this.status, pos: 0, playing: false, ended: false };
    this.send({ type: 'track', L: t.L, R: t.R });
  }

  setParams(params: EngineParams, bypass: boolean) {
    this.rate = bypass ? 1 : params.speed;
    this.send({ type: 'params', params });
  }

  setBypass(on: boolean, speed: number) {
    this.rate = on ? 1 : speed;
    this.send({ type: 'bypass', on });
  }

  setRepeat(on: boolean) {
    this.send({ type: 'repeat', on });
  }

  transport(type: 'play' | 'pause') {
    this.send({ type });
  }

  stop() {
    this.status = { ...this.status, pos: 0, playing: false, ended: false };
    this.send({ type: 'stop' });
  }

  seek(at: number) {
    this.serial++;
    this.status = { ...this.status, pos: at, ended: false };
    this.statusAt = performance.now();
    this.send({ type: 'seek', at });
  }

  setVolume(v: number) {
    this.loud = v * v;
    if (this.vol && this.ctx) this.vol.gain.setTargetAtTime(this.loud, this.ctx.currentTime, 0.02);
  }

  /** Source position now, carried forward between reports from the audio thread. */
  position(length: number): number {
    const s = this.status;
    if (!s.playing) return Math.min(s.pos, length);
    const dt = Math.min(0.2, (performance.now() - this.statusAt) / 1000);
    return Math.min(length, s.pos + dt * SAMPLE_RATE * this.rate);
  }

  /** Generate an ambient sound once and hand it to the engine. */
  bed(id: AmbientId): Promise<TrackAudio> {
    let p = this.beds.get(id);
    if (!p) {
      p = synth(id).then((a) => {
        const s = { L: share(a.L), R: share(a.R) };
        this.send({ type: 'ambientData', id, L: s.L, R: s.R });
        return s;
      });
      p.catch(() => this.beds.delete(id));
      this.beds.set(id, p);
    }
    return p;
  }

  setAmbient(id: AmbientId, state: AmbientState) {
    this.send({ type: 'ambient', id, state });
  }
}

/** One short-lived worker per sound; they are only ever made once. */
export function synth(id: AmbientId | 'demo'): Promise<TrackAudio> {
  return new Promise((resolve, reject) => {
    const w = new SynthWorker();
    w.onmessage = ({ data }) => {
      resolve({ L: data.L, R: data.R });
      w.terminate();
    };
    w.onerror = (e) => {
      reject(new Error(e.message || 'Sound generation failed'));
      w.terminate();
    };
    w.postMessage({ id, sampleRate: SAMPLE_RATE });
  });
}

export const player = new Player();
