// Besin tablosu okuyucu (web işçisi). PP-OCRv6 tiny modelleriyle yazıyı bulur ve okur;
// her satırın ve sözcüğün yerini döndürür. Tabloyu anlamlandırma işi çekirdekteki parseLabelLines'ta.
import * as ort from 'onnxruntime-web/wasm';
import CHARS from 'kal:chars';

let det, rec;
async function load(base) {
  if (rec) return;
  ort.env.wasm.numThreads = 1; // GitHub Pages çok iş parçacığına izin vermiyor
  ort.env.wasm.wasmPaths = { wasm: base + 'ort.wasm' };
  const get = async (f) => {
    const r = await fetch(base + f);
    if (!r.ok) throw new Error('network');
    return new Uint8Array(await r.arrayBuffer());
  };
  const opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
  const [d, r] = await Promise.all([get('text-det.onnx'), get('text-rec.onnx')]);
  det = await ort.InferenceSession.create(d, opt);
  rec = await ort.InferenceSession.create(r, opt);
}

/* ---------- görüntü ---------- */
/** RGBA → her piksel 3 bayt */
function toRgb({ data, width, height }) {
  const out = new Uint8Array(width * height * 3);
  for (let i = 0, j = 0; i < data.length; i += 4) { out[j++] = data[i]; out[j++] = data[i + 1]; out[j++] = data[i + 2]; }
  return { d: out, w: width, h: height };
}
function half(im) {
  const w = im.w >> 1, h = im.h >> 1, out = new Uint8Array(w * h * 3), s = im.d, W = im.w * 3;
  for (let y = 0, j = 0; y < h; y++) {
    let a = y * 2 * W, b = a + W;
    for (let x = 0; x < w; x++, a += 6, b += 6) for (let c = 0; c < 3; c++) out[j++] = (s[a + c] + s[a + 3 + c] + s[b + c] + s[b + 3 + c] + 2) >> 2;
  }
  return { d: out, w, h };
}
/** 0 = büyük; her katman öncekinin yarısı */
function pyramid(im) {
  const out = [im];
  while (Math.min(im.w, im.h) > 64) out.push((im = half(im)));
  return out;
}
function rotate(im, quarter) {
  if (!quarter) return im;
  const { d, w, h } = im, W = quarter === 2 ? w : h, H = quarter === 2 ? h : w, out = new Uint8Array(d.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = quarter === 1 ? h - 1 - y : quarter === 2 ? w - 1 - x : y;
    const Y = quarter === 1 ? x : quarter === 2 ? h - 1 - y : w - 1 - x;
    const i = (y * w + x) * 3, j = (Y * W + X) * 3;
    out[j] = d[i]; out[j + 1] = d[i + 1]; out[j + 2] = d[i + 2];
  }
  return { d: out, w: W, h: H };
}
/** Eğik dikdörtgeni düz bir W×H tensöre örnekler; o köşe, (ux,uy) ve (vx,vy) tam kenar vektörleri. Kanal sırası BGR. */
function sample(pyr, ox, oy, ux, uy, vx, vy, W, H, mean, std, target, stride) {
  const step = Math.max(Math.hypot(ux, uy) / W, Math.hypot(vx, vy) / H);
  let lv = 0;
  while (lv + 1 < pyr.length && step / 2 ** (lv + 1) >= 0.9) lv++;
  const { d, w, h } = pyr[lv], k = 1 / 2 ** lv, plane = stride * H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = (x + 0.5) / W, b = (y + 0.5) / H;
    let sx = (ox + ux * a + vx * b) * k - 0.5, sy = (oy + uy * a + vy * b) * k - 0.5;
    sx = sx < 0 ? 0 : sx > w - 1 ? w - 1 : sx; sy = sy < 0 ? 0 : sy > h - 1 ? h - 1 : sy;
    const x0 = sx | 0, y0 = sy | 0, x1 = x0 + 1 < w ? x0 + 1 : x0, y1 = y0 + 1 < h ? y0 + 1 : y0, fx = sx - x0, fy = sy - y0;
    const p = (y0 * w + x0) * 3, q = (y0 * w + x1) * 3, r = (y1 * w + x0) * 3, s = (y1 * w + x1) * 3, o = y * stride + x;
    for (let c = 0; c < 3; c++) {
      const t = 2 - c, v = (d[p + t] * (1 - fx) + d[q + t] * fx) * (1 - fy) + (d[r + t] * (1 - fx) + d[s + t] * fx) * fy;
      target[c * plane + o] = (v / 255 - mean[c]) / std[c];
    }
  }
}

