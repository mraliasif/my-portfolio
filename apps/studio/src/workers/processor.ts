/** AudioWorklet wrapper around the shared engine. */
import { StudioEngine, type AmbientState } from '../dsp/engine.ts';
import type { EngineParams } from '../dsp/params.ts';

declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void;

export type ToEngine =
  | { type: 'track'; L: Float32Array; R: Float32Array }
  | { type: 'params'; params: EngineParams }
  | { type: 'ambientData'; id: string; L: Float32Array; R: Float32Array }
  | { type: 'ambient'; id: string; state: AmbientState }
  | { type: 'play' | 'pause' | 'stop' }
  | { type: 'seek'; at: number }
  | { type: 'bypass' | 'repeat'; on: boolean };

export interface FromEngine {
  pos: number;
  playing: boolean;
  ended: boolean;
  peak: number;
  limiting: number;
  finished: string[];
  /** Echo of the last seek or track change the engine has applied. */
  serial: number;
}

class StudioProcessor extends AudioWorkletProcessor {
  private readonly e = new StudioEngine(sampleRate);
  private tick = 0;
  private peak = 0;
  private limiting = 1;
  private serial = 0;

  constructor() {
    super();
    this.port.onmessage = ({ data: m }: MessageEvent<ToEngine>) => {
      const { e } = this;
      switch (m.type) {
        case 'track':
          e.setTrack(m.L, m.R);
          this.serial++;
          break;
        case 'params':
          e.setParams(m.params);
          break;
        case 'ambientData':
          e.setAmbientData(m.id, m.L, m.R);
          break;
        case 'ambient':
          e.setAmbientState(m.id, m.state);
          break;
        case 'play':
          e.play();
          break;
        case 'pause':
          e.pause();
          break;
        case 'stop':
          e.stop();
          break;
        case 'seek':
          e.seek(m.at);
          this.serial++;
          break;
        case 'bypass':
          e.setBypass(m.on);
          break;
        case 'repeat':
          e.repeat = m.on;
      }
      this.tick = 99;
    };
  }

  process(_: Float32Array[][], outputs: Float32Array[][]): boolean {
    const [L, R] = outputs[0];
    const { e } = this;
    e.process(L, R, L.length);
    if (e.peak > this.peak) this.peak = e.peak;
    if (e.gainReduction < this.limiting) this.limiting = e.gainReduction;
    if (++this.tick >= 10) {
      this.tick = 0;
      const msg: FromEngine = {
        pos: e.position,
        playing: e.playing,
        ended: e.ended,
        peak: this.peak,
        limiting: this.limiting,
        finished: e.finished.splice(0),
        serial: this.serial,
      };
      this.port.postMessage(msg);
      this.peak = 0;
      this.limiting = 1;
    }
    return true;
  }
}

registerProcessor('studio-engine', StudioProcessor);
