// Tendon çalışması: itiş ve bekleme setleri, zamanlayıcı planı, haftalık doz, video bağlantıları ve dayanaklar.
// Hareket fikirleri dört açık videodan (TENDON_VIDEOS); açı, doz ve gün düzeni araştırmalara göre ayarlandı:
// - Yük: en yüksek gücün ~%90'ıyla 3 sn it / 3 sn bırak (Mersmann 2017, PMC5717808); %55 yetmiyor (Arampatzis 2010).
//   Yavaş ve ağır tekrar da aynı işi görür (Bohm 2015, PMC4532714).
// - Doz: haftada bacak başına 180 sn, 300 sn kadar etkili (Tsai 2024, PMC10960029).
// - Açı: Aşil yalnızca gerilmişken, topuk aşağıdayken sertleşti (Lambrianides 2024, PubMed 38671559).
// - Aralık: kolajen yapımı yüklenmeden sonra günlerce yüksek kalır (Magnusson 2010; Miller 2005, PMC1474228).
// - Bacak: tükenişsiz kısa itiş kuvveti artırır, kası az büyütür (Zou 2023, PMC10001567).
// Bu dosya yalnızca tip içe aktarır: gym.ts seanslarını kurarken buradaki hareketleri kullanır.
import type { Exercise } from './workout';

export type Tendon = 'asil' | 'diz' | 'dirsek' | 'omuz';
export const TENDONS: Record<Tendon, string> = { asil: 'Aşil', diz: 'Diz', dirsek: 'Dirsek', omuz: 'Omuz' };

/** Zamanlayıcıyla yapılan set: it/tut ve bırak süreleri */
export interface Hold {
  /** itiş ya da bekleme (sn) */
  on: number;
  /** itişler ve taraflar arasındaki boşluk (sn) */
  off?: number;
  /** taraf başına itiş sayısı */
  reps?: number;
  sides?: string[];
  /** taraf adı ("bacak", "kol"); yoksa taraflar kendi adıyla yazılır */
  unit?: string;
  /** 'alt': her itişte taraf değişir · 'each': bir taraf bitince öbürü */
  swap?: 'alt' | 'each';
}

/* ---------- hareketler ---------- */
export function holdText(h: Hold): string {
  const one = `${(h.reps ?? 1) > 1 ? `${h.reps} × ` : ''}${h.on} sn`;
  return !h.sides?.length ? one : h.unit ? `${h.unit} başına ${one}` : h.sides.map((s) => `${s} ${h.on} sn`).join(' + ');
}
const LEGS = { sides: ['sol', 'sağ'], unit: 'bacak' };
const ARMS = { sides: ['sol', 'sağ'], unit: 'kol' };
const hold = (n: string, s: number, rest: number, h: Hold, tip: string, more: Partial<Exercise> = {}): Exercise =>
  ({ n, s, r: holdText(h), rest, kg: 0, met: 3.5, tip, hold: h, ...more });
/** Sabit yüke karşı 6 × 3 sn; bacaklar sırayla */
const PUSH: Hold = { on: 3, off: 3, reps: 6, swap: 'alt', ...LEGS };
const CALF: Hold = { on: 30, off: 5, swap: 'each', ...LEGS };
const WALL: Hold = { on: 40 };

