import { useState } from 'react';
import { AMBIENT } from '../../ambient/catalog.ts';
import { SAMPLE_RATE } from '../../audio/player.ts';
import { HP_OFF, LP_OFF } from '../../dsp/params.ts';
import { LOFI_PRESETS, REVERB_PRESETS } from '../../state/presets.ts';
import { activeAmbient, DEFAULTS, fmtSpeed, LOFI_ZERO, type LofiSettings } from '../../state/settings.ts';
import { choosePreset, edit, isPresetLive, patch, setTop, useStudio } from '../../state/store.ts';
import { AmbientTile } from '../AmbientTile.tsx';
import { Chip, cx, Panel, Slider, Switch, ValueField } from '../controls.tsx';
import { EqGraph } from '../EqGraph.tsx';
import { clock, hz, signed } from '../format.ts';

const pct = (v: number) => `${Math.round(v)}%`;
const db = (v: number) => `${signed(v)} dB`;

export function TimePanel() {
  const { speed, pitch, preservePitch } = useStudio((s) => s.settings);
  const frames = useStudio((s) => s.track?.frames ?? 0);
  const heard = (preservePitch ? 0 : 12 * Math.log2(speed)) + pitch;
  const nudge = (d: number) => setTop({ speed: Math.min(1, Math.max(0.5, Number((speed + d).toFixed(3)))) });
  return (
    <Panel title="Speed & pitch">
      <div className="flex items-center justify-between gap-3">
        <button type="button" className="btn readout h-9 w-11 px-0 text-xs" onClick={() => nudge(-0.005)} aria-label="Slower by 0.005">
          −
        </button>
        <div className="flex items-baseline">
          <ValueField
            label="Speed"
            value={speed}
            min={0.5}
            max={1}
            step={0.001}
            format={fmtSpeed}
            onChange={(v) => setTop({ speed: v })}
            className="!text-[34px] leading-none font-medium"
          />
          <span className="readout text-lg text-mist-400">×</span>
        </div>
        <button type="button" className="btn readout h-9 w-11 px-0 text-xs" onClick={() => nudge(0.005)} aria-label="Faster by 0.005">
          +
        </button>
      </div>
      <Slider
        hideLabel
        label="Playback speed"
        className="mt-3"
        value={speed}
        min={0.5}
        max={1}
        step={0.005}
        center={1}
        reset={1}
        format={(v) => `${fmtSpeed(v)} times`}
        onChange={(v) => setTop({ speed: v })}
      />
      <div className="readout flex justify-between px-1 text-[10px] text-mist-400" aria-hidden="true">
        {['0.5', '0.6', '0.7', '0.8', '0.9', '1.0'].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      <div className="mt-5">
        <Slider
          label="Pitch"
          value={pitch}
          min={-12}
          max={12}
          step={0.1}
          center={0}
          reset={0}
          format={(v) => `${signed(v)} st`}
          onChange={(v) => setTop({ pitch: v })}
        />
      </div>
      <div className="mt-3 flex items-center justify-between gap-4">
        <div>
          <p className="text-[13px] text-mist-200">Preserve pitch</p>
          <p className="text-xs text-mist-400">{preservePitch ? 'Slows down without going lower' : 'Pitch drops with speed, like tape'}</p>
        </div>
        <Switch on={preservePitch} onChange={(v) => setTop({ preservePitch: v })} label="Preserve pitch" />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-white/5 pt-3.5 text-xs">
        <div>
          <dt className="text-mist-400">New length</dt>
          <dd className="readout mt-0.5 text-[13px] text-mist-50">{frames ? clock(frames / SAMPLE_RATE / speed) : '–:––'}</dd>
        </div>
        <div>
          <dt className="text-mist-400">Sounds</dt>
          <dd className="readout mt-0.5 text-[13px] text-mist-50">
            {Math.abs(heard) < 0.05 ? 'In original key' : `${signed(heard)} st`}
          </dd>
        </div>
      </dl>
    </Panel>
  );
}

export function ReverbPanel() {
  const r = useStudio((s) => s.settings.reverb);
  const set = (p: Partial<typeof r>) => patch('reverb', { on: true, ...p });
  const d = DEFAULTS.reverb;
  return (
    <Panel title="Reverb" on={r.on} onToggle={(on) => patch('reverb', { on })}>
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Reverb spaces">
        {REVERB_PRESETS.map((p) => (
          <Chip
            key={p.id}
            active={r.on && Object.entries(p.values).every(([k, v]) => r[k as keyof typeof r] === v)}
            onClick={() => edit(`reverb${performance.now()}`, (s) => ({ ...s, reverb: { on: true, ...p.values } }))}
          >
            {p.name}
          </Chip>
        ))}
      </div>
      <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-1">
        <Slider label="Intensity" hint="How hard the track drives the reverb" value={r.intensity} min={0} max={100} reset={d.intensity} format={pct} onChange={(v) => set({ intensity: v })} />
        <Slider label="Wet / dry mix" hint="Balance between the track and the reverb" value={r.mix} min={0} max={100} reset={d.mix} format={pct} onChange={(v) => set({ mix: v })} />
        <Slider label="Room size" value={r.size} min={0} max={100} reset={d.size} format={pct} onChange={(v) => set({ size: v })} />
        <Slider label="Decay time" value={r.decay} min={0.3} max={15} step={0.1} log reset={d.decay} format={(v) => `${v.toFixed(1)} s`} onChange={(v) => set({ decay: Number(v.toFixed(1)) })} />
        <Slider label="Tone" hint="Dark to bright" value={r.tone} min={0} max={100} reset={d.tone} format={pct} onChange={(v) => set({ tone: v })} />
        <Slider label="Pre-delay" hint="Gap before the reverb starts" value={r.predelay} min={0} max={150} reset={d.predelay} format={(v) => `${v} ms`} onChange={(v) => set({ predelay: v })} />
      </div>
    </Panel>
  );
}

export function TonePanel() {
  const eq = useStudio((s) => s.settings.eq);
  return (
    <Panel title="Tone & EQ" on={eq.on} onToggle={(on) => patch('eq', { on })}>
      <EqGraph eq={eq} />
      <div className="mt-5 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
        <Slider label="Bass boost" value={eq.bass} min={-12} max={12} step={0.5} center={0} reset={0} format={db} onChange={(v) => patch('eq', { bass: v })} />
        <Slider label="Treble" value={eq.treble} min={-12} max={12} step={0.5} center={0} reset={0} format={db} onChange={(v) => patch('eq', { treble: v })} />
        <Slider label="High-pass filter" hint="Cuts everything below this" value={eq.highpass} min={HP_OFF} max={1000} log reset={HP_OFF} format={(v) => (v <= HP_OFF ? 'Off' : hz(v))} onChange={(v) => patch('eq', { highpass: v })} />
        <Slider label="Low-pass filter" hint="Cuts everything above this" value={eq.lowpass} min={500} max={LP_OFF} step={10} log center={LP_OFF} reset={LP_OFF} format={(v) => (v >= LP_OFF ? 'Off' : hz(v))} onChange={(v) => patch('eq', { lowpass: v })} />
      </div>
    </Panel>
  );
}

export function EffectsPanel() {
  const { echo, distortion, width, output } = useStudio((s) => s.settings);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Panel title="Echo" on={echo.on} onToggle={(on) => patch('echo', { on })}>
        <div className="grid gap-2.5">
          <Slider label="Time" value={echo.time} min={60} max={1200} step={5} reset={380} format={(v) => `${v} ms`} onChange={(v) => patch('echo', { on: true, time: v })} />
          <Slider label="Feedback" hint="How many repeats you hear" value={echo.feedback} min={0} max={90} reset={35} format={pct} onChange={(v) => patch('echo', { on: true, feedback: v })} />
          <Slider label="Mix" value={echo.mix} min={0} max={100} reset={25} format={pct} onChange={(v) => patch('echo', { on: true, mix: v })} />
        </div>
      </Panel>
      <div className="grid content-start gap-4">
        <Panel title="Distortion" on={distortion.on} onToggle={(on) => patch('distortion', { on })}>
          <Slider label="Drive" value={distortion.amount} min={0} max={100} reset={25} format={pct} onChange={(v) => patch('distortion', { on: true, amount: v })} />
        </Panel>
        <Panel title="Stereo & output">
          <div className="grid gap-2.5">
            <Slider label="Stereo width" hint="0% is mono, 100% is the original" value={width} min={0} max={200} center={100} reset={100} format={pct} onChange={(v) => setTop({ width: v })} />
            <Slider label="Output level" value={output} min={-12} max={12} step={0.5} center={0} reset={0} format={db} onChange={(v) => setTop({ output: v })} />
          </div>
        </Panel>
      </div>
    </div>
  );
}

