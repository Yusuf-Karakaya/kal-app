// Tarihli hedef planı ("2 ayda X kg"): gereken açığı kişinin kendi verisinden hesaplar, güvenli üst sınırda tutar,
// antrenman günü artışını hesaba katar ve tartılara göre hedefi günceller.
// Sınırlar: haftada vücut ağırlığının en fazla %1'i, günde en fazla 1000 kcal açık, dinlenme gününde en az
// bazal metabolizmanın %90'ı (erkek 1500 / kadın 1200 kcal'in altına da inmez).
import { Data, Goals, Profile, WeightPlan, addDays, bmrTdee, daysBetween, fmt, fmt1, keyToDate, todayKey, waterGoalFor } from './model';
import { estimateTdee } from './insights';
import { ACTIVITY_TYPES, goalsOn, trainingBoost } from './workout';

const KCAL_PER_KG = 7700;
const MAX_DEFICIT = 1000;
/** İlk iki haftada tartıdaki düşüşün bir bölümü su ve glikojendir; hedef bu süre tartıya göre değiştirilmez */
export const PLAN_SETTLE_DAYS = 14;

export const PLAN_LENGTHS: { days: number; label: string }[] = [
  { days: 28, label: '4 hafta' }, { days: 42, label: '6 hafta' }, { days: 61, label: '2 ay' },
  { days: 91, label: '3 ay' }, { days: 122, label: '4 ay' }, { days: 183, label: '6 ay' },
];

/** O gün hedef planının içinde mi */
export const planActive = (data: Pick<Data, 'target'>, key: string) => !!data.target && key >= data.target.start && key <= data.target.end;

export const minCalOf = (p: Profile) => (p.sex === 'm' ? 1500 : 1200);
const floorOf = (p: Profile) => Math.max(minCalOf(p), Math.round((bmrTdee(p).bmr * 0.9) / 10) * 10);

/** Son 7 günün tartı ortalaması ve ortalama tarihi (tek tartının su oynaması yanıltmasın) */
function recentWeight(data: Data, today: string): { kg: number; ago: number; n: number } | null {
  const keys = Object.keys(data.weights).filter((k) => k <= today && daysBetween(k, today) < 7);
  if (!keys.length) return null;
  const sum = (f: (k: string) => number) => keys.reduce((s, k) => s + f(k), 0) / keys.length;
  return { kg: sum((k) => data.weights[k]), ago: sum((k) => daysBetween(k, today)), n: keys.length };
}

/** Günlük harcama: yeterli kayıt varsa gerçek verilerden (formülün ±%15'i içinde), yoksa formülden */
export function planTdee(data: Data, today = todayKey()): { tdee: number; measured: boolean } {
  const f = bmrTdee(data.profile).tdee;
  const est = estimateTdee(data, today);
  return est ? { tdee: Math.round(Math.min(f * 1.15, Math.max(f * 0.85, est.tdee))), measured: true } : { tdee: f, measured: false };
}

/** Haftalık düzene göre günlük ortalama antrenman artışı; dinlenme günü hedefi bu kadar düşük tutulur ki haftalık açık bozulmasın */
function avgBoost(data: Data, today: string): number {
  const d = { ...data, extraActivities: {}, activityLog: {} };
  let sum = 0;
  for (let i = 1; i <= 7; i++) sum += trainingBoost(d, addDays(today > todayKey() ? today : todayKey(), i)).kcal;
  return sum / 7;
}

function goalsFor(data: Data, avgCal: number, today: string): Goals {
  const p = data.profile;
  const cal = Math.round(Math.max(floorOf(p), avgCal - avgBoost(data, today)) / 10) * 10;
  // Protein: 2 g/kg (açıkta kası korumak için 1,6–2,2 aralığının üst yarısı; BKİ 30'un üstünde o boydaki BKİ 30
  // ağırlığına göre), antrenman günü +0,25 g/kg ayrıca eklenir
  const ref = Math.min(p.weight, 30 * (p.height / 100) ** 2);
  const prot = Math.min(Math.round(ref * 2), Math.round((cal * 0.4) / 4));
  const f = Math.round((cal * 0.28) / 9);
  return { cal, water: waterGoalFor(p), p: prot, f, c: Math.max(50, Math.round((cal - prot * 4 - f * 9) / 4)) };
}

