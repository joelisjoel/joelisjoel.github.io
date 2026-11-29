// Minimal WAV read/write (PCM16, PCM24, PCM32, float32; mono or first channel).
import fs from 'node:fs';
export function readWav(path) {
  const b = fs.readFileSync(path);
  let p = 12, fmt = null, data = null;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { tag: b.readUInt16LE(p + 8), ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') data = b.subarray(p + 8, p + 8 + sz);
    p += 8 + sz + (sz & 1);
  }
  let tag = fmt.tag;
  if (tag === 0xFFFE) tag = fmt.bits === 32 && data.length ? 3 : 1; // extensible: guess float for 32-bit
  const bps = fmt.bits / 8, n = Math.floor(data.length / (bps * fmt.ch)), x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * bps * fmt.ch;
    if (tag === 3 && fmt.bits === 32) x[i] = data.readFloatLE(o);
    else if (fmt.bits === 16) x[i] = data.readInt16LE(o) / 32768;
    else if (fmt.bits === 24) x[i] = data.readIntLE(o, 3) / 8388608;
    else if (fmt.bits === 32) x[i] = data.readInt32LE(o) / 2147483648;
  }
  return { x, sr: fmt.sr };
}
export function writeWav(path, x, sr) {
  const n = x.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(path, b);
}