/* ---------- yazıyı bulma ---------- */
const DET_MEAN = [0.485, 0.456, 0.406], DET_STD = [0.229, 0.224, 0.225];
async function detect(pyr, side, region, invert) {
  const im = pyr[0], r = region ?? { x: 0, y: 0, w: im.w, h: im.h };
  const k = side / Math.max(r.w, r.h);
  const W = Math.max(32, Math.round((r.w * k) / 32) * 32), H = Math.max(32, Math.round((r.h * k) / 32) * 32);
  const t = new Float32Array(3 * W * H);
  sample(pyr, r.x, r.y, r.w, 0, 0, r.h, W, H, DET_MEAN, DET_STD, t, W);
  // 0–1 aralığında v → 1 − v
  if (invert) for (let c = 0, i = 0; c < 3; c++) for (const top = (1 - 2 * DET_MEAN[c]) / DET_STD[c]; i < (c + 1) * W * H; i++) t[i] = top - t[i];
  const out = await det.run({ [det.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, H, W]) });
  const map = out[det.outputNames[0]].data;
  const sx = r.w / W, sy = r.h / H;
  return components(map, W, H).map((b) => fromPoints(b, sx, sy, r.x, r.y)).filter(Boolean);
}
/** Olasılık haritasındaki parçalar: her satırın sol ve sağ uç noktaları + ortalama olasılık */
function components(map, W, H) {
  const seen = new Uint8Array(W * H), stack = new Int32Array(W * H), out = [];
  for (let s = 0; s < map.length; s++) {
    if (seen[s] || map[s] <= 0.2) continue;
    let n = 0, sum = 0, count = 0;
    const lo = new Map(), hi = new Map();
    stack[n++] = s; seen[s] = 1;
    while (n) {
      const i = stack[--n], x = i % W, y = (i / W) | 0;
      sum += map[i]; count++;
      if (!(lo.get(y) <= x)) lo.set(y, x);
      if (!(hi.get(y) >= x)) hi.set(y, x);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, j = Y * W + X;
        if (X >= 0 && X < W && Y >= 0 && Y < H && !seen[j] && map[j] > 0.2) { seen[j] = 1; stack[n++] = j; }
      }
    }
    if (count < 12 || sum / count < 0.4) continue;
    const pts = [];
    for (const [y, x] of lo) pts.push([x, y], [x, y + 1]);
    for (const [y, x] of hi) pts.push([x + 1, y], [x + 1, y + 1]);
    out.push({ pts, score: sum / count });
  }
  return out;
}
/** En küçük alanlı eğik dikdörtgen (dönen kumpas), DB'deki gibi genişletilmiş */
function fromPoints({ pts, score }, sx, sy, ox, oy) {
  pts = pts.map(([x, y]) => [x * sx + ox, y * sy + oy]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const chain = (ps) => { const h = []; for (const p of ps) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...chain(pts), ...chain(pts.reverse())];
  let best = null;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!L) continue;
    const c = (b[0] - a[0]) / L, s = (b[1] - a[1]) / L;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, y] of hull) { const u = x * c + y * s, v = y * c - x * s; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) best = { area, c, s, u0, u1, v0, v1 };
  }
  if (!best) return null;
  let { c, s, u0, u1, v0, v1 } = best;
  // Yönü ±45° içine al: genişlik yatay olsun
  for (let i = 0; i < 4 && !(c > 0 && Math.abs(s) <= c); i++) [c, s, u0, u1, v0, v1] = [-s, c, v0, v1, -u1, -u0];
  const w = u1 - u0, h = v1 - v0;
  if (Math.min(w, h) < 3) return null;
  const e = (w * h * 1.4) / (2 * (w + h));
  u0 -= e; u1 += e; v0 -= e; v1 += e;
  return { cx: ((u0 + u1) / 2) * c - ((v0 + v1) / 2) * s, cy: ((u0 + u1) / 2) * s + ((v0 + v1) / 2) * c, w: u1 - u0, h: v1 - v0, c, s, score };
}

