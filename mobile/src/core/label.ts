// Besin tablosu: okunan satırların yerinden sütunları ve satırları kurar, sayıları birbirine karşı sınar.
// Sınama: kJ/kcal oranı, kalori = 4·protein + 4·karbonhidrat + 9·yağ (+ 2·lif) ve 100 g ile porsiyon sütununun oranı.
// Sınamayı geçmeyen okuma "check" ile işaretlenir; çok tutarsızsa hiç döndürülmez.

export interface OcrWord { t: string; /** satır boyunca başlangıç ve bitiş (0–1) */ a: number; b: number }
export interface OcrLine {
  t: string; words: OcrWord[];
  /** satırın sol ucu, yön ve uzunluk vektörü, yüksekliği (piksel) */
  x: number; y: number; dx: number; dy: number; h: number;
  /** Okuma güveni (0–1) */
  s?: number;
}
export interface LabelRead {
  kcal: number; p: number; c: number; f: number;
  unit: 'g' | 'ml';
  /** Pakette yazan porsiyon ya da küçük paketin net miktarı */
  portion?: number;
  check: boolean;
  /** Tablonun yeri (düzeltilmiş sayfanın pikselleri) */
  region?: { x: number; y: number; w: number; h: number };
  /** Okunamayıp ötekilerden hesaplanan ya da 0 bırakılan değer */
  guessed?: Macro;
}
type Macro = 'p' | 'c' | 'f';
type Key = 'kcal' | 'f' | 'c' | 'p' | 'sat' | 'sug' | 'fib' | 'pol' | 'other';

export const foldText = (s: string) => s.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/ß/g, 'ss').replace(/ł/g, 'l');

/* ---------- sözcükler ---------- */
// Sıra önemli: "doymuş yağ" içindeki "yağ" toplam yağ sayılmamalı
const WORDS: [Key, string[]][] = [
  ['sat', ['doymus', 'doymamis', 'trans', 'saturated', 'saturates', 'saturate', 'gesattigte', 'satures', 'saturi', 'saturadas', 'zasicene', 'nasycone', 'nenasycene', 'tekli', 'coklu', 'monounsaturated', 'polyunsaturated', 'verzadigde', 'kolesterol', 'cholesterol', 'omega']],
  ['sug', ['sekerler', 'seker', 'sugars', 'sugar', 'zucker', 'sucres', 'zuccheri', 'azucares', 'secera', 'seceri', 'cukry', 'suikers']],
  ['pol', ['polioller', 'poliol', 'polyols', 'polyol', 'eritritol', 'erythritol', 'maltitol', 'mehrwertige']],
  ['fib', ['lif', 'posa', 'fibre', 'fiber', 'fibres', 'ballaststoffe', 'vlakna', 'blonnik', 'vezels']],
  ['kcal', ['enerji', 'energy', 'energie', 'energia', 'energija', 'kalori', 'calories', 'brennwert', 'energetyczna', 'energetica']],
  ['c', ['karbonhidrat', 'karbonhidratlar', 'karbohidrat', 'carbohydrate', 'carbohydrates', 'carbohydrat', 'kohlenhydrate', 'glucides', 'carboidrati', 'carbohidratos', 'ugljikohidrati', 'weglowodany', 'koolhydraten', 'carbs']],
  ['p', ['protein', 'proteinler', 'proteins', 'eiweiss', 'proteines', 'proteine', 'proteini', 'bialko', 'eiwitten', 'proteinas']],
  ['f', ['yag', 'yaglar', 'fat', 'fett', 'lipides', 'grassi', 'grasas', 'masti', 'tluszcz', 'vetten', 'graisses', 'grasses']],
  ['other', ['tuz', 'salt', 'salz', 'sodyum', 'sodium', 'kalsiyum', 'calcium', 'vitamin', 'vitaminler', 'demir', 'potasyum', 'magnezyum', 'cinko', 'nisasta', 'starch', 'laktoz', 'kafein', 'fosfor']],
];
const LOOKUP = new Map<string, Key>();
for (const [k, list] of WORDS) for (const w of list) LOOKUP.set(w, k);

function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
function keyOf(word: string): Key | undefined {
  const exact = LOOKUP.get(word);
  if (exact || word.length < 5) return exact ?? (word === 'yaq' || word === 'vag' || word === 'yao' ? 'f' : undefined);
  const max = word.length >= 9 ? 2 : 1;
  // Bölü işareti düşmüş iki dilli ad: "kaibonhidratcarbohydrate"
  if (word.length >= 10) for (const [w, k] of LOOKUP) if (w.length >= 6 && word.includes(w)) return k;
  let best: Key | undefined, d = max + 1;
  for (const [w, k] of LOOKUP) {
    if (w.length < 5) continue;
    const x = distance(word, w, max);
    if (x < d) { d = x; best = k; }
  }
  return best;
}

/* ---------- parçalar ---------- */
interface Hit { key: Key; x0: number; x1: number; y: number; h: number; slope: number; line: number; at: number }
interface Word { s: string; x: number; y: number }
interface Num {
  x: number; x0: number; y: number; h: number; line: number; at: number;
  raw: string; v: number;
  /** Kalori çifti: kcal değeri */
  kcal?: number; kj?: number;
  unit?: string; pct: boolean;
}

/** "Enerji ve Besin Öğeleri (100 g için)": satır adı değil, tablonun başlığı */
const TITLE = /^\S+\s*(?:ve|and|&|i)\s*(?:b|n|w)[a-z]{3,}/;

