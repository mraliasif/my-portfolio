# Slowed + Reverb Studio

Upload a song, slow it down, add reverb, lo-fi texture and ambient sound, hear every change live, and download the result as MP3 or WAV. All processing happens in the browser. No audio is sent anywhere.

## Run it

```
npm install
npm run dev       # http://localhost:5178
npm test          # measures the audio engine
npm run build     # type-check and build to dist/
npm run preview   # serve the build on http://localhost:5179
```

## How it is put together

| Path | What it holds |
|---|---|
| `src/dsp/` | The audio engine. Plain TypeScript with no browser APIs. |
| `src/workers/processor.ts` | AudioWorklet that runs the engine for live playback. |
| `src/workers/export.worker.ts` | Worker that runs the same engine for export, streaming into an MP3 or WAV encoder. |
| `src/ambient/` | Catalog and generators for the 20 ambient sounds and the demo track. |
| `src/audio/` | Decoding, waveform peaks, WAV and ID3 writing, and the link to the audio thread. |
| `src/state/` | Settings, presets, undo, IndexedDB storage, export flow. |
| `src/ui/` | React components. |

Live playback and export share one engine, so an exported file matches what you heard. `tests/render.test.ts` checks this sample by sample.

The brief suggested Tone.js, WaveSurfer.js and FFmpeg.wasm. They are not used: one engine for both playback and export needs neither Tone nor FFmpeg, and the waveform is drawn on a canvas so its ruler can follow the speed control.

**Signal path:** speed and pitch, tape wobble, saturation, warmth, grit, distortion, bit crush, highs, low-pass, compression, EQ, stereo width, echo, reverb, then noise and ambient sounds, output level, limiter.

## Good to know

- **Ambient sounds are synthesized**, not recorded, so there is nothing to license. Café, forest and birds are the most stylized.
- **Long tracks:** a decoded stereo track takes about 21 MB of memory per minute. Export adds very little on top because it streams. Files are limited to 500 MB.
- **Formats:** MP3 and WAV open in every browser. FLAC, OGG, Opus and M4A depend on the browser.
- **Storage:** tracks, presets and exports live in this browser's IndexedDB. Clearing site data deletes them.
- **MP3 encoding** uses LAME (LGPL) compiled to WebAssembly by `wasm-media-encoders`.

## Put it on a website

It is a static site: run `npm run build` and upload what is inside `dist/` to a folder on your host, for example `studio/`. It works at a domain root or in any subfolder. `slowed-reverb-studio.zip` holds a ready-made copy of that build.

- **In this portfolio:** the site serves the build in `public/studio` at `/studio`. After changing the studio, run `npm run build:studio` from the portfolio root to refresh it, then commit the result.
- **HTTPS is required.** Browsers block AudioWorklet on plain `http://`.
- **Optional headers:** `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` let playback and export share one copy of the track. They are already set up in `.htaccess` (Apache, cPanel), `_headers` (Netlify, Cloudflare Pages) and `vercel.json`. Without them everything still works, but uses more memory.
- **Inside an existing page:** `<iframe src="/studio/" title="Slowed + Reverb Studio" allow="autoplay" style="width:100%;height:900px;border:0"></iframe>`