const LOFI: { title: string; items: [keyof typeof LOFI_ZERO, string, string][] }[] = [
  {
    title: 'Noise',
    items: [
      ['crackle', 'Vinyl crackle', 'Clicks and pops'],
      ['vinylNoise', 'Vinyl noise', 'Surface noise and turntable rumble'],
      ['hiss', 'Tape hiss', 'Bright, steady hiss'],
      ['roomNoise', 'Background noise', 'Soft low room tone'],
    ],
  },
  {
    title: 'Colour',
    items: [
      ['saturation', 'Tape saturation', 'Rounds off peaks and thickens'],
      ['warmth', 'Analog warmth', 'More low-mids, gentle harmonics, softer top'],
      ['grit', 'Subtle distortion', 'A little grain'],
      ['crush', 'Bit crushing', 'Fewer bits and a lower sample rate'],
    ],
  },
  {
    title: 'Softening',
    items: [
      ['muffle', 'Low-pass filter', 'Muffles the track, as if through a wall'],
      ['softHighs', 'Reduced highs', 'Turns the top end down without cutting it off'],
      ['compression', 'Soft compression', 'Evens out loud and quiet'],
      ['wow', 'Tape wobble', 'Slow drift in pitch'],
    ],
  },
];

export function LofiPanel() {
  const settings = useStudio((s) => s.settings);
  const l = settings.lofi;
  const set = (k: keyof LofiSettings, v: number) => patch('lofi', { on: true, [k]: v });
  return (
    <Panel title="Lo-fi" on={l.on} onToggle={(on) => patch('lofi', { on })}>
      <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Lo-fi textures">
        {LOFI_PRESETS.map((p) => (
          <Chip key={p.id} active={isPresetLive(settings, p)} onClick={() => choosePreset(p)}>
            {p.name}
          </Chip>
        ))}
      </div>
      <div className="grid gap-x-8 gap-y-6 md:grid-cols-3">
        {LOFI.map((g) => (
          <div key={g.title}>
            <h3 className="mb-2 text-[13px] font-semibold text-mist-50">{g.title}</h3>
            <div className="grid gap-2.5">
              {g.items.map(([k, label, hint]) => (
                <Slider key={k} label={label} hint={hint} value={l[k]} min={0} max={100} reset={0} format={(v) => (v ? pct(v) : 'Off')} onChange={(v) => set(k, v)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

const GROUPS = ['Nature & Weather', 'Peace & Relaxation', 'Urban & Atmospheric'] as const;

export function AmbientMixer({ wide }: { wide?: boolean }) {
  const [group, setGroup] = useState<(typeof GROUPS)[number] | 'In the mix'>('Nature & Weather');
  const on = useStudio((s) => activeAmbient(s.settings).join());
  const ids = on ? on.split(',') : [];
  const list = group === 'In the mix' ? AMBIENT.filter((a) => ids.includes(a.id)) : AMBIENT.filter((a) => a.group === group);
  if (wide)
    return (
      <div className="grid gap-9">
        {GROUPS.map((g) => (
          <section key={g} aria-label={g}>
            <h2 className="mb-3 text-base font-semibold text-mist-50">{g}</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {AMBIENT.filter((a) => a.group === g).map((a) => (
                <AmbientTile key={a.id} info={a} />
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  return (
    <Panel title="Ambience">
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Sound groups">
        {GROUPS.map((g) => (
          <Chip key={g} active={group === g} onClick={() => setGroup(g)}>
            {g}
          </Chip>
        ))}
        <Chip active={group === 'In the mix'} onClick={() => setGroup('In the mix')}>
          In the mix <span className="readout text-[11px]">{ids.length}</span>
        </Chip>
      </div>
      {list.length ? (
        <div className={cx('grid gap-3 sm:grid-cols-2')}>
          {list.map((a) => (
            <AmbientTile key={a.id} info={a} />
          ))}
        </div>
      ) : (
        <p className="py-6 text-sm text-mist-400">Nothing in the mix yet. Pick a group and switch a sound on.</p>
      )}
    </Panel>
  );
}