/** Rakamların yanındaki tipik okuma hataları */
const cleanLine = (s: string) => foldText(s)
  .replace(/[’‘'`´]/g, "'")
  .replace(/\((?:9|q|g|gr|n|0|o|a)\)/g, '(g)').replace(/^\s*(?:\(\s*[9qg0]|[9qg0]\s*\))\s*$/, '(g)')
  .replace(/(?<=\d)[o](?=[\d.,\s]|$)/g, '0').replace(/(?<![a-z])o(?=[.,]\d)/g, '0')
  .replace(/(?<=\d[.,]?)[il|](?=\d|$|\s)/g, '1').replace(/(?<![a-z\d])[il|](?=[.,]\d)/g, '1');

function readNumbers(s: string): { raw: string; v: number; i: number; end: number; unit?: string; pct: boolean }[] {
  const out: { raw: string; v: number; i: number; end: number; unit?: string; pct: boolean }[] = [];
  for (const m of s.matchAll(/(%\s*)?[<≤]?\s*(\d{1,2}[.,]\d{3}(?!\d)|\d+(?:[.,]\d+)?)(\s*%(?!\s*\d))?\s*(kcal|kca1|kc|k[jiul1|](?=\s*[\d|/l]|\b)|mg|ug|µg|mcg|ml|gr|g(?![a-z])|cal)?/g)) {
    const i = m.index + m[0].indexOf(m[2]);
    // "1827/435" bitişik okunmuş: 18271435
    if (/^\d{5,8}$/.test(m[2])) {
      const r = m[2], cut = [...r].flatMap((_, k) => [[k, k], [k, k + 1]]).find(([a, b]) => a >= 3 && r.length - b >= 2 && (a === b || /[17]/.test(r[a])) && isPair(+r.slice(0, a), +r.slice(b)) && +r.slice(0, a) < 4000);
      if (cut) {
        out.push({ raw: r.slice(0, cut[0]), v: +r.slice(0, cut[0]), i, end: i + cut[0], pct: false }, { raw: r.slice(cut[1]), v: +r.slice(cut[1]), i: i + cut[1], end: i + r.length, pct: false });
        continue;
      }
    }
    if (m[2] === '100' && /^(g|gr|ml|9|q)$/.test(m[4] ?? '')) continue;
    // Sözcüğe yapışık rakam (B12, E330) değer değildir
    if (/[a-z]/.test(s[i - 1] ?? '') && !/kcal|kj/.test(s.slice(Math.max(0, i - 4), i))) continue;
    out.push({ raw: m[2], v: Number(m[2].replace(',', '.')), i, end: i + m[2].length, unit: m[4], pct: !!m[1] || !!m[3] });
  }
  return out;
}
/** Enerji sayıları binlik ayraçlı yazılabilir: 1.621 / 387 */
const energyValue = (raw: string) => (/^\d{1,2}[.,]\d{3}$/.test(raw) ? Number(raw.replace(/[.,]/, '')) : Number(raw.replace(',', '.')));
const isPair = (kj: number, kcal: number) => kcal >= 1 && Math.abs(kj / kcal - 4.184) < Math.max(0.09, 2.6 / kcal);
/** Etiketin altındaki "ortalama yetişkin 8400 kJ/2000 kcal" notu */
const isDaily = (n: number) => n === 8400 || n === 2000 || n === 2500;

/* ---------- tutarlılık ---------- */
type Vals = Partial<Record<Key, Num>>;
interface Column { vals: Vals; header: string; /** Satır adları okunamadı, sıradan çıkarıldı */ loose?: boolean }
const FOUR: Macro[] = ['f', 'c', 'p'];

/** Aynı rakamların başka okunuşları: kaçan virgül (98 → 9,8) ve "g" yerine 9 (5,59 → 5,5) */
function readings(n: Num | undefined, limit = 100): [number, number][] {
  if (!n) return [];
  const out: [number, number][] = [];
  const add = (v: number, cost: number) => { if (v >= 0 && v <= limit && !out.some(([o]) => o === v)) out.push([v, cost]); };
  const s = n.raw.replace(',', '.');
  // Sondaki "g" bazen 9 ya da 1 okunur
  const forms: [string, number][] = [[s, 0]];
  if ((!n.unit || (n.v > 100 && n.v < 1000)) && s.length > 1) {
    const cut = s.slice(0, -1);
    if (/9$/.test(s) && !/\.$/.test(cut)) forms.push([cut, 0.9]);
    else if (/[14]$/.test(s) && s.length > 2 && !/\.$/.test(cut)) forms.push([cut, 1.6]);
  }
  for (const [f, cost] of forms) {
    const lead = /^0\d/.test(f); // "03" tam sayı olamaz: 0,3
    if (!lead) add(Number(f), cost);
    if (f.includes('.')) continue;
    if (f.length >= 2) add(Number(f) / 10, cost + (lead ? 0.1 : 0.9));
    if (f.length >= 3) add(Number(f) / 100, cost + (lead ? 0.2 : 1.6));
  }
  return out;
}

interface Solved {
  kcal: number; p?: number; c?: number; f?: number;
  /** Etiketin kalorisiyle 4/4/9 hesabı arasındaki bağıl fark */
  err: number; diff: number;
  have: number; fixes: number; cost: number;
  /** Kalori etiketten okundu mu, öteki sütunla kaç besin ve kalori tutuyor */
  energy: boolean; agree: number; clash: number; energyAgrees: boolean;
  guessed?: Macro;
  /** Rakamlar okunduğu gibi alınsa hesap hiç tutmuyor */
  forced: boolean;
  /** Neredeyse aynı derecede olası, farklı bir okunuş daha var */
  vague: boolean;
}
const least = (n: Num | undefined) => Math.min(...readings(n).map(([v]) => v));

/** Bir sütunun en tutarlı okunuşu; varsa öteki sütunla (mate = bu sütun × r) birlikte sınanır */
function solve(vals: Vals, mate?: Vals, r = 1): Solved | null {
  const own = vals.kcal?.kcal, other = mate?.kcal?.kcal;
  const energies: [number | undefined, number, boolean][] = [];
  const near = own !== undefined && other !== undefined && Math.abs(own * r - other) <= Math.max(1.2, own * r * 0.03);
  if (own !== undefined) energies.push([own, 0, near]);
  if (other !== undefined && !near) energies.push([other / r, own === undefined ? 0.3 : 0.8, false]);
  // Okuyucu yan yana aynı rakamın birini düşürebiliyor: 444 → 44. Çift (kJ/kcal) okunduysa buna gerek yok
  const e = vals.kcal;
  if (e && own !== undefined && !e.kj && !near && /^\d{2,3}$/.test(e.raw)) {
    for (const v of new Set([...e.raw].map((ch, i) => Number(e.raw.slice(0, i) + ch + e.raw.slice(i))))) if (v <= 950) energies.push([v, 0.6, false]);
  }
  if (!energies.length) energies.push([undefined, 1, false]);
  const small = (k: Key) => { const v = vals[k]; return v && !v.pct && v.v <= 70 ? v.v : 0; };
  const fib = small('fib'), pol = small('pol');
  const sat = vals.sat ? least(vals.sat) : 0, sug = vals.sug ? least(vals.sug) : 0;
  const rm = mate ? Object.fromEntries(FOUR.map((k) => [k, readings(mate[k], 400)])) as Record<Macro, [number, number][]> : null;
  const alts = FOUR.map((k): [number | undefined, number, boolean][] => {
    const own = readings(vals[k]);
    // Bu sütunda yoksa ya da bozuksa öteki sütundan hesapla
    const via = rm ? rm[k].map(([v, c]): [number, number, boolean] => [v / r, c + (own.length ? 1.1 : 0.4), true]).filter(([v]) => v <= 100.5) : [];
    const l: [number | undefined, number, boolean][] = [...own.map(([v, c]): [number, number, boolean] => [v, c, false]), ...via];
    return l.length ? l : [[undefined, 0, false]];
  });
  const all: Solved[] = [];
  for (const [k0, ek, en] of energies) for (const [f, cf, vf] of alts[0]) for (const [c, cc, vc] of alts[1]) for (const [p, cp, vp] of alts[2]) {
    const v: Record<Macro, number | undefined> = { f, c, p };
    const missing = FOUR.filter((k) => v[k] === undefined);
    if (missing.length > 1) continue;
    let guessed: Macro | undefined;
    const known = 4 * (p ?? 0) + 4 * (c ?? 0) + 9 * (f ?? 0);
    if (missing.length) {
      if (k0 === undefined) continue;
      guessed = missing[0];
      const rest = k0 - known - (known + 2 * fib <= k0 ? 2 * fib : 0);
      if (rest < -Math.max(8, k0 * 0.05)) continue;
      v[guessed] = Math.max(0, rest) / (guessed === 'f' ? 9 : 4);
    }
    const [F, C, P] = [v.f as number, v.c as number, v.p as number];
    if (F + C + P > 103) continue;
    const base = 4 * P + 4 * C + 9 * F;
    if (k0 === undefined && base === 0) continue;
    const kcal = k0 ?? base;
    // Lif 2, şeker alkolü 2,4 kcal; kimi etiket bunları hesaba katmaz
    const diff = guessed ? 0 : Math.min(...[base, base + 2 * fib, base - 1.6 * pol, base + 2 * fib - 1.6 * pol].map((x) => Math.abs(x - kcal)));
    const err = diff / Math.max(40, kcal);
    let agree = 0, clash = 0;
    if (rm) FOUR.forEach((k, i) => {
      const via = [vf, vc, vp][i], a = v[k] as number;
      if (k === guessed || via || !rm[k].length) return;
      const tol = (b: number) => 0.06 + (b % 1 ? 0.03 : 0.5) + (a % 1 ? 0.05 : 0.5) * r + b * 0.02;
      if (rm[k].some(([b]) => Math.abs(a * r - b) <= tol(b))) agree++; else clash++;
    });
    const fixes = cf + cc + cp;
    const odd = (sat > F + 0.6 ? 0.6 : 0) + (sug > C + 0.6 ? 0.6 : 0);
    const cost = ek + Math.max(0, err - 0.04) * 10 + err * 5 + fixes * 0.4 + odd + clash * 0.6 - agree * 0.25 - (en ? 0.25 : 0) + (guessed ? 0.9 : 0);
    all.push({ kcal, f: F, c: C, p: P, err, diff, have: 3 - missing.length, fixes, cost, energy: k0 !== undefined, agree, clash, energyAgrees: en, guessed, vague: false, forced: false });
  }
  if (!all.length) return null;
  all.sort((a, b) => a.cost - b.cost);
  const best = all[0];
  const far = (a: number, b: number) => Math.abs(a - b) > Math.max(0.6, a * 0.06);
  best.forced = !all.some((x) => x !== best && x.fixes < best.fixes - 0.5 && x.err < 0.2);
  best.vague = all.some((x) => x.cost - best.cost < 0.35 && x.err <= 0.05 && (far(best.p!, x.p!) || far(best.c!, x.c!) || far(best.f!, x.f!) || far(best.kcal / 9, x.kcal / 9)));
  return best;
}

const HEAD_100 = /(?<!\d)1[0ou][0ou]\s*(?:g|ml|q|9|m|u|i|$)/;
const HEAD_PCT = /%|\bra\d?\b|\bri\b|\bbrd\b|\bnrv\b|\bgda\b|\bdv\b|\bvnr\b/;
/** Sütun başlığındaki porsiyon: "1 porsiyon (25 g)", "45 g*", "1 paket için (35 g)" */
function headPortion(h: string): number | undefined {
  for (const m of h.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|ml|9(?=\)))(?![a-z])/g)) {
    const v = Number(m[1].replace(',', '.'));
    if (v !== 100 && v >= 3 && v <= 1000) return v;
  }
  return undefined;
}