export const TX = {
  asil: hold('Aşil İtişi', 5, 30, PUSH,
    'Ayakta calf raise makinesinde pimi kaldıramayacağın ağırlığa tak. Makine yoksa Smith’te barı omuz hizasında kancada bırak ve ağır yükle. Tek ayağının önü basamakta ya da 2–3 cm’lik plakada, topuğun aynı hizada ya da az aşağıda, dizin kilitli, karnın sıkı. Gücü 1 sn’de kur, 3 sn tut, bırak, bacak değiştir. Topuğun yükselmesin: Aşil gerilmişken güçlenir.', {
      tendon: 'asil', alt: [
        { n: 'Ayakta Calf Raise (yavaş)', tip: 'Makinede ya da Smith’te, dizin düz. 3 sn’de in, dipte 3 sn bekle, kontrollü kalk. Ağır ve az tekrar. Baldırı itişten daha çok büyütür; bu yüzden en çok 3 set.', lift: { lo: 6, hi: 8, step: 5 }, tempo: [3, 3, 1], s: 3, rest: 90 },
        { n: 'Tek Bacak Baldır Bekleme', tip: 'Basamakta tek ayak, topuğun basamak hizasında ya da az altında, dizin düz. Dambıl aynı taraftaki elinde, öbür elinle tutun. 30 sn kıpırdamadan bekle. Yük itişten az; sabit bar yoksa bunu yap.', hold: CALF, s: 3, rest: 30 }] }),
  diz: hold('Diz Tendonu İtişi', 3, 30, PUSH,
    'Leg extension’da pimi kaldıramayacağın ağırlığa tak. Kalçan minderde, dizlerin 70–90° bükük. Tek bacağınla pede bas: gücü 1 sn’de kur, 3 sn tut, bırak, bacak değiştir. Pede vurma, zıplatma.', {
      tendon: 'diz', alt: [
        { n: 'Topuk Yukarıda Duvar Oturuşu', tip: 'Sırtın duvarda, dizlerin 90°, yalnızca ayak uçların yerde. Topukların bütün süre yukarıda kalsın. 40 sn kolaylaşınca kucağına dambıl al.', hold: WALL, rest: 45 }] }),
  rotasyon: hold('Dış Rotasyon Bekleme', 2, 15, { on: 30, off: 5, swap: 'each', ...ARMS },
    'Kablo ya da bant dirsek hizasında. Dirseğin 90° ve gövdende, araya havlu koy. Ön kolunu hafif dışa açıp 30 sn kıpırdamadan tut, kol değiştir. Hafif kalsın, 10 üzerinden 5: omzu press’e hazırlar.', { tendon: 'omuz' }),
  cossack: hold('Cossack Bekleme', 2, 20, { on: 20, off: 5, swap: 'each', ...LEGS },
    'Ayaklarını iki omuz genişliğinde aç. Bir bacağa otur; öbür bacağın düz, ayak ucu yukarı baksın. Topuğun kalkıyorsa altına ince plaka koy. Göğsün dik, 20 sn bekle, taraf değiştir. Kolaylaşınca göğsünde dambıl tut.'),
  dirsek: hold('Dirsek Tendonu Bekleme', 2, 45, { on: 30, off: 10, swap: 'each', sides: ['pazı', 'triseps'] },
    'Kabloda ya da dambılla. Önce pazı: dirseğin 90°, avucun yukarı, 30 sn tut. Sonra triseps: pushdown’ın ortasında, dirseğin 90°, 30 sn tut. Ağırlık 30 saniyeyi zorlanarak ama titremeden bitirecek kadar olsun.', { tendon: 'dirsek' }),
  yana: hold('Yana Açış Bekleme', 2, 45, { on: 30 },
    'Hafif dambılları omuz hizasının az altına kaldır ve 30 sn tut. Dirseğin hafif bükük, kolların gövdenin az önünde, omuzların aşağıda. Omzun batıyorsa kollarını biraz indir.', { tendon: 'omuz' }),
  havlu: hold('Kalça Önü Açma (havlu)', 3, 10, { on: 30, off: 5, swap: 'each', ...LEGS },
    'Sırt üstü yat; kalın sarılmış havluyu ya da köpük silindiri kuyruk sokumunun altına koy, belinin altına değil. Bir dizin bükülü kalsın, öbür bacağını düz uzatıp yavaşça yere indir. Kalçanın önü gerilince 30 sn bekle, bacak değiştir.', { met: 2.5 }),
  kalca: hold('90/90 Kalça Kaldırma', 3, 30, { on: 30 },
    'Sırt üstü yat, ayakların alçak bir sandalyede, kalçan ve dizlerin 90°. Belini yere bastır, topuklarınla sandalyeye bas, sonra leğenini kıvırarak kalçanı biraz kaldır. Nefes alarak 30 sn tut.', { met: 2.5 }),
  evDiz: hold('Topuk Yukarıda Duvar Oturuşu', 3, 45, WALL,
    'Sırtın duvarda, dizlerin 90°, yalnızca ayak uçların yerde. Kettlebell’i kucağında tut, topukların hiç inmesin. 40 sn zor geliyorsa 30’da bırak, her hafta birkaç saniye ekle.', { tendon: 'diz', kg: 1 }),
  evAsil: hold('Tek Bacak Baldır Bekleme', 3, 30, CALF,
    'Basamakta tek ayak, topuğun basamak hizasında ya da az altında, dizin düz. Kettlebell aynı taraftaki elinde, öbür elin duvarda. 30 sn kıpırdamadan bekle, bacak değiştir.', { tendon: 'asil', kg: 1 }),
} satisfies Record<string, Exercise>;

