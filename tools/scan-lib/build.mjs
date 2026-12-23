import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const out = '../../app/vendor';
// npm paketinde lisans dosyası yok; package.json MIT diyor, metin deponun LICENSE dosyasıdır
const MIT = `MIT License

Copyright (c) Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
const model = 'node_modules/@arcships/light-ocr-model-ppocrv6-tiny/bundle';
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/label`, { recursive: true });
const common = { absWorkingDir: process.cwd(), bundle: true, minify: true, platform: 'browser', target: 'es2020', legalComments: 'none' };
await build({ ...common, entryPoints: ['entry.mjs'], format: 'iife', globalName: 'KalScanLib', outfile: `${out}/scan-lib.js` });

// Modelin 6905 karakterinden yalnızca Latin alfabesi, rakam ve noktalama gerekli (0 = boşluk işareti)
const chars = JSON.parse(readFileSync(`${model}/rec/dictionary.json`, 'utf8')).characters
  .map((c, i) => [i + 1, c]).filter(([, c]) => c.length === 1 && (c.charCodeAt(0) < 0x250 || '’‘“”–—•…'.includes(c)));
await build({
  ...common, entryPoints: ['label-ocr.mjs'], format: 'esm', target: 'es2022', outfile: `${out}/label/worker.js`,
  plugins: [{ name: 'chars', setup(b) {
    b.onResolve({ filter: /^kal:chars$/ }, () => ({ path: 'chars', namespace: 'kal' }));
    b.onLoad({ filter: /.*/, namespace: 'kal' }, () => ({ contents: JSON.stringify(chars), loader: 'json' }));
  } }],
});
const cp = (from, to) => cpSync(`node_modules/${from}`, `${out}/${to}`);
cp('zxing-wasm/dist/reader/zxing_reader.wasm', 'zxing_reader.wasm');
cp('onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'label/ort.wasm');
cpSync(`${model}/det/inference.onnx`, `${out}/label/text-det.onnx`);
cpSync(`${model}/rec/inference.onnx`, `${out}/label/text-rec.onnx`);
cpSync(`${model}/LICENSES/PaddleOCR-Apache-2.0.txt`, `${out}/LICENSE-paddleocr.txt`);
writeFileSync(`${out}/LICENSE-onnxruntime.txt`, `ONNX Runtime Web ${JSON.parse(readFileSync('node_modules/onnxruntime-web/package.json', 'utf8')).version}\n\n${MIT}`);
cp('@anthropic-ai/sdk/LICENSE', 'LICENSE-anthropic-sdk.txt');
cp('zxing-wasm/LICENSE', 'LICENSE-zxing-wasm.txt');
console.log('app/vendor hazır');