/** Sütunlardan 100 g değerini seçer: her sütun hem "100 g" hem "porsiyon" sayılıp en tutarlı açıklama alınır */
function choose(cols: Column[], all: string): (LabelRead & { cost: number }) | null {
  const unit: 'g' | 'ml' = /100\s*ml/.test(all) && !/100\s*g/.test(all) ? 'ml' : 'g';
  const has100 = /1[0ou][0ou]\s*(?:g|ml|q|9)/.test(all) || cols.some((c) => HEAD_100.test(c.header));
  const list = cols.filter((c) => FOUR.some((k) => c.vals[k])).map((c) => {
    const pct = HEAD_PCT.test(c.header), g = headPortion(c.header), is100 = HEAD_100.test(c.header);
    return { vals: c.vals, pct, g, is100, loose: !!c.loose };
  });
  let best: { s: Solved; g?: number; share?: number; cost: number; sure: boolean } | null = null;
  const offer = (s: Solved | null, extra: number, sure: boolean, g?: number, share?: number) => {
    const k = 100 / (g ?? 100);
    if (s && s.kcal * k <= 930 && (s.p! + s.c! + s.f!) * k <= 104 && (!best || s.cost + extra < best.cost)) best = { s, g, share, cost: s.cost + extra, sure };
  };
  for (const x of list) {
    const pct = x.pct && !x.vals.kcal?.kj ? 1 : 0;
    const thin = FOUR.filter((k) => x.vals[k]).length + (x.vals.kcal ? 1 : 0) < 2;
    // Porsiyon miktarı başlıkta yoksa, yazının herhangi bir yerindeki porsiyon
    const both = x.is100 && !!x.g;
    const as100 = (both ? 0.5 : x.is100 ? 0 : x.g ? 1.3 : 0.35) + pct;
    const asPart = (both ? 0.5 : 0.1) + pct;
    if (!thin) offer(solve(x.vals), as100, !both && (x.is100 || (has100 && list.length === 1 && !x.g)));
    if (x.g && !thin) offer(solve(x.vals), asPart, !both, x.g, x.g);
    for (const y of list) {
      if (y === x) continue;
      const kx = x.vals.kcal?.kcal, ky = y.vals.kcal?.kcal;
      const shares = [y.g, ...(kx && ky && !y.is100 ? [Math.round((100 * ky) / kx)] : [])].filter((g): g is number => !!g && g >= 3 && g <= 600 && g !== 100);
      for (const g of new Set(shares)) {
        // Başlıksız sütunlarda büyük olan 100 g'dır; içecekte porsiyon daha büyük olabilir ama o zaman yazar
        const told = g === y.g;
        if (thin && !told) continue;
        const s = solve(x.vals, y.vals, g / 100);
        offer(s, as100 * (told ? 0.6 : 1) + (told ? 0 : g > 100 ? 0.8 : 0.2) + (y.pct ? 0.6 : 0), (x.is100 && !both) || told || has100, undefined, g);
      }
    }
  }
  if (!best) return null;
  const { s, g, share, sure, cost } = best as { s: Solved; g?: number; share?: number; cost: number; sure: boolean };
  if (cost > 3.2 || s.err > 0.4) return null;
  // İki sütun birbirini doğruluyorsa etiketin kendi yuvarlaması ya da şeker alkolü farkı sorun değil
  const twin = s.agree === 3 && s.energyAgrees && s.err <= 0.15;
  const math = s.energy && !s.guessed && !s.clash && (s.err <= 0.035 || s.diff <= 3) && (s.fixes <= 0.2 || s.agree >= 2 || (s.err <= 0.02 && s.forced && s.fixes < 1.2));
  const check = !((twin || (math && !cols.some((c) => c.loose))) && !s.vague && sure);
  const k = 100 / (g ?? 100), r1 = (n: number) => Math.round(n * 10) / 10, kcal = s.kcal * k;
  const portion = share ?? soloPortion(all);
  return { kcal: kcal < 100 ? r1(kcal) : Math.round(kcal), p: r1(s.p! * k), c: r1(s.c! * k), f: r1(s.f! * k), unit, check, ...(portion ? { portion } : {}), ...(s.guessed ? { guessed: s.guessed } : {}), cost };
}
/** Sütun dışında yazan porsiyon ya da tek kişilik net miktar */
function soloPortion(all: string): number | undefined {
  const s = all.replace(/1[0o][0o]\s*(?:g|ml)\b/g, ' ');
  const a = /(?:porsiyon|serving|portion|paket|adet|dilim|bar)[^\n\d]{0,18}\(?\s*(\d+(?:[.,]\d+)?)\s*(?:g|gr|ml)\b/.exec(s) ?? /(\d+(?:[.,]\d+)?)\s*(?:g|gr|ml)\b[^\n\d]{0,6}\(?1\s*(?:porsiyon|paket|bar|adet)/.exec(s);
  const n = a ? Number(a[1].replace(',', '.')) : 0;
  if (n >= 5 && n <= 1000) return n;
  const net = /net[^\n\d]{0,20}(\d+(?:[.,]\d+)?)\s*(?:g|gr|ml)/.exec(s);
  const m = net ? Number(net[1].replace(',', '.')) : 0;
  return m >= 5 && m <= 330 ? m : undefined;
}

/* ---------- yerleşim ---------- */
const median = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0);

/** Okunan satırlardan besin değerlerini çıkarır; güvenilir bir tablo yoksa null */
export function parseLabelLines(input: OcrLine[]): LabelRead | null {
  const r = parseCosted(input);
  if (!r) return null;
  const { cost, ...read } = r;
  return read;
}
function parseCosted(input: OcrLine[]): (LabelRead & { cost: number }) | null {
  const lines = input.filter((l) => l.t && l.h > 0);
  if (!lines.length) return null;
  const long = lines.filter((l) => l.dx > 3 * l.h);
  const tilt = median((long.length ? long : lines).map((l) => Math.atan2(l.dy, l.dx)));
  const cos = Math.cos(tilt), sin = Math.sin(tilt);
  const turn = (x: number, y: number) => [x * cos + y * sin, y * cos - x * sin];

  const hits: Hit[] = [], nums: Num[] = [];
  const text: { s: string; x0: number; x1: number; y: number; h: number; slope: number }[] = [];
  const words: Word[] = [];
  lines.forEach((l, line) => {
    const [x, y] = turn(l.x, l.y), [dx, dy] = turn(l.dx, l.dy);
    const slope = dx > 3 * l.h ? dy / dx : 0;
    // Harf sırasından satır üzerindeki yere
    let s = '';
    const pos: number[] = [];
    for (const w of l.words) {
      if (s) { s += ' '; pos.push(w.a); }
      for (let i = 0; i < w.t.length; i++) pos.push(w.a + ((w.b - w.a) * i) / Math.max(1, w.t.length - 1));
      s += w.t;
    }
    const c = cleanLine(s);
    const at = (i: number) => pos[Math.min(pos.length - 1, Math.max(0, Math.round((i * s.length) / Math.max(1, c.length))))] ?? 0;
    text.push({ s: c, x0: x, x1: x + dx, y: y + dy / 2, h: l.h, slope });
    for (const m of c.matchAll(/\S+/g)) {
      const a = at(m.index), b = at(m.index + m[0].length - 1);
      words.push({ s: m[0], x: x + (dx * (a + b)) / 2, y: y + dy * ((a + b) / 2) });
    }
    let prev: Hit | null = null;
    for (const m of c.matchAll(/[a-z]{3,}/g)) {
      const key = keyOf(m[0]);
      if (!key || (key === 'kcal' && TITLE.test(c.slice(m.index)))) continue;
      const a = at(m.index), b = at(m.index + m[0].length - 1);
      // "Yağ / Fat", "Doymuş yağ", "of which saturates": yan yana sözcükler tek satır adıdır
      const between = prev ? c.slice(prev.at, m.index) : '';
      if (prev && !/\d/.test(between) && !/[,;•.]\s/.test(between)) {
        if (prev.key !== key && (key === 'sat' || key === 'sug') && prev.key !== 'sat') prev.key = key;
        prev.x1 = x + dx * b; prev.at = m.index + m[0].length;
        continue;
      }
      prev = { key, x0: x + dx * a, x1: x + dx * b, y: y + dy * ((a + b) / 2), h: l.h, slope, line, at: m.index + m[0].length };
      hits.push(prev);
    }
    for (const n of readNumbers(c)) {
      const a = at(n.i), b = at(n.end - 1);
      nums.push({ x: x + (dx * (a + b)) / 2, x0: x + dx * a, y: y + dy * ((a + b) / 2), h: l.h, line, at: n.i, raw: n.raw, v: n.v, unit: n.unit, pct: n.pct });
    }
  });
  const all = readingOrder(text);
  const table = fromTable(hits, nums, text, words);
  const flow = fromFlow(all);
  const reads = [table && choose(table, all), flow && choose(flow, all)].filter((r) => r !== null);
  if (!reads.some((r) => !r.check)) {
    const grid = fromEnergy(hits, nums, words);
    const r = grid && choose(grid, all);
    if (r) reads.push({ ...r, cost: r.cost + 0.4 });
  }
  const best = reads.sort((a, b) => Number(a.check) - Number(b.check) || a.cost - b.cost)[0];
  return best ?? null;
}

function readingOrder(text: { s: string; x0: number; x1: number; y: number; h: number }[]): string {
  const rows: (typeof text)[] = [];
  for (const t of [...text].sort((a, b) => a.y - b.y)) {
    const r = rows.find((q) => Math.abs(q[q.length - 1].y - t.y) < 0.45 * Math.min(t.h, q[q.length - 1].h) && q.every((o) => t.x0 > o.x1 - t.h || t.x1 < o.x0 + t.h));
    if (r) r.push(t); else rows.push([t]);
  }
  return rows.map((r) => r.sort((a, b) => a.x0 - b.x0).map((t) => t.s).join('  ')).join('\n');
}

/** Çizgili ya da hizalı tablo: satır adları solda, değerler sağda */
function fromTable(hits: Hit[], nums: Num[], text: { s: string; x0: number; x1: number; y: number; h: number; slope: number }[], words: Word[]): Column[] | null {
  const macros = hits.filter((h) => FOUR.includes(h.key as Macro) || h.key === 'kcal');
  if (macros.length < 3) return null;
  const H = median(macros.map((h) => h.h));
  // Bir yükseklikteki yerel eğim: yakın uzun satırların eğimi
  const slopeAt = (y: number, x: number) => {
    let w = 0, s = 0;
    for (const t of text) if (t.x1 - t.x0 > 4 * t.h) { const d = Math.hypot((t.y - y) / H, (t.x0 - x) / (6 * H)); const k = 1 / (0.5 + d * d); w += k; s += t.slope * k; }
    return w ? s / w : 0;
  };
  // Aynı ad iki kez geçiyorsa (Türkçe/İngilizce tablo, içindekiler) sağında sayı olan ve tabloya en yakın olan
  type Row = { hit: Hit; nums: Num[]; y(x: number): number };
  const rows: Row[] = hits.map((hit) => { const k = slopeAt(hit.y, hit.x1); return { hit, nums: [], y: (x: number) => hit.y + k * (x - (hit.x0 + hit.x1) / 2) }; });
  // Kısa satır adlarının eğimi oynaktır: kalori çifti kalori satırının hizasında olmalı
  const byRow = new Map<number, Num[]>();
  for (const n of nums) byRow.set(n.line, [...(byRow.get(n.line) ?? []), n]);
  const pairsAll = [...byRow.values()].flatMap((l) => mergeEnergy(l, H)).filter((n) => n.kj !== undefined && n.kj > 60);
  let tune = 0, tuned = Infinity;
  for (const r of rows) if (r.hit.key === 'kcal') for (const n of pairsAll) {
    const mid = (r.hit.x0 + r.hit.x1) / 2, d = n.y - r.y(n.x);
    if (n.x > r.hit.x1 && Math.abs(d) < 1.4 * H && Math.abs(d) < tuned) { tuned = Math.abs(d); tune = d / Math.max(H, n.x - mid); }
  }
  if (tune) for (const r of rows) { const y = r.y, mid = (r.hit.x0 + r.hit.x1) / 2; r.y = (x) => y(x) + tune * (x - mid); }
  for (const n of nums) {
    if (isDaily(energyValue(n.raw)) && /kcal|kj|ki/.test(n.unit ?? 'kj')) continue;
    let best: Row | null = rows.filter((r) => r.hit.line === n.line && n.at >= r.hit.at).sort((a, b) => b.hit.at - a.hit.at)[0] ?? null, bd = 0.75;
    if (!best) for (const r of rows) {
      if (n.x < r.hit.x1 || (n.line === r.hit.line && n.at < r.hit.at)) continue;
      const far = (n.x - r.hit.x1) / H;
      if (far > 45) continue;
      const d = Math.abs(n.y - r.y(n.x)) / H + (n.line === r.hit.line ? -0.5 : 0) + far * 0.004;
      if (d < bd) { bd = d; best = r; }
    }
    if (best) best.nums.push(n);
  }
  // Kalori çiftlerini birleştir
  const energyRows = rows.filter((r) => r.hit.key === 'kcal');
  for (const r of energyRows) r.nums = mergeEnergy(r.nums, H);
  // Enerji satırının adı okunamadıysa çift kendini ele verir
  if (!energyRows.some((r) => r.nums.some((n) => n.kcal !== undefined))) {
    const byLine = new Map<number, Num[]>();
    for (const n of nums) byLine.set(n.line, [...(byLine.get(n.line) ?? []), n]);
    const pairs = [...byLine.values()].flatMap((l) => mergeEnergy(l, H).filter((n) => n.kj !== undefined));
    const top = Math.min(...macros.map((m) => m.y));
    const near = pairs.filter((n) => Math.abs(n.y - top) < 5 * H);
    if (near.length) rows.push({ hit: { key: 'kcal', x0: 0, x1: 0, y: near[0].y, h: H, slope: 0, line: -1, at: 0 }, nums: near, y: () => near[0].y });
  }
  // Kalori satırına en yakın, sayılı satırlar tabloyu oluşturur
  const anchor = rows.filter((r) => r.hit.key === 'kcal' && r.nums.some((n) => n.kcal !== undefined))
    .map((r) => ({ r, n: rows.filter((q) => q.nums.length && q !== r && Math.abs(q.hit.y - r.hit.y) < 16 * H).length })).sort((a, b) => b.n - a.n)[0]?.r;
  const used = new Map<Key, Row>();
  const dist = (r: Row) => (anchor ? Math.abs(r.hit.y - anchor.hit.y) / H + (anchor.hit.line >= 0 ? Math.abs(r.hit.x0 - anchor.hit.x0) / (3 * H) : 0) + (r.hit.y < anchor.hit.y - H ? 6 : 0) : r.hit.y / H);
  for (const r of [...rows].sort((a, b) => dist(a) - dist(b))) {
    if (r.hit.key === 'other' || used.has(r.hit.key) || !r.nums.length) continue;
    used.set(r.hit.key, r);
  }
  if (anchor) used.set('kcal', anchor);
  if ([...used.keys()].filter((k) => k !== 'kcal').length < 2) return null;

  // Sütunlar: yamuk çekilmiş tabloda sütunlar yana yatar; sayıları en dar kümelere toplayan yatıklığı bul
  const order = [...used.values()].sort((a, b) => a.hit.y - b.hit.y);
  const cells = order.flatMap((r) => r.nums.filter((n) => r.hit.key !== 'kcal' || n.kcal !== undefined).map((n) => ({ n, r, off: n.line === r.hit.line ? 0 : Math.abs(n.y - r.y(n.x)) / H })));
  const ref = median(cells.map((c) => c.n.y));
  const group = (k: number) => {
    const list = cells.map((c) => ({ ...c, x: c.n.x - k * (c.n.y - ref) })).sort((a, b) => a.x - b.x);
    const out: (typeof list)[] = [];
    for (const c of list) { const g = out[out.length - 1]; if (g && c.x - g[g.length - 1].x < 1.15 * H) g.push(c); else out.push([c]); }
    // Aynı satırdan iki sayı aynı sütuna düşmemeli; az ve dar sütun iyidir
    const cost = out.reduce((s, g) => {
      const mid = median(g.map((c) => c.x));
      return s + 1.2 + g.reduce((q, c) => q + Math.min(1, Math.abs(c.x - mid) / H) * 0.5, 0) + (g.length - new Set(g.map((c) => c.r)).size) * 0.8;
    }, 0);
    return { k, out, cost: cost + Math.abs(k) };
  };
  let shape = group(0);
  for (let k = -0.4; k <= 0.4; k += 0.02) { const g = group(k); if (g.cost < shape.cost - 0.01) shape = g; }
  const cols: { at(y: number): number; vals: Vals; pct: number; n: number }[] = [];
  for (const g of shape.out) {
    // Tablonun dikey çizgisi "1" diye okunur
    if (g.filter((c) => c.n.raw === '1').length > g.length * 0.6) continue;
    const mid = median(g.map((c) => c.x)), vals: Vals = {};
    for (const c of [...g].sort((a, b) => a.off + Math.abs(a.x - mid) / H * 0.3 - b.off - Math.abs(b.x - mid) / H * 0.3)) if (!vals[c.r.hit.key]) vals[c.r.hit.key] = c.n;
    const n = Object.values(vals);
    cols.push({ at: (y) => mid + shape.k * (y - ref), vals, pct: n.filter((q) => q.pct).length, n: n.length });
  }
  const topY = Math.min(...order.map((r) => r.hit.y));
  // "Enerji" adı okunamadıysa kJ/kcal çifti yine de sütunun tepesinde durur
  for (const c of cols) if (!c.vals.kcal && !c.pct && c.n >= 2) {
    const e = pairsAll.filter((n) => n.y > topY - 4 * H && n.y < topY + H && Math.abs(n.x - c.at(n.y)) < 2.6 * H).sort((a, b) => b.y - a.y)[0];
    if (e && !cols.some((o) => o.vals.kcal === e)) { c.vals.kcal = e; c.n++; }
  }
  // "%1" çoğu zaman "961" diye okunur: yüzde işareti geçen sütunda bunlar da yüzdedir
  for (const c of cols) if (c.pct) for (const n of Object.values(c.vals)) if (n && !n.pct && /^(96|9|46|86)\d/.test(n.raw)) c.pct++;
  const kept = cols.filter((c) => (c.n >= 2 || (c.n === 1 && !c.vals.kcal)) && c.pct < c.n / 2).sort((a, b) => a.at(topY) - b.at(topY));
  // Başlık sözcüğünü altındaki en yakın sütuna ver (yüzde sütunları dahil)
  const byCol = new Map<object, string[]>();
  const give = (c: object, t: string) => byCol.set(c, [...(byCol.get(c) ?? []), t]);
  const real = cols.filter((q) => q.n >= 2);
  for (const t of text.filter((t) => t.y < topY - 0.4 * H && t.y > topY - 5.5 * H).sort((a, b) => a.y - b.y)) {
    const under = real.filter((q) => q.at(t.y) > t.x0 - H && q.at(t.y) < t.x1 + H);
    if (under.length < 2) {
      const mid = (t.x0 + t.x1) / 2;
      const c = under[0] ?? real.map((q) => ({ q, d: Math.abs(q.at(t.y) - mid) })).filter((q) => q.d < 4 * H).sort((a, b) => a.d - b.d)[0]?.q;
      if (c) give(c, t.s);
      continue;
    }
    // Birden çok sütunun başlığı tek satır okunmuş: sözcük sözcük dağıt
    for (const w of words.filter((w) => Math.abs(w.y - t.y) < 0.6 * H && w.x > t.x0 && w.x < t.x1)) give(real.map((q) => ({ q, d: Math.abs(q.at(w.y) - w.x) })).sort((a, b) => a.d - b.d)[0].q, w.s);
  }
  if (!kept.length) return null;
  const keyAt = new Map<Num, Key>();
  for (const r of rows) for (const n of r.nums) keyAt.set(n, r.hit.key);
  return kept.map((c) => ({ vals: fillByOrder(c.vals, nums, keyAt, H), header: (byCol.get(c) ?? []).join(' ') }));
}

// Etiketlerde satır sırası bellidir; adı okunamayan ya da kayan satırlar sıradan tamamlanır
const ORDERS: Key[][] = [
  ['f', 'sat', 'c', 'sug', 'fib', 'p', 'other'], ['f', 'sat', 'c', 'sug', 'p', 'other'], ['f', 'sat', 'other', 'c', 'sug', 'fib', 'p', 'other'],
  ['f', 'sat', 'other', 'c', 'sug', 'p', 'other'], ['f', 'c', 'sug', 'p'], ['f', 'c', 'p'], ['p', 'c', 'f'], ['p', 'c', 'sug', 'f', 'sat'], ['f', 'sat', 'c', 'p'],
  ['p', 'c', 'sug', 'f', 'sat', 'other', 'fib'], ['f', 'sat', 'c', 'sug', 'pol', 'fib', 'p', 'other'],
];
function fillByOrder(vals: Vals, nums: Num[], keyAt: Map<Num, Key>, H: number): Vals {
  const e = vals.kcal;
  if (e?.kcal === undefined) return vals;
  const now = solve(vals);
  if (now && now.have === 3 && now.err < 0.05 && !now.fixes) return vals;
  // Kalorinin altındaki sütun: aynı hizada, sık aralıklı sayılar
  const seq: Num[] = [];
  let x = e.x, y = e.y;
  for (const n of [...nums].sort((a, b) => a.y - b.y)) {
    if (n.y < e.y + 0.5 * H || n.pct || n.v > 100 && n.raw.length > 3) continue;
    if (Math.abs(n.x - x) > 2.2 * H) continue;
    if (n.y - y > 3.6 * H) break;
    if (seq.length && n.y - y < 0.45 * H) continue;
    seq.push(n); x = (x + n.x) / 2; y = n.y;
  }
  if (seq.length < 3) return vals;
  const step = median(seq.slice(1).map((n, i) => n.y - seq[i].y));
  const cells: (Num | undefined)[] = [];
  seq.forEach((n, i) => {
    const gap = i ? n.y - seq[i - 1].y : n.y - e.y;
    for (let k = Math.min(2, Math.round(gap / step) - 1); k > 0; k--) cells.push(undefined);
    cells.push(n);
  });
  let best: { v: Vals; cost: number } | null = null;
  for (const o of ORDERS) {
    if (cells.length < o.lastIndexOf('p') + 1 || cells.length < o.lastIndexOf('f') + 1) continue;
    const v: Vals = { kcal: e };
    let clash = 0, hold = 0;
    o.forEach((k, i) => {
      const n = cells[i];
      if (!n) return;
      const known = keyAt.get(n);
      if (known === k) hold++;
      else if (known && known !== 'kcal') clash++;
      if (k !== 'other') v[k] = n;
    });
    const r = solve(v);
    if (!r || r.have < 3 || r.err > 0.06 || clash > hold / 2 + 1) continue;
    const cost = r.err * 4 + r.fixes * 0.3 + clash * 0.4 - hold * 0.05 + (((v.sat?.v ?? 0) > (r.f as number) + 0.6) || ((v.sug?.v ?? 0) > (r.c as number) + 0.6) ? 1 : 0);
    if (cost < 0.9 && (!best || cost < best.cost)) best = { v, cost };
  }
  return best ? best.v : vals;
}

/** Satır adları okunamadıysa: kJ/kcal çiftinin altındaki sayı sütunu etiketlerdeki olağan sıraya göre yorumlanır */
function fromEnergy(hits: Hit[], nums: Num[], words: Word[]): Column[] | null {
  const byLine = new Map<number, Num[]>();
  for (const n of nums) byLine.set(n.line, [...(byLine.get(n.line) ?? []), n]);
  const pairs = [...byLine.values()].flatMap((l) => mergeEnergy(l, l[0].h)).filter((n) => n.kj !== undefined && n.kj > 60 && !isDaily(n.kj) && !isDaily(n.kcal!));
  const cols: Column[] = [];
  for (const e of pairs.slice(0, 6)) {
    const H = e.h, keyAt = new Map<Num, Key>();
    // Okunabilen satır adları ipucu olarak
    for (const n of nums) {
      const near = hits.filter((q) => q.x1 < n.x && Math.abs(q.y - n.y) < 0.6 * H).sort((a, b) => Math.abs(a.y - n.y) - Math.abs(b.y - n.y))[0];
      if (near) keyAt.set(n, near.key);
    }
    const vals = fillByOrder({ kcal: e }, nums, keyAt, H);
    if (!FOUR.every((k) => vals[k])) continue;
    const header = words.filter((w) => w.y < e.y - 0.5 * H && w.y > e.y - 5.5 * H && Math.abs(w.x - e.x) < 3.5 * H).sort((a, b) => a.y - b.y || a.x - b.x).map((w) => w.s).join(' ');
    cols.push({ vals, header, loose: true });
  }
  return cols.length ? cols : null;
}

/** Bir satırdaki enerji sayılarını sütun başına tek değere indirir */
function mergeEnergy(list: Num[], H: number): Num[] {
  // 100 g'da 3800 kJ'den fazlası olamaz
  const s = list.filter((n) => !n.pct).map((n) => ({ ...n, v: energyValue(n.raw) })).filter((n) => n.v < 4000).sort((a, b) => a.x - b.x);
  const out: Num[] = [], done = new Set<Num>();
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < Math.min(s.length, i + 3); j++) {
    if (done.has(s[i]) || done.has(s[j])) continue;
    const [a, b] = [s[i], s[j]];
    const kj = Math.max(a.v, b.v);
    const kcal = Math.min(a.v, b.v);
    if (!isPair(kj, kcal) && /^1\d{2,3}$/.test(b.raw) && isPair(a.v, Number(b.raw.slice(1)))) { out.push({ ...a, x: (a.x + b.x) / 2, kj: a.v, kcal: Number(b.raw.slice(1)) }); done.add(a); done.add(b); continue; }
    if (isPair(kj, kcal) && Math.abs(a.x - b.x) < 9 * H) { out.push({ ...a, x: (a.x + b.x) / 2, kj, kcal }); done.add(a); done.add(b); }
  }
  for (const n of s) {
    if (done.has(n)) continue;
    if (/^k[jiu]$/.test(n.unit ?? '')) { out.push({ ...n, kcal: n.v / 4.184 }); continue; }
    // Çiftin yarısı okunamadı: "/" yanındaki tek sayı kJ olabilir, 950 üstü kesin kJ
    if (n.v > 950) out.push({ ...n, kcal: n.v / 4.184 });
    else if (!out.some((o) => Math.abs(o.x - n.x) < 3 * H)) out.push({ ...n, kcal: n.v });
  }
  return out.sort((a, b) => a.x - b.x);
}

