/** 16-bit (dithered) or 24-bit PCM. */
export function pcm(L: Float32Array, R: Float32Array, bits: 16 | 24): Uint8Array<ArrayBuffer> {
  const n = L.length;
  const out = new Uint8Array(n * 2 * (bits / 8));
  if (bits === 16) {
    const v = new DataView(out.buffer);
    for (let i = 0; i < n; i++) {
      const a = L[i] * 32767 + Math.random() - Math.random();
      const b = R[i] * 32767 + Math.random() - Math.random();
      v.setInt16(i * 4, Math.max(-32768, Math.min(32767, Math.round(a))), true);
      v.setInt16(i * 4 + 2, Math.max(-32768, Math.min(32767, Math.round(b))), true);
    }
  } else {
    let o = 0;
    for (let i = 0; i < n; i++)
      for (const x of [L[i], R[i]]) {
        const s = Math.max(-8388608, Math.min(8388607, Math.round(x * 8388607)));
        out[o++] = s & 255;
        out[o++] = (s >> 8) & 255;
        out[o++] = (s >> 16) & 255;
      }
  }
  return out;
}

export function wavHeader(dataBytes: number, sampleRate: number, bits: 16 | 24): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(44);
  const v = new DataView(b.buffer);
  const txt = (o: number, s: string) => [...s].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
  const align = (2 * bits) / 8;
  txt(0, 'RIFF');
  v.setUint32(4, Math.min(0xffffffff, 36 + dataBytes), true);
  txt(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * align, true);
  v.setUint16(32, align, true);
  v.setUint16(34, bits, true);
  txt(36, 'data');
  v.setUint32(40, Math.min(0xffffffff, dataBytes), true);
  return b;
}

/** Minimal ID3v2.3 tag, so players show the chosen title. */
export function id3(title: string): Uint8Array<ArrayBuffer> {
  const text = new Uint8Array(3 + title.length * 2);
  text.set([1, 0xff, 0xfe]);
  for (let i = 0; i < title.length; i++) {
    const c = title.charCodeAt(i);
    text[3 + i * 2] = c & 255;
    text[4 + i * 2] = c >> 8;
  }
  const size = 10 + text.length;
  const b = new Uint8Array(10 + size);
  b.set([0x49, 0x44, 0x33, 3, 0, 0, (size >> 21) & 127, (size >> 14) & 127, (size >> 7) & 127, size & 127]);
  b.set([0x54, 0x49, 0x54, 0x32], 10);
  new DataView(b.buffer).setUint32(14, text.length);
  b.set(text, 20);
  return b;
}