/** Aşil ve dizi ağır yükleyen hareketler: basketboldan önceki gün, o gün ve ertesi gün yapılmaz */
export const TENDON_LEGS = new Set(['Aşil İtişi', 'Diz Tendonu İtişi', 'Cossack Bekleme', 'Topuk Yukarıda Duvar Oturuşu', 'Tek Bacak Baldır Bekleme']);

/** Salon hareketinin videodaki anı (saniye, karelerdeki altyazıyla eşleştirildi) */
const V = { joey: 'https://youtu.be/mJ4sXPhdZwc?t=', agir: 'https://youtu.be/I7mkd97ren0?t=', legen: 'https://youtu.be/tbrcpoyLJqc?t=', ethier: 'https://youtu.be/GSwL3Lgw6zI?t=' };
export const CLIPS: Record<string, string> = {
  'Aşil İtişi': V.joey + 377, 'Cossack Bekleme': V.joey + 58, 'Topuk Yukarıda Duvar Oturuşu': V.joey + 169, 'Tek Bacak Baldır Bekleme': V.joey + 511,
  'Diz Tendonu İtişi': V.ethier + 556, 'Dirsek Tendonu Bekleme': V.ethier + 540, 'Yana Açış Bekleme': V.ethier + 513,
  'Kalça Önü Açma (havlu)': V.legen + 63, '90/90 Kalça Kaldırma': V.legen + 154,
  'Ayakta Calf Raise (yavaş)': V.agir + 2859, 'Scott Curl': V.agir + 179, 'JM Press': V.agir + 502, 'Kelso Shrug': V.agir + 797,
  'Düz Kol Kablo Pullover': V.agir + 1185, 'Pec Deck': V.agir + 1570, 'Ters Pec Deck': V.agir + 3280, 'Yana Açış': V.agir + 3006, 'Makine Omuz Press': V.agir + 3190,
};

/* ---------- haftalık doz ---------- */
export interface TendonDose { /** hareket başına en çok set */ cap: number; /** 10 üzerinden güç */ effort: number; text: string }
/** İtiş setlerinin haftaya göre dozu: önce duruş, sonra set, en son güç artar; 12 haftadan sonra koruma */
export function tendonDose(week: number, light: boolean): TendonDose {
  const d = (cap: number, effort: number, t: string) => ({ cap, effort, text: `${t} Ağrı 10 üzerinden 3’ü geçerse gücü yarıya indir.` });
  if (week <= 1) return d(3, 7, 'Bu hafta 3’er set, 10 üzerinden 7 güçle. Önce duruşu öğren.');
  if (light) return d(3, 7, 'Hafif hafta: 3’er set, 10 üzerinden 7 güçle.');
  if (week === 2) return d(4, 8, 'Bu hafta 10 üzerinden 8 güçle.');
  if (week > 12) return d(3, 9, 'Koruma dönemi: 3’er set yeter, 10 üzerinden 9 güçle.');
  return d(9, 9, 'Tam doz: 10 üzerinden 9 güçle. Gücü yavaş kur, birden yüklenme.');
}
export const TENDON_HOME = 'Salondaki ağır itişin yerini tutmaz, ama gidemediğin gün tendonu çalışır tutar. Ağrı 10 üzerinden 3’ü geçerse bırak.';
/** Bekleme hareketinin o günkü seti (kısa sürümde bir tık az) */
export const doseSets = (s: number, dose: TendonDose, short: boolean) => {
  const n = Math.min(s, dose.cap);
  return !short ? n : s > 3 ? Math.min(n, 3) : Math.max(Math.min(n, 2), n - 1);
};

/* ---------- zamanlayıcı ---------- */
export interface HoldStep { kind: 'on' | 'off'; sec: number; side?: string; /** tarafın kaçıncı itişi */ rep: number }
/** Bir setin adımları; "bırak" adımı sıradaki tarafı taşır */
export function holdSteps(h: Hold): HoldStep[] {
  const sides = h.sides?.length ? h.sides : [undefined];
  const reps = Array.from({ length: h.reps ?? 1 }, (_, i) => i + 1);
  const seq = h.swap === 'each' ? sides.flatMap((side) => reps.map((rep) => ({ side, rep }))) : reps.flatMap((rep) => sides.map((side) => ({ side, rep })));
  return seq.flatMap((q, i): HoldStep[] => [...(i && h.off ? [{ kind: 'off' as const, sec: h.off, ...q }] : []), { kind: 'on', sec: h.on, ...q }]);
}
export const holdSeconds = (h: Hold) => holdSteps(h).reduce((a, s) => a + s.sec, 0);