interface Calc {
  /** İstenen tempo için gereken ve uygulanan günlük ortalama açık */
  required: number;
  deficit: number;
  tdee: number;
  measured: boolean;
  /** Haftalık ortalama günlük kalori */
  avgCal: number;
  goals: Goals;
}
function calc(data: Data, kg: number, days: number, today: string): Calc {
  const { tdee, measured } = planTdee(data, today);
  const p = data.profile;
  const required = Math.round((kg * KCAL_PER_KG) / Math.max(1, days));
  const max = Math.min(MAX_DEFICIT, p.weight * 0.01 * (KCAL_PER_KG / 7), tdee - floorOf(p) - avgBoost(data, today));
  const deficit = Math.max(0, Math.round(Math.min(required, max)));
  return { required, deficit, tdee, measured, avgCal: tdee - deficit, goals: goalsFor(data, tdee - deficit, today) };
}

export interface PlanPreview extends Calc {
  kg: number;
  from: number;
  to: number;
  end: string;
  /** Haftalık kayıp (kg) ve vücut ağırlığına oranı (%) */
  weekly: number;
  pct: number;
  /** Plan süresinde beklenen kayıp; tam hedefin tarihi */
  expected: number;
  fullDate: string;
  /** rahat: ≤%0,7 · hızlı: ≤%1 · sınırlı: istenen tempo güvenli sınırı aşıyor */
  level: 'ok' | 'fast' | 'capped';
}

/** "kg kiloyu days günde" isteğinin hesabı; uygun değilse açıklama metni döner */
export function previewPlan(data: Data, kg: number, days: number, today = todayKey()): PlanPreview | string {
  const p = data.profile;
  if (!(kg >= 0.5 && kg <= 60)) return 'Vermek istediğin kiloyu yaz (0,5–60 kg).';
  if (!(days >= 14 && days <= 366)) return 'Süre 2 hafta ile 1 yıl arasında olmalı.';
  if (p.age < 18) return '18 yaşından küçükler için kalori açığı planı kurulmaz; bunu bir doktor ya da diyetisyenle planla.';
  const from = Math.round((recentWeight(data, today)?.kg ?? p.weight) * 10) / 10;
  const to = Math.round((from - kg) * 10) / 10;
  const bmi = to / (p.height / 100) ** 2;
  if (bmi < 18.5) return `Hedef kilo (${to.toLocaleString('tr-TR')} kg) boyuna göre sağlıklı aralığın altında kalıyor (BKİ ${bmi.toFixed(1).replace('.', ',')}). Daha az kilo seç.`;
  const c = calc(data, kg, days, today);
  if (c.deficit < 50) return 'Günlük harcaman zaten alt sınıra yakın; yiyerek açık oluşturmak güvenli değil. Hareketi artırıp kiloyu korumayı hedefle.';
  const weekly = (c.deficit * 7) / KCAL_PER_KG;
  const pct = (weekly / from) * 100;
  return {
    ...c, kg, from, to, end: addDays(today, days), weekly, pct,
    expected: Math.min(kg, (c.deficit * days) / KCAL_PER_KG),
    fullDate: addDays(today, Math.ceil((kg * KCAL_PER_KG) / c.deficit)),
    level: c.required > c.deficit * 1.03 ? 'capped' : pct > 0.7 ? 'fast' : 'ok',
  };
}

const withGoals = (data: Data, c: Calc): Data => ({
  ...data, goals: { ...c.goals }, profile: { ...data.profile, goal: -Math.round(c.deficit / 10) * 10 },
});