/** Düz yazı: "Enerji 1355 kJ / 326 kcal, Yağ 25 g, …"; ad yeniden geçince yeni sütun başlar */
function fromFlow(all: string): Column[] | null {
  const s = all.replace(/\n/g, ' ');
  const marks: { key: Key; i: number; end: number }[] = [];
  for (const m of s.matchAll(/[a-z]{3,}/g)) {
    const key = keyOf(m[0]);
    if (!key || (key === 'kcal' && TITLE.test(s.slice(m.index)))) continue;
    const last = marks[marks.length - 1];
    if (last && !/\d/.test(s.slice(last.end, m.index)) && m.index - last.end < 24 && !/[,;•]/.test(s.slice(last.end, m.index))) {
      if (last.key !== key && (key === 'sat' || key === 'sug') && last.key !== 'sat') last.key = key;
      last.end = m.index + m[0].length;
    } else marks.push({ key, i: m.index, end: m.index + m[0].length });
  }
  const cols: Column[] = [];
  let cur: Column | null = null, from = 0;
  marks.forEach((mk, i) => {
    const stop = Math.min(marks[i + 1]?.i ?? s.length, mk.end + 260);
    const list = readNumbers(s.slice(mk.end, stop)).filter((n) => !n.pct)
      .map((n): Num => ({ x: n.i, x0: n.i, y: 0, h: 1, line: 0, at: n.i, raw: n.raw, v: n.v, unit: n.unit, pct: false }));
    if (mk.key === 'other') return;
    const n = mk.key === 'kcal' ? mergeEnergy(list, 3).find((x) => x.kcal !== undefined && !isDaily(Math.round(x.kcal))) : list[0];
    // Çok dilli etikette ad ile değer arasına başka dillerdeki adlar girer
    if (!n || (n.x > (mk.key === 'kcal' ? 60 : 22) && s.slice(mk.end, mk.end + n.x).split('/').length < 4)) return;
    if (!cur || (mk.key === 'kcal' && Object.keys(cur.vals).length > 1) || cur.vals[mk.key]) {
      if (mk.key !== 'kcal' && cur?.vals[mk.key]) return;
      cur = { vals: {}, header: s.slice(Math.max(from, mk.i - 90), mk.i) };
      cols.push(cur);
    }
    cur.vals[mk.key] = n;
    from = mk.end;
  });
  return cols.length ? cols : null;
}