export interface HoldPhase { kind: 'prep' | 'on' | 'off' | 'rest'; sec: number; /** planın başından (sn) */ at: number; /** set dizini */ set: number; side?: string; rep: number }
/** Kalan setlerin baştan sona akışı: hazırlan → it/bırak … → dinlen → sonraki set. Hepsi işaretliyse yeniden başlar */
export function holdPlan(x: Pick<Exercise, 's' | 'rest' | 'hold'>, done: (boolean | undefined)[] = [], prep = 10): HoldPhase[] {
  if (!x.hold) return [];
  const all = Array.from({ length: x.s }, (_, i) => i);
  const left = all.filter((i) => !done[i]);
  const steps = holdSteps(x.hold);
  const out: HoldPhase[] = [];
  let at = 0;
  const push = (p: Omit<HoldPhase, 'at'>) => { out.push({ ...p, at }); at += p.sec; };
  (left.length ? left : all).forEach((set, i) => {
    push({ kind: i ? 'rest' : 'prep', sec: i ? Math.max(5, x.rest) : prep, set, side: steps[0].side, rep: 1 });
    steps.forEach((s) => push({ ...s, set }));
  });
  return out;
}
export interface HoldNow { phase: HoldPhase; /** adımda kalan (sn, yukarı yuvarlı) */ left: number; /** bitmiş setler */ finished: number[]; over: boolean }
/** Planın verilen saniyesinde ne yapılıyor */
export function holdAt(plan: HoldPhase[], sec: number): HoldNow {
  const end = (p: HoldPhase) => p.at + p.sec;
  const last = plan[plan.length - 1];
  const phase = plan.find((p) => sec < end(p)) ?? last;
  const finished = [...new Set(plan.map((p) => p.set))].filter((s) => end(plan.filter((p) => p.set === s).pop()!) <= sec);
  return { phase, left: Math.max(0, Math.ceil(end(phase) - sec)), finished, over: sec >= end(last) };
}

/** Ekrandaki büyük yazı: kısa itişte "İt", uzun beklemede "Tut" */
export const HOLD_WORD = (p: HoldPhase, h: Hold) => p.kind === 'on' ? ((h.reps ?? 1) > 1 ? 'İt' : 'Tut') : p.kind === 'off' ? 'Bırak' : p.kind === 'rest' ? 'Dinlen' : 'Hazırlan';
/** Hangi taraf: "Sol bacak", "Pazı"; ara ve dinlenmede sıradaki taraf */
export function holdSide(p: HoldPhase, h: Hold): string {
  if (!p.side) return '';
  const t = h.unit ? `${p.side} ${h.unit}` : p.side;
  return p.kind === 'on' ? t[0].toLocaleUpperCase('tr-TR') + t.slice(1) : `Sırada ${t}`;
}
/** "Set 2/5 · itiş 4/12" */
export function holdCount(plan: HoldPhase[], p: HoldPhase, sets: number): string {
  const on = plan.filter((x) => x.set === p.set && x.kind === 'on');
  const n = on.filter((x) => x.at <= p.at).length;
  return `Set ${p.set + 1}/${sets}${on.length > 2 && p.kind !== 'rest' ? ` · itiş ${Math.max(1, p.kind === 'on' ? n : n + 1)}/${on.length}` : ''}`;
}

/* ---------- süre ve satır metni ---------- */
/** Bir setin iş süresi (dk): bekleme gerçek süresiyle, yavaş tekrar temposuyla sayılır */
export function workMinutes(x: Pick<Exercise, 'r' | 'hold' | 'tempo'>): number {
  if (x.hold) return holdSeconds(x.hold) / 60;
  if (x.tempo) {
    const n = (x.r.match(/\d+/g) ?? ['8']).slice(0, 2).map(Number);
    return Math.max(0.75, ((n.reduce((a, b) => a + b, 0) / n.length) * x.tempo.reduce((a, b) => a + b, 0)) / 60);
  }
  return x.r.includes('/ dk') ? 1 : 0.75;
}
/** Hareketin set satırı: "5 set · bacak başına 6 × 3 sn", "2 × 6–8 · tempo 3-3-3", "10 dk" */
export const exMeta = (x: Pick<Exercise, 's' | 'r' | 'hold' | 'tempo'>) => x.s === 1 && x.r.includes('dk') ? x.r
  : x.hold ? `${x.s} set · ${x.r}` : `${x.s} × ${x.r}${x.tempo ? ` · tempo ${x.tempo.join('-')}` : ''}`;