/* ---------- yazıyı okuma ---------- */
const HALF = [0.5, 0.5, 0.5];
/** turn: kutu yan duruyorsa 90° (1) ya da 270° (3) çevirerek, ters ise 180° (2) okur */
async function read(pyr, b, turn = 0) {
  let ux = b.c * b.w, uy = b.s * b.w, vx = -b.s * b.h, vy = b.c * b.h;
  for (let i = 0; i < turn; i++) [ux, uy, vx, vy] = [vx, vy, -ux, -uy];
  const bw = Math.hypot(ux, uy), bh = Math.hypot(vx, vy);
  const W = Math.min(2000, Math.max(16, Math.round((48 * bw) / bh)));
  const S = Math.max(160, Math.ceil(W / 8) * 8);
  const t = new Float32Array(3 * 48 * S);
  sample(pyr, b.cx - (ux + vx) / 2, b.cy - (uy + vy) / 2, ux, uy, vx, vy, W, 48, HALF, HALF, t, S);
  const out = (await rec.run({ [rec.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, 48, S]) }))[rec.outputNames[0]];
  const [, T, N] = out.dims, p = out.data;
  // CTC: yalnızca Latin harfler, rakam ve noktalama aday
  const chars = [];
  let prev = 0;
  for (let i = 0; i < T; i++) {
    let k = 0, v = p[i * N];
    for (const j of IDX) if (p[i * N + j] > v) { v = p[i * N + j]; k = j; }
    if (k && k !== prev) chars.push([LATIN[k], v, i]);
    prev = k;
  }
  let text = '', conf = 0;
  const words = [];
  for (const [ch, v, i] of chars) {
    text += ch; conf += v;
    const at = ((i + 0.5) * S) / T / W;
    if (ch === ' ') words.push(null);
    else {
      let w = words[words.length - 1];
      if (!w) { words.pop(); words.push((w = { t: '', a: at, b: at, s: 1 })); }
      w.t += ch; w.b = at; w.s = Math.min(w.s, v);
    }
  }
  return {
    t: text.trim(), s: chars.length ? conf / chars.length : 0, words: words.filter(Boolean),
    // Satırın sol ucu, yönü ve boyu (sayfa koordinatı)
    x: b.cx - ux / 2, y: b.cy - uy / 2, dx: ux, dy: uy, h: bh,
  };
}
const LATIN = {};
const IDX = [];
CHARS.forEach(([i, c]) => { LATIN[i] = c; IDX.push(i); });

/* ---------- sayfa ---------- */
const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0);
/** Yazının hangi yöne baktığını birkaç uzun kutuyu iki yönde okuyarak bulur */
async function findTurn(pyr, boxes) {
  const long = boxes.filter((b) => Math.max(b.w, b.h) > 3 * Math.min(b.w, b.h));
  const area = (l) => l.reduce((s, b) => s + b.w * b.h, 0);
  const tall = long.filter((b) => b.h > b.w), wide = long.filter((b) => b.w > b.h);
  const side = area(tall) > area(wide);
  const pick = (side ? tall : wide).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 8);
  if (pick.length < 2) return 0;
  const score = async (turn) => { let s = 0; for (const b of pick) { const r = await read(pyr, b, turn); s += r.s * Math.min(r.t.length, 20); } return s; };
  const [a, b] = side ? [1, 3] : [0, 2];
  return (await score(a)) >= (await score(b)) ? a : b;
}

/** Satır adının sağındaki şeritte yazı öbekleri. Bulucu, çizgili tablolarda tek duran rakamları kaçırıyor. */
function pieces(pyr, { x, y, dx, dy, h }) {
  const len = Math.hypot(dx, dy), H = 28, W = Math.max(8, Math.round((len * H) / h));
  const nx = (-dy / len) * h, ny = (dx / len) * h;
  const t = new Float32Array(3 * W * H);
  sample(pyr, x - nx / 2, y - ny / 2, dx, dy, nx, ny, W, H, [0, 0, 0], [1, 1, 1], t, W);
  const P = W * H, g = new Float32Array(P);
  for (let i = 0; i < P; i++) g[i] = t[i] * 0.11 + t[P + i] * 0.59 + t[2 * P + i] * 0.3;
  // Zemin yerel: parlama ve gölge şeridin bir ucunu ötekinden farklı gösterir
  const ink = new Uint8Array(P), R = H * 2, sorted = [], diff = new Float32Array(P);
  for (let a = 0; a < W; a += H) {
    sorted.length = 0;
    for (let c = Math.max(0, a - R); c < Math.min(W, a + H + R); c += 2) for (let r = 0; r < H; r += 2) sorted.push(g[r * W + c]);
    sorted.sort((p, q) => p - q);
    const mid = sorted[sorted.length >> 1], lo = sorted[(sorted.length * 0.02) | 0], hi = sorted[(sorted.length * 0.98) | 0];
    const up = hi - mid > mid - lo, span = Math.max(hi - mid, mid - lo);
    if (span < 0.07) continue;
    for (let c = a; c < Math.min(W, a + H); c++) for (let r = 0; r < H; r++) { const d = up ? g[r * W + c] - mid : mid - g[r * W + c]; diff[r * W + c] = d; if (d > span * 0.45) ink[r * W + c] = 1; }
  }
  // Yatay çizgiler
  for (let r = 0; r < H; r++) { let run = 0; for (let c = 0; c <= W; c++) { if (c < W && ink[r * W + c]) run++; else { if (run > H * 1.6) for (let k = c - run; k < c; k++) ink[r * W + k] = 0; run = 0; } } }
  const col = new Uint8Array(W), full = new Uint8Array(W);
  for (let c = 0; c < W; c++) { let n = 0; for (let r = 0; r < H; r++) n += ink[r * W + c]; full[c] = n > H * 0.86 ? 1 : 0; col[c] = n >= 2 ? 1 : 0; }
  // Dikey çizgiler: boydan boya dolu, dar sütunlar
  for (let c = 0; c < W; c++) if (full[c]) for (let k = Math.max(0, c - 2); k <= Math.min(W - 1, c + 2); k++) col[k] = 0;
  const out = [];
  let from = -1, last = -1;
  const push = () => {
    if (from < 0) return;
    let r0 = H, r1 = -1;
    for (let r = 0; r < H; r++) for (let c = from; c <= last; c++) if (ink[r * W + c]) { if (r < r0) r0 = r; if (r > r1) r1 = r; }
    if (r1 - r0 < H * 0.4) return;
    // Şeridi baştan başa kesen dar leke tablonun çizgisidir, 1 değil
    if (r0 <= 1 && r1 >= H - 2 && last - from < H * 0.4) return;
    const a = Math.max(0, from - 4) / W, b = Math.min(W, last + 5) / W;
    // Öbeğin gerçek ortası: satır adıyla rakam aynı hizada olmayabilir
    const off = Math.max(-0.3, Math.min(0.3, (r0 + r1 + 1) / 2 / H - 0.5));
    const cx = x + dx * ((a + b) / 2) + nx * off, cy = y + dy * ((a + b) / 2) + ny * off;
    out.push({ cx, cy, w: (b - a) * len, h, c: dx / len, s: dy / len, score: 1 });
  };
  for (let c = 0; c < W; c++) {
    if (!col[c]) continue;
    if (from >= 0 && c - last > H * 0.42) { push(); from = -1; }
    if (from < 0) from = c;
    last = c;
  }
  push();
  return out.slice(0, 8);
}