/** Tablonun bulunduğu bölge (piksel): ikinci, yakın plan okuma için; yoksa null */
export function labelRegion(lines: OcrLine[], width: number, height: number): { x: number; y: number; w: number; h: number } | null {
  const marks: { x: number; y: number; x1: number; y1: number; h: number; row: boolean }[] = [];
  for (const l of lines) {
    const s = cleanLine(l.t);
    const keys = [...s.matchAll(/[a-z]{3,}/g)].map((m) => keyOf(m[0])).filter(Boolean);
    const n = readNumbers(s).map((q) => energyValue(q.raw));
    const pair = n.some((a, i) => n.slice(i + 1).some((b) => !isDaily(a) && isPair(Math.max(a, b), Math.min(a, b)) && Math.max(a, b) > 40));
    const title = /besin|nutrition|nahrwert|nutritio/.test(s);
    if (!keys.length && !pair && !title) continue;
    marks.push({ x: Math.min(l.x, l.x + l.dx), x1: Math.max(l.x, l.x + l.dx), y: Math.min(l.y, l.y + l.dy) - l.h / 2, y1: Math.max(l.y, l.y + l.dy) + l.h / 2, h: l.h, row: s.length < 60 });
  }
  if (marks.length < 2) return null;
  const H = median(marks.map((m) => m.h));
  // Birbirine yakın satırların en kalabalık kümesi
  let best: typeof marks = [];
  for (const m of marks) {
    const group = [m];
    for (let i = 0; i < group.length; i++) for (const o of marks) {
      if (group.includes(o)) continue;
      const g = group[i];
      if (o.y - g.y1 < 3 * H && g.y - o.y1 < 3 * H && o.x - g.x1 < 8 * H && g.x - o.x1 < 8 * H) group.push(o);
    }
    if (group.length > best.length) best = group;
  }
  if (best.length < 2) return null;
  const x0 = Math.min(...best.map((m) => m.x)), x1 = Math.max(...best.map((m) => m.x1)), y0 = Math.min(...best.map((m) => m.y)), y1 = Math.max(...best.map((m) => m.y1));
  const px = (x1 - x0) * 0.12 + 3 * H, py = 3.5 * H;
  // Sayı sütunları sağda kalmış olabilir
  const x = Math.max(0, x0 - px), y = Math.max(0, y0 - py), r = Math.min(width, x1 + px + 6 * H), b = Math.min(height, y1 + py);
  return { x, y, w: r - x, h: b - y };
}