/** Planı başlatır: kalori, makro ve su hedefleri, hedef kilo. Sınıra takılan planda hedef kilo süreye uygun olana iner. */
export function startPlan(data: Data, kg: number, days: number, today = todayKey()): Data {
  const v = previewPlan(data, kg, days, today);
  if (typeof v === 'string') return data;
  const to = v.level === 'capped' ? Math.round((v.from - v.expected) * 10) / 10 : v.to;
  const target: WeightPlan = { start: today, end: v.end, from: v.from, to, wish: v.to };
  const next = withGoals(data, v);
  return { ...next, target, profile: { ...next.profile, targetWeight: v.to } };
}

/** Planı bitirir; keep: kilo koruma kalorisine geçer, yoksa hedefler olduğu gibi kalır */
export function endPlan(data: Data, keep: boolean, today = todayKey()): Data {
  const { target: _t, ...rest } = data;
  if (!keep) return rest;
  const avg = planTdee(data, today).tdee;
  return { ...rest, goals: goalsFor(data, avg, today), profile: { ...data.profile, goal: 0 } };
}

/** Plan çizgisine göre o gün beklenen kilo */
export function plannedWeight(t: WeightPlan, key: string): number {
  const r = Math.min(1, Math.max(0, daysBetween(t.start, key) / Math.max(1, daysBetween(t.start, t.end))));
  return t.from - (t.from - t.to) * r;
}

export interface PlanStatus extends Calc {
  day: number;
  total: number;
  daysLeft: number;
  /** Son 7 günün ortalamasından bugünkü tahmini kilo (tartı yoksa null) */
  now: number | null;
  expected: number;
  /** now − expected (+: geride, −: önde) */
  diff: number | null;
  state: 'settling' | 'noweigh' | 'on' | 'ahead' | 'behind' | 'finished';
  /** Hedef kaloriyi güncelleme önerisi (50 kcal ve üzeri fark) */
  suggest: Goals | null;
  /** Önümüzdeki 7 günün kalori hedefleri: en düşük (dinlenme) ve en yüksek (en yoğun gün) */
  low: number;
  high: number;
}

export function planStatus(data: Data, today = todayKey()): PlanStatus | null {
  const t = data.target;
  if (!t) return null;
  const total = daysBetween(t.start, t.end);
  const day = Math.max(0, daysBetween(t.start, today));
  const daysLeft = Math.max(0, daysBetween(today, t.end));
  const expected = plannedWeight(t, today);
  const rw = recentWeight(data, today);
  // Ortalama birkaç gün öncesine ait: plan hızıyla bugüne taşınır
  const now = rw ? rw.kg + (expected - plannedWeight(t, addDays(today, -Math.round(rw.ago)))) : null;
  const diff = now == null ? null : now - expected;
  const settled = day >= PLAN_SETTLE_DAYS;
  const finished = daysLeft === 0 || (settled && now != null && rw!.n >= 3 && now <= t.to + 0.1);
  const state: PlanStatus['state'] = finished ? 'finished' : now == null ? 'noweigh' : !settled ? 'settling'
    : diff! > 0.7 ? 'behind' : diff! < -0.7 ? 'ahead' : 'on';
  // İlk iki hafta ve tartı yokken plan çizgisindeki kilo esas alınır; öneri yalnızca profil/aktivite değişince çıkar
  const cur = settled && now != null && rw!.n >= 3 ? now : expected;
  const c = calc(data, Math.max(0, cur - t.to), Math.max(7, daysLeft), today);
  const week = Array.from({ length: 7 }, (_, i) => goalsOn(data, addDays(today, i + 1)).cal);
  return {
    ...c, day, total, daysLeft, now, expected, diff, state,
    suggest: !finished && daysLeft >= 7 && Math.abs(c.goals.cal - data.goals.cal) >= 50 ? c.goals : null,
    low: Math.min(...week), high: Math.max(...week),
  };
}

/** Önerilen hedefi uygular */
export function updatePlanGoals(data: Data, today = todayKey()): Data {
  const s = planStatus(data, today);
  return s && s.state !== 'finished' ? withGoals(data, s) : data;
}

