import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const out = '../../app/vendor';
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/ocr`, { recursive: true });
await build({
  entryPoints: ['entry.mjs'], bundle: true, minify: true, format: 'iife', globalName: 'KalScanLib',
  platform: 'browser', target: 'es2020', legalComments: 'none', outfile: `${out}/scan-lib.js`,
});
const cp = (from, to) => cpSync(`node_modules/${from}`, `${out}/${to}`);
cp('zxing-wasm/dist/reader/zxing_reader.wasm', 'zxing_reader.wasm');
cp('tesseract.js/dist/tesseract.min.js', 'ocr/tesseract.min.js');
cp('tesseract.js/dist/worker.min.js', 'ocr/worker.min.js');
// Cihazın desteklediği tek çekirdek indirilir
for (const v of ['', '-simd', '-relaxedsimd']) cp(`tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `ocr/tesseract-core${v}-lstm.wasm.js`);
cp('@tesseract.js-data/tur/4.0.0_best_int/tur.traineddata.gz', 'ocr/tur.traineddata.gz');
cp('@anthropic-ai/sdk/LICENSE', 'LICENSE-anthropic-sdk.txt');
cp('tesseract.js-core/LICENSE', 'LICENSE-tesseract.txt');
cp('zxing-wasm/LICENSE', 'LICENSE-zxing-wasm.txt');
console.log('app/vendor hazır');