/** Satır adlarının sağındaki şeritler: bulucunun kaçırdığı tek rakamları okumak için */
export function labelStrips(lines: OcrLine[], width: number): { x: number; y: number; dx: number; dy: number; h: number }[] {
  const rows: { l: OcrLine; key: Key }[] = [];
  for (const l of lines) {
    const s = cleanLine(l.t);
    if (s.length > 48 || l.dx < 1.2 * l.h) continue;
    const m = [...s.matchAll(/[a-z]{3,}/g)].filter((q) => keyOf(q[0]) && !TITLE.test(s.slice(q.index)));
    if (m.length && m[0].index < 8) rows.push({ l, key: keyOf(m[0][0]) as Key });
  }
  if (rows.length < 3) return [];
  const H = median(rows.map((r) => r.l.h));
  const slope = median(rows.map((r) => r.l.dy / r.l.dx));
  const y0 = Math.min(...rows.map((r) => r.l.y)), y1 = Math.max(...rows.map((r) => r.l.y));
  // Tablonun sağ sınırı: aynı yükseklikteki yazılardan en sağdaki, sayfa kenarını aşmadan
  const right = Math.max(...lines.filter((l) => l.y > y0 - 5 * H && l.y < y1 + 2 * H).map((l) => l.x + l.dx));
  const left = median(rows.map((r) => r.l.x));
  return rows.filter((r) => Math.abs(r.l.x - left) < 6 * H).slice(0, 14).map(({ l }) => {
    const x = l.x + l.dx + 0.1 * H, end = Math.min(width, Math.max(right + H, x + 8 * H), x + 45 * H);
    // Satırın kendi eğimi kısa adlarda oynaktır; tablonunkiyle karıştır
    const k = l.dx > 6 * H ? (l.dy / l.dx + slope) / 2 : slope;
    return { x, y: l.y + l.dy, dx: end - x, dy: (end - x) * k, h: Math.min(l.h, 1.15 * H) };
  }).filter((q) => q.dx > 1.5 * q.h);
}
/** Şeritlerden okunanları ekler; zaten okunmuş bir sayının üstüne yazmaz */
export function addStripReads(lines: OcrLine[], extra: OcrLine[]): OcrLine[] {
  const hit = (a: OcrLine, x: number, y: number) => x > a.x - a.h * 0.3 && x < a.x + a.dx + a.h * 0.3 && Math.abs(a.y + (a.dy * (x - a.x)) / Math.max(1, a.dx) - y) < 0.55 * a.h;
  return [...lines, ...extra.filter((e) => !lines.some((l) => /\d/.test(l.t) && hit(l, e.x + e.dx / 2, e.y + e.dy / 2)))];
}