/* ---------- yürüyüş ---------- */
const WALK_MIN = 40;
export const hasWalks = (data: Data) => (data.activities ?? []).some((a) => a.type === 'walking');
/** Bacağı yoran aktivitesi (basketbol, koşu…) olmayan 4 güne 40 dk tempolu yürüyüş ekler */
export function addWalks(data: Data): Data {
  if (hasWalks(data)) return data;
  const acts = data.activities ?? [];
  const busy = new Set(acts.filter((a) => ACTIVITY_TYPES[a.type].legLoad).map((a) => a.day));
  const days = [2, 4, 6, 0, 3, 5, 1].filter((d) => !busy.has(d)).slice(0, 4).sort();
  return { ...data, activities: [...acts, ...days.map((day) => ({ id: `yuruyus-${day}`, name: 'Tempolu yürüyüş', type: 'walking' as const, day, minutes: WALK_MIN }))] };
}
/** Bir yürüyüşün oturmaya göre fazladan yaktığı kalori */
export const walkKcal = (weight: number, minutes = WALK_MIN) => Math.round((((ACTIVITY_TYPES.walking.met - 1.3) * 3.5 * weight) / 200) * minutes / 10) * 10;

export const PLAN_RULES = [
  'Kuvvet antrenmanını bırakma; kalori açığında kası koruyan budur. Temiz yaptığın hareketlerde her hafta 1 tekrar ya da biraz ağırlık ekle, fazladan set ekleme.',
  'Protein hedefini her gün tuttur ve 3–4 öğüne böl. Uyku 7–8 saat olsun.',
  'Basketbol ve ağır antrenman günlerinde hedef daha yüksek; o kaloriyi atlama, öncesindeki muz ve hurmayı ye.',
  'Haftada bir belini ölç (Vücut sekmesi). Kilo yavaşlasa da bel inceliyorsa yağ gidiyor, kas kalıyor demektir.',
  'Her sabah aynı koşulda tartıl. Tek güne değil haftalık ortalamaya bak; ilk haftalardaki hızlı düşüşün bir kısmı sudur.',
  'Yağı ve içecekleri de yaz. Kayıtsız 300 kcal, açığın üçte birini siler.',
  'Baş dönmesi, sürekli halsizlik, uyku bozulması ya da performans düşüşü olursa hedefi 200–300 kcal yükselt.',
  'Kronik hastalık, düzenli ilaç, hamilelik/emzirme ya da yeme bozukluğu geçmişi varsa başlamadan doktoruna danış.',
];

/** Durum -> [ton, açıklama] */
export const PLAN_STATE_TEXT: Record<PlanStatus['state'], ['' | 'good' | 'warn', string]> = {
  noweigh: ['', 'Plan çizgisini izlemek için bugün tartıl ve aşağıya yaz; haftada en az 3 tartı iyi olur.'],
  settling: ['', 'İlk iki hafta tartı su yüzünden oynar; hedefi değiştirmeden devam et.'],
  on: ['good', 'Plan çizgisindesin.'],
  ahead: ['good', 'Planın önündesin. Kas kaybetmemek için kaloriyi daha fazla düşürme.'],
  behind: ['warn', 'Planın gerisindesin. Önce kayıtların eksiksiz mi bak; yağ, içecek ve atıştırmalıklar en çok unutulanlar.'],
  finished: ['good', 'Plan tamamlandı.'],
};

/** Önizlemenin tek cümlelik yorumu */
export function planPreviewText(v: PlanPreview): string {
  const date = (k: string, year?: boolean) => keyToDate(k).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}) });
  if (v.level === 'capped') return `Bu süre için günde ~${fmt(v.required)} kcal açık gerekir; kas ve sağlık için üst sınırın ~${fmt(v.deficit)} kcal. Plan bu sınırla kurulur: ${date(v.end)} tarihinde ~${fmt1(v.from - v.expected)} kg, tam hedefe ~${date(v.fullDate, true)}.`;
  return v.level === 'fast' ? 'Hızlı ama güvenli aralıkta (haftada vücut ağırlığının en fazla %1\'i). Proteini ve kuvvet antrenmanını aksatmazsan kaslar korunur.'
    : 'Rahat bir tempo; kası korumak ve sürdürmek kolay.';
}
