// app/scan.js bu paketi yalnızca fotoğraf seçilince yükler
import Anthropic from '@anthropic-ai/sdk';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';

export { Anthropic };

/** Görüntüdeki ürün barkodlarının rakamları */
export async function findBarcodes(imageData, wasmUrl) {
  prepareZXingModule({ overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });
  const found = await readBarcodes(imageData, { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], maxNumberOfSymbols: 4 });
  return found.filter((r) => r.isValid).map((r) => r.text.replace(/\D/g, ''));
}