let page = null;
/** image: yeni sayfa; yoksa son sayfa. region: yalnızca bu bölge (düzeltilmiş sayfanın pikselleri) */
async function run({ image, side, region: reg, strips, invert, quarter }, progress) {
  // rot: sayfanın ilk haline göre kaç çeyrek tur (saat yönünde) çevrildiği
  if (image) page = { pyr: pyramid(toRgb(image)), turn: -1, rot: 0 };
  if (strips) {
    const lines = [];
    for (let i = 0; i < strips.length; i++) {
      for (const b of pieces(page.pyr, strips[i])) { const l = await read(page.pyr, b); if (/\d/.test(l.t) && l.s > 0.4) lines.push(l); }
      progress(i / strips.length);
    }
    return { lines, width: page.pyr[0].w, height: page.pyr[0].h, rot: page.rot };
  }
  if (quarter) page = { pyr: pyramid(rotate(page.pyr[0], 1)), turn: -1, rot: (page.rot + 1) % 4 };
  let boxes = await detect(page.pyr, side, reg, invert);
  if (page.turn < 0 && boxes.length) {
    page.turn = await findTurn(page.pyr, boxes);
    if (page.turn) {
      // Sayfayı çevirip yeniden bul: sütunlar ve satırlar düz gelsin
      const q = page.turn === 1 ? 3 : page.turn === 3 ? 1 : 2;
      page.pyr = pyramid(rotate(page.pyr[0], q));
      page.rot = (page.rot + q) % 4;
      boxes = await detect(page.pyr, side, reg, invert);
    }
  }
  const hs = median(boxes.map((b) => Math.min(b.w, b.h)));
  boxes = boxes.filter((b) => b.w > b.h * 0.35 && b.h > hs * 0.4).sort((a, b) => b.score - a.score).slice(0, 220);
  const lines = [];
  for (let i = 0; i < boxes.length; i++) {
    const l = await read(page.pyr, boxes[i]);
    if (l.t && l.s > 0.35) lines.push(l);
    if (i % 5 === 0) progress(i / boxes.length);
  }
  return { lines, width: page.pyr[0].w, height: page.pyr[0].h, rot: page.rot };
}
export { load, run, pyramid, toRgb };
if (typeof WorkerGlobalScope !== 'undefined') {
  let queue = Promise.resolve();
  self.onmessage = ({ data: m }) => {
    queue = queue.then(async () => {
      try {
        await load(m.base);
        self.postMessage({ id: m.id, ok: await run(m, (p) => self.postMessage({ id: m.id, p })) });
      } catch (e) { self.postMessage({ id: m.id, error: String((e && e.message) || e) }); }
    });
  };
}