/* ---------- açıklamalar ---------- */
export const TENDON_WHY = [
  'Tendon kastan yavaş değişir. Araştırmalarda belirgin sertleşme 8–12 haftada ölçülüyor; "30 günde" sözü bir video başlığı. Ara verince kazanım aylar içinde geri gidiyor.',
  'Belirleyici olan yükün ağırlığı. En yüksek gücün yaklaşık %90’ı işe yarıyor, %55’i yetmiyor. Yavaş ve ağır tekrar da itiş kadar etkili; o yüzden Leg Press ve RDL yavaşladı.',
  'Doz: Aşil için haftada bacak başına 180 sn. Bir çalışmada bu miktar 300 sn kadar etkiliydi, yani iki seans yetiyor.',
  'İlk videoda topuk yukarıda tutuluyor. 2024’te yapılan bir çalışmada ise Aşil yalnızca gerilmişken, topuk aşağıdayken sertleşti. İtiş bu yüzden topuk yere yakın yapılıyor.',
  'Bacak kalınlaşmasın diye itişler kısa, arası bol, tükeniş yok: bu tür çalışma kuvveti artırıyor, kası az büyütüyor.',
  'Basketbol korunuyor: Aşil ve diz çalışması basketboldan önceki gün, o gün ve ertesi gün yok. İki ağır tendon seansı arasında en az 48 saat var.',
  'Omuz ve dirsek için kanıt bacaktakinden zayıf; bu yüzden haftada dörder setle kısa tutuldu.',
  'Yürüyüş günlerindeki iki kalça hareketi duruş için. Leğen öne eğikse yardımcı olabilir; kanıt küçük çalışmalardan geliyor.',
  'Alınmayanlar: ilk videodaki sıçramalı eşleştirmeler, çünkü basketbol zaten sıçrama yükü veriyor.',
  'İsteğe bağlı: antrenmandan önce 15 g jelatin ya da kolajen ve C vitamini. Yararı kesin değil, şart da değil.',
];
export const TENDON_RULE = 'Tendon setlerinde ağrı 10 üzerinden 3’ü geçmesin ve ertesi sabah artmasın; geçerse gücü yarıya indir. İki haftada düzelmeyen ağrıda fizyoterapiste görün.';
/** Hangi videodan ne alındı */
export const TENDON_VIDEOS: { t: string; u: string; use: string }[] = [
  { t: 'Joey Bergles, 12 izometrik hareket', u: 'https://youtu.be/mJ4sXPhdZwc', use: 'Aşil itişi, Cossack, duvar oturuşu, baldır bekleme' },
  { t: 'Jeremy Ethier, tendon güçlendirme', u: 'https://youtu.be/GSwL3Lgw6zI', use: 'Diz, dirsek ve omuz beklemeleri, ağrı sınırı' },
  { t: 'Ağırsağlam, her kas için 3 hareket', u: 'https://youtu.be/I7mkd97ren0', use: 'Pec Deck, Ters Pec Deck, Scott Curl, göğüs destekli yana açış ve alternatifler' },
  { t: 'Insider Physical Therapy, öne eğik leğen', u: 'https://youtu.be/tbrcpoyLJqc', use: 'Yürüyüş günlerindeki iki kalça hareketi' },
];
export const TENDON_SOURCES: { t: string; u: string }[] = [
  { t: 'Mersmann 2017: nasıl yüklenmeli', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5717808/' },
  { t: 'Bohm 2015: 27 çalışmanın özeti', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4532714/' },
  { t: 'Tsai 2024: haftalık doz', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10960029/' },
  { t: 'Lambrianides 2024: topuk açısı', u: 'https://pubmed.ncbi.nlm.nih.gov/38671559/' },
  { t: 'Mersmann 2021: sporcularda diz ağrısı', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7987778/' },
  { t: 'Zou 2023: kısa itiş ve kas büyümesi', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10001567/' },
  { t: 'Miller 2005: tendonun toparlanması', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1474228/' },
];
