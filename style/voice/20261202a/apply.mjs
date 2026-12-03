// Apply a saved Voice Lab setting to WAV files with the same voicefx.js the page uses.
//   node apply.mjs preset.json out_dir in1.wav [in2.wav ...]
// preset.json is a saved document from the lab (or "Copy settings"): only `params` is used here.
// The Kokoro side of a preset (voice blend, accent) belongs in the TTS step.
import fs from 'node:fs'; import path from 'node:path';
import { analyze, render, measure } from './voicefx.js';
import { readWav, writeWav } from './wav.mjs';
const [presetPath, outDir, ...inputs] = process.argv.slice(2);
if (!presetPath || !outDir || !inputs.length) { console.error('usage: node apply.mjs preset.json out_dir in.wav ...'); process.exit(2); }
const preset = JSON.parse(fs.readFileSync(presetPath, 'utf8'));
const params = preset.params || preset;
fs.mkdirSync(outDir, { recursive: true });
for (const f of inputs) {
  const { x, sr } = readWav(f);
  const y = render(analyze(x, sr), params);
  const m = measure(y, sr);
  const out = path.join(outDir, path.basename(f));
  writeWav(out, y, sr);
  console.log(path.basename(f), `${(y.length / sr).toFixed(2)}s`, `${m.f0} Hz`, `fry ${m.fryPct}%`, `tension ${m.tensionDb} dB`);
}