/** Aynı sayfanın iki okumasını birleştirir: üst üste gelen satırlardan daha güvenle okunanı kalır */
function mergeReads(a: OcrLine[], b: OcrLine[]): OcrLine[] {
  const box = (l: OcrLine) => ({ x0: l.x, x1: l.x + l.dx, y: l.y + l.dy / 2, h: l.h });
  const worth = (l: OcrLine) => (l.s ?? 0.5) * Math.sqrt(Math.min(l.t.length, 40));
  const out = [...a];
  for (const l of b) {
    const p = box(l);
    const over = out.filter((o) => { const q = box(o); return Math.abs(q.y - p.y) < 0.5 * Math.max(q.h, p.h) && Math.min(q.x1, p.x1) - Math.max(q.x0, p.x0) > 0.4 * Math.min(q.x1 - q.x0, p.x1 - p.x0); });
    if (over.length && Math.max(...over.map(worth)) >= worth(l)) continue;
    for (const o of over) out.splice(out.indexOf(o), 1);
    out.push(l);
  }
  return out;
}

export interface OcrPage { lines: OcrLine[]; width: number; height: number }
interface Region { x: number; y: number; w: number; h: number }
export interface OcrRequest {
  side?: number;
  /** Renkleri ters çevirerek ara: siyah zemindeki beyaz yazı için */
  invert?: boolean;
  /** Sayfayı çeyrek tur çevir */
  quarter?: boolean;
  region?: { x: number; y: number; w: number; h: number }; strips?: { x: number; y: number; dx: number; dy: number; h: number }[] }

/** Okuma akışı: hızlı bakış, tabloya yakınlaşma, gerekirse başka ölçek. Sınamayı geçen ilk okuma kazanır. */
export async function readLabelPage(run: (r: OcrRequest) => Promise<OcrPage>, step?: (n: number, of: number) => void): Promise<LabelRead | null> {
  let best: (LabelRead & { cost: number }) | null = null;
  const OF = 3;
  let joined: OcrLine[] = [], size = '';
  const done = () => best && !best.check;
  const look = async (req: OcrRequest, n: number) => {
    step?.(n, OF);
    const page = await run(req);
    const strips = labelStrips(page.lines, page.width);
    if (strips.length) page.lines = addStripReads(page.lines, (await run({ strips })).lines);
    const offer = (lines: OcrLine[]) => {
      const r = parseCosted(lines);
      if (r && (!best || Number(r.check) < Number(best.check) || (r.check === best.check && r.cost < best.cost))) best = r;
    };
    offer(page.lines);
    // Önceki okumalarla aynı yönde duruyorsa birleştir
    const same = joined.length > 0 && !req.quarter && size === `${page.width}x${page.height}`;
    if (!done() && same) { joined = mergeReads(joined, page.lines); offer(joined); } else if (!same) joined = page.lines;
    size = `${page.width}x${page.height}`;
    return page;
  };
  const zoom = (g: { w: number; h: number }, k: number) => Math.min(1920, Math.max(960, Math.round((Math.max(g.w, g.h) * k) / 32) * 32));
  const letters = (p: OcrPage) => p.lines.reduce((n, l) => n + (l.t.length > 3 ? l.t.length : 0), 0);
  let page = await look({ side: 1280 }, 0);
  let region: Region | null = labelRegion(page.lines, page.width, page.height);
  // Tablo hiç görünmediyse: ters renk, yan duran sayfa, büyük ölçek
  if (!done() && !region) {
    const dark = await look({ side: 1280, invert: true }, 1);
    region = labelRegion(dark.lines, dark.width, dark.height);
    if (!done() && !region) {
      page = letters(page) + letters(dark) < 80 ? await look({ side: 960, quarter: true, invert: true }, 1) : await look({ side: 2240, invert: true }, 1);
      region = labelRegion(page.lines, page.width, page.height);
    }
  }
  if (!done() && region) await look({ side: zoom(region, 1.6), region }, 1);
  if (!done() && region) await look({ side: Math.round((zoom(region, 1.6) * 0.75) / 32) * 32, region, invert: true }, 2);
  if (!best) return null;
  const { cost, ...read } = best as LabelRead & { cost: number };
  return region ? { ...read, region } : read;
}
