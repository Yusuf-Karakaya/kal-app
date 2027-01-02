// Ortak veri modeli ve saf (yan etkisiz) işlemler. Web ve mobil sürüm aynı JSON yapısını kullanır.
import { FOOD_BY_ID } from './foods';
import { CustomFood, CustomFoods, ParsedItem } from './parse';

export type Meal = 'kahvalti' | 'ogle' | 'aksam' | 'ara';
export const MEALS: Record<Meal, string> = { kahvalti: 'Kahvaltı', ogle: 'Öğle', aksam: 'Akşam', ara: 'Ara öğün' };
export const MEAL_ORDER: Meal[] = ['kahvalti', 'ogle', 'aksam', 'ara'];

export interface FoodEntry {
  id: string;
  name: string;
  cal: number;
  meal: Meal;
  t: number;
  p?: number;
  c?: number;
  f?: number;
  grams?: number;
  foodId?: string;
  /** FatSecret'ten geldiyse oradaki kalori; cal bundan farklıysa kayıt burada değiştirilmiştir */
  fs?: number;
}

/** FatSecret bağlantısı (bkz. fatsecret.ts). Yalnızca bu cihazda durur, yedeğe girmez */
export interface FsLink {
  url: string;
  code: string;
  token?: string;
  /** Onay beklenirken */
  authUrl?: string;
  state?: string;
  /** İzin bağlantısının alındığı an (kısa ömürlüdür) */
  askedAt?: number;
  /** Gün -> son okunma zamanı */
  synced?: Record<string, number>;
  last?: number;
  /** Burada silinen kayıtlar geri gelmesin */
  skip?: string[];
  /** FatSecret onayı geçersiz olmuş: yeniden bağlanana kadar ekranda söylenir */
  lost?: boolean;
}

export interface WaterEntry {
  id: string;
  /** Sıvı dengesine sayılan miktar (ml) */
  ml: number;
  t: number;
  /** İçecek türü (foods.ts kimliği); boşsa sade su */
  drink?: string;
  /** İçilen gerçek hacim (ml) */
  vol?: number;
}

export interface Day { food: FoodEntry[]; water: WaterEntry[] }

export interface Profile {
  sex: 'f' | 'm';
  age: number;
  height: number;
  weight: number;
  activity: number;
  /** Günlük kalori farkı: -500 / -250 / 0 / +300 */
  goal: number;
  targetWeight?: number;
}

/** Tarihli hedef planı (bkz. target.ts) */
export interface WeightPlan {
  start: string;
  end: string;
  from: number;
  /** Plan süresinde güvenli tempoyla ulaşılacak kilo */
  to: number;
  /** Kullanıcının asıl istediği kilo (tempo sınırlandıysa to'dan düşük olabilir) */
  wish: number;
}

export interface Goals {
  cal: number;
  water: number;
  p: number;
  c: number;
  f: number;
}

export interface Reminders {
  waterOn: boolean;
  waterEvery: number;
  start: string;
  end: string;
  mealOn: boolean;
  breakfast: string;
  lunch: string;
  dinner: string;
  summaryOn: boolean;
  summary: string;
  /** Sabah günün programı, akşam yarının seçimi (varsayılan açık) */
  planOn?: boolean;
  weighOn?: boolean;
  weigh?: string;
}

/** Vücut çevre ölçüleri (cm) */
export interface Measure {
  waist?: number; // bel (göbek hizası)
  neck?: number;
  hip?: number; // kalça (kadınlarda yağ hesabı için)
  chest?: number;
  arm?: number; // pazı
  thigh?: number;
}

/** Haftalık tekrar eden dış aktivite (ör. Salı basketbol antrenmanı) */
export interface Activity {
  id: string;
  name: string;
  type: 'basketball' | 'gym' | 'football' | 'running' | 'swimming' | 'cycling' | 'walking' | 'other';
  /** Haftanın günü (Pazartesi = 0); güne özel eklenen aktivitede kullanılmaz */
  day: number;
  minutes: number;
}

export interface Data {
  version: 2;
  profile: Profile;
  goals: Goals;
  reminders: Reminders;
  days: Record<string, Day>;
  /** Kullanıcının kendi yemekleri: ad -> 1 porsiyon kcal ya da fotoğraftan öğrenilen tam değerler */
  customFoods: CustomFoods;
  /** Tarih -> kilo (kg) */
  weights: Record<string, number>;
  /** Su için hızlı içecek düğmeleri (foods.ts kimlikleri) */
  favDrinks?: string[];
  /** Antrenman: tarih -> hareket ("blok-hareket") -> setler */
  workouts?: Record<string, Record<string, boolean[]>>;
  /** Kettlebell ağırlığı (kg) */
  kbWeight?: number;
  /** Tarih -> vücut ölçüleri */
  measures?: Record<string, Measure>;
  /** Antrenman programı odağı */
  programFocus?: 'balanced' | 'upper' | 'gym';
  /** Salon programı (bkz. gym.ts): 1. haftanın Pazartesisi, geçiş tarihi, önceki program, salon günleri (Pazartesi = 0) */
  gymStart?: string;
  gymFrom?: string;
  gymPrev?: 'balanced' | 'upper';
  gymDays?: number[];
  /** Tarih -> elle seçilen seans (h: evde, off: salon yok) */
  gymDay?: Record<string, 'A' | 'B' | 'C' | 'hA' | 'hB' | 'hC' | 'off'>;
  /** Program tanıtım kartı kapatıldı */
  gymHide?: boolean;
  /** Program kendiliğinden başlamasın, yalnızca sorulsun: yeni kurulum ya da zaten bir kez başlatılmış (bkz. start.ts) */
  gymAsk?: boolean;
  /** Program kendiliğinden başladı: tarih ve geri almak için önceki hâl; kullanıcı görünce kalkar */
  gymAuto?: { at: string; menu: 'easy' | 'classic'; focus?: 'balanced' | 'upper'; gyms?: Activity[] };
  /** Tarih -> o gün kısa (true) ya da tam (false) sürüm; yoksa ofis gününde kısa */
  gymShort?: Record<string, boolean>;
  /** Asıl hareket -> seçilen alternatif */
  gymSwap?: Record<string, string>;
  /** Tarih -> set anahtarı -> yapılan hareket, kilo ve tekrar */
  lifts?: Record<string, Record<string, { n: string; kg: number; r: number }>>;
  /** Düzenli dış aktiviteler */
  activities?: Activity[];
  /** Tarih -> aktivite kimliği -> yapıldı mı (tik) */
  activityLog?: Record<string, Record<string, boolean>>;
  /** Antrenman günlerinde kalori ve protein hedefini artır (varsayılan açık) */
  trainingBoost?: boolean;
  /** Tarihli hedef planı: başlangıç/bitiş tarihi ve kilosu */
  target?: WeightPlan;
  /** Yalnızca o güne eklenen aktiviteler (tarih -> liste), ör. "bugün salona gittim" */
  extraActivities?: Record<string, Activity[]>;
  /** Tarih -> salon aktivitesi -> yapılan program (A, B ya da serbest) */
  gymLog?: Record<string, Record<string, 'A' | 'B' | 'free'>>;
  /** Ana ekran widget'ından işlenmiş su kayıtları (çift yazılmasın diye) */
  widgetSeen?: string[];
  /** Fotoğraf tanıma için kullanıcının kendi Claude API anahtarı; yalnızca bu cihazda durur, yedeğe girmez */
  aiKey?: string;
  fs?: FsLink;
  /** Haftalık diyet planı: ofis günleri, plandan yenen öğünler, takviyeler, alışveriş işaretleri (bkz. plan.ts) */
  plan?: {
    office: boolean[];
    eaten: Record<string, Record<string, string>>;
    supps: Record<string, Record<string, boolean>>;
    shop: Record<string, Record<string, boolean>>;
    menu?: 'easy' | 'classic';
    suppOn?: Record<string, boolean>;
    lunch?: Record<string, 'box' | 'office' | 'out'>;
    outPick?: Record<string, number>;
    custom?: Record<string, { id: string; name: string; qty?: string; done?: boolean }[]>;
  };
}

export const DEFAULT_DATA: Data = {
  version: 2,
  profile: { sex: 'f', age: 30, height: 165, weight: 65, activity: 1.375, goal: 0 },
  goals: { cal: 2000, water: 2300, p: 110, c: 230, f: 65 },
  reminders: {
    waterOn: true, waterEvery: 60, start: '09:00', end: '22:00',
    mealOn: true, breakfast: '09:30', lunch: '13:30', dinner: '20:00',
    summaryOn: true, summary: '21:30', planOn: true,
    weighOn: false, weigh: '08:00',
  },
  days: {},
  customFoods: {},
  weights: {},
  favDrinks: ['cay', 'filtre-kahve', 'ayran'],
  workouts: {},
  kbWeight: 12,
  activities: [{ id: 'basketbol', name: 'Basketbol antrenmanı', type: 'basketball', day: 1, minutes: 90 }],
  activityLog: {},
};

/** Eski (v1) veya eksik verileri güncel yapıya taşır */
export function migrate(raw: unknown): Data {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<Data>;
  const base = structuredClone(DEFAULT_DATA);
  const profile = { ...base.profile, ...d.profile };
  const goals = { ...base.goals, ...d.goals } as Goals;
  // v1'de makro hedefi yoktu: kalori hedefinden üret
  if (!d.goals || d.goals.p == null) Object.assign(goals, macroGoals(goals.cal, profile.weight, profile.goal));
  return {
    ...base,
    ...d,
    version: 2,
    profile,
    goals,
    reminders: { ...base.reminders, ...d.reminders },
    days: d.days ?? {},
    customFoods: d.customFoods ?? {},
    weights: d.weights ?? {},
    favDrinks: d.favDrinks ?? base.favDrinks,
    workouts: d.workouts ?? {},
    kbWeight: d.kbWeight ?? base.kbWeight,
    measures: d.measures ?? {},
    activities: d.activities ?? base.activities,
    activityLog: d.activityLog ?? {},
    ...(Object.keys(d).length ? {} : { gymAsk: true }),
  };
}

/* ---------- tarih yardımcıları ---------- */
const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => dateKey(new Date());
export const keyToDate = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (k: string, n: number) => {
  const d = keyToDate(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};
export const daysBetween = (a: string, b: string) => Math.round((keyToDate(b).getTime() - keyToDate(a).getTime()) / 86400000);
export const hhmm = (t: number) => {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const minutesOf = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};
export const fmt = (n: number) => Math.round(n).toLocaleString('tr-TR');
export const fmt1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString('tr-TR');
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function guessMeal(date = new Date()): Meal {
  const h = date.getHours();
  if (h >= 5 && h < 11) return 'kahvalti';
  if (h >= 11 && h < 16) return 'ogle';
  if (h >= 18 && h < 23) return 'aksam';
  return 'ara';
}

/* ---------- hesaplar ---------- */
export interface Totals { cal: number; p: number; c: number; f: number; water: number }

export function totals(data: Data, key: string): Totals {
  const d = data.days[key];
  const t: Totals = { cal: 0, p: 0, c: 0, f: 0, water: 0 };
  if (!d) return t;
  for (const e of d.food) {
    t.cal += e.cal;
    t.p += e.p ?? 0;
    t.c += e.c ?? 0;
    t.f += e.f ?? 0;
  }
  for (const w of d.water) t.water += w.ml;
  return t;
}

export function mealTotals(day: Day | undefined, meal: Meal): number {
  return day ? day.food.filter((f) => f.meal === meal).reduce((s, f) => s + f.cal, 0) : 0;
}

/** Mifflin-St Jeor BMR × aktivite katsayısı */
export function bmrTdee(p: Profile) {
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  return { bmr: Math.round(bmr), tdee: Math.round(bmr * p.activity) };
}

/**
 * Makro hedefleri. Protein kilo başına (kilo verirken 1,8 g/kg, diğer durumlarda 1,6 g/kg; ISSN önerileri),
 * yağ kalorinin %28'i, kalan karbonhidrat.
 */
export function macroGoals(cal: number, weight: number, goal: number) {
  const perKg = goal < 0 ? 1.8 : 1.6;
  let p = Math.round(weight * perKg);
  p = Math.min(p, Math.round((cal * 0.35) / 4));
  const f = Math.round((cal * 0.28) / 9);
  const c = Math.max(50, Math.round((cal - p * 4 - f * 9) / 4));
  return { p, c, f };
}

/** Su hedefi: kilo başına 35 ml, aktiviteye göre artı (50 ml'ye yuvarlanır) */
export function waterGoalFor(p: Profile) {
  const extra = p.activity >= 1.725 ? 500 : p.activity >= 1.55 ? 250 : 0;
  return Math.round((p.weight * 35 + extra) / 50) * 50;
}

export function calcGoals(p: Profile): Goals & { bmr: number; tdee: number } {
  const { bmr, tdee } = bmrTdee(p);
  const minCal = p.sex === 'm' ? 1500 : 1200;
  const cal = Math.max(minCal, Math.round((tdee + p.goal) / 10) * 10);
  return { bmr, tdee, cal, water: waterGoalFor(p), ...macroGoals(cal, p.weight, p.goal) };
}

/* ---------- değişiklikler: hepsi yeni nesne döndürür ---------- */
function withDay(data: Data, key: string, fn: (d: Day) => Day): Data {
  const day = data.days[key] ?? { food: [], water: [] };
  return { ...data, days: { ...data.days, [key]: fn(day) } };
}

function entryTime(key: string) {
  return key === todayKey() ? Date.now() : keyToDate(key).setHours(12);
}

export function addWater(data: Data, key: string, ml: number, drink?: string, vol?: number): Data {
  return withDay(data, key, (d) => ({
    ...d,
    water: [...d.water, { id: uid(), ml: Math.round(ml), t: entryTime(key), ...(drink ? { drink, vol } : {}) }],
  }));
}

/** İçecek ekler: sıvı dengesine oranı kadar sayılır, kalorisi varsa yemeklere de eklenir */
export function addDrink(data: Data, key: string, drinkId: string, vol: number, meal: Meal = guessMeal()): Data {
  const food = FOOD_BY_ID[drinkId];
  if (!food) return addWater(data, key, vol);
  let next = data;
  if (food.hydration) next = addWater(next, key, vol * food.hydration, drinkId === 'su' ? undefined : drinkId, vol);
  const kcal = Math.round((food.kcal * vol) / 100);
  if (kcal > 0) {
    next = addFoodEntry(next, key, {
      name: `${food.name} (${vol} ml)`, cal: kcal, meal, foodId: drinkId, grams: vol,
      p: round1((food.p * vol) / 100), c: round1((food.c * vol) / 100), f: round1((food.f * vol) / 100),
    });
  }
  return next;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function addFoodEntry(data: Data, key: string, e: Omit<FoodEntry, 'id' | 't'>): Data {
  return withDay(data, key, (d) => ({ ...d, food: [...d.food, { id: uid(), t: entryTime(key), ...e }] }));
}

/** Basit (yalnızca kalori) yemek ekleme; bilinmeyen adları kişisel listeye kaydeder */
export function addFood(data: Data, key: string, name: string, cal: number, meal: Meal): Data {
  const next = addFoodEntry(data, key, { name, cal, meal });
  return { ...next, customFoods: { ...next.customFoods, [name]: cal } };
}

/** Tanınmayan bir yemeği kişisel listeye öğretir (1 porsiyonun kalorisi) */
export function learnFood(data: Data, name: string, kcalPerPortion: number): Data {
  const n = name.trim().toLocaleLowerCase('tr-TR');
  if (!n || !(kcalPerPortion > 0)) return data;
  return { ...data, customFoods: { ...data.customFoods, [n]: Math.round(kcalPerPortion) } };
}

/** Kişisel listeyi ada göre sıralı verir */
export const customFoodList = (data: Data): [string, number | CustomFood][] =>
  Object.entries(data.customFoods).sort(([a], [b]) => a.localeCompare(b, 'tr'));

/** Kayıtlı yemeğin değerlerini düzeltir; gram yoksa yalnızca 1 porsiyonun kalorisi tutulur. Geçersizse null */
export function editCustomFood(data: Data, name: string, v: { kcal: number; p: number; c: number; f: number; grams: number }): Data | null {
  const old = data.customFoods[name];
  if (old === undefined || !(v.kcal >= 0) || v.kcal > 9000) return null;
  if (!v.grams) return typeof old === 'number' && !v.p && !v.c && !v.f && v.kcal > 0 ? { ...data, customFoods: { ...data.customFoods, [name]: Math.round(v.kcal) } } : null;
  if (!(v.grams > 0 && v.grams <= 5000) || ![v.p, v.c, v.f].every((x) => x >= 0) || v.p + v.c + v.f > v.grams * 1.06) return null;
  const extra = typeof old === 'object' ? { ...(old.unit ? { unit: old.unit } : {}), ...(old.barcode ? { barcode: old.barcode } : {}) } : {};
  return { ...data, customFoods: { ...data.customFoods, [name]: { kcal: Math.round(v.kcal), p: round1(v.p), c: round1(v.c), f: round1(v.f), grams: v.grams, ...extra } } };
}

export function removeCustomFood(data: Data, name: string): Data {
  const { [name]: _drop, ...customFoods } = data.customFoods;
  return { ...data, customFoods };
}

/** Ayrıştırıcıdan gelen kalemleri ekler (yemekler + içeceklerin sıvı katkısı) */
export function addParsedItems(data: Data, key: string, items: ParsedItem[], meal: Meal): Data {
  let next = data;
  for (const it of items) {
    if (!it.food) continue;
    if (it.kcal > 0 || !it.hydrationMl) {
      next = addFoodEntry(next, key, {
        name: it.label, cal: it.kcal, meal, p: it.p, c: it.c, f: it.f, grams: it.grams, foodId: it.food.id,
      });
    }
    if (it.hydrationMl > 0) {
      next = addWater(next, key, it.hydrationMl, it.food.id === 'su' ? undefined : it.food.id, it.grams);
    }
  }
  return next;
}

/** Bir yemek kaydının porsiyonunu çarpanla değiştirir ("1 porsiyon Mantı" → "1,5 porsiyon Mantı") */
export function scaleEntry(data: Data, key: string, id: string, factor: number): Data {
  if (!(factor > 0)) return data;
  return withDay(data, key, (d) => ({
    ...d,
    food: d.food.map((e) => {
      if (e.id !== id) return e;
      const words: Record<string, number> = { yarım: 0.5, çeyrek: 0.25 };
      const m = /^(\d+(?:[.,]\d+)?|yarım|çeyrek)\s+/.exec(e.name);
      let name: string;
      if (m) {
        const q = (words[m[1]] ?? Number(m[1].replace(',', '.'))) * factor;
        const qText = q === 0.5 ? 'yarım' : q === 0.25 ? 'çeyrek' : (Math.round(q * 100) / 100).toLocaleString('tr-TR');
        name = qText + ' ' + e.name.slice(m[0].length);
      } else {
        name = `${(Math.round(factor * 100) / 100).toLocaleString('tr-TR')}× ${e.name}`;
      }
      const sc = (v?: number) => (v == null ? v : Math.round(v * factor * 10) / 10);
      return { ...e, name, cal: Math.round(e.cal * factor), p: sc(e.p), c: sc(e.c), f: sc(e.f), grams: e.grams == null ? undefined : Math.round(e.grams * factor) };
    }),
  }));
}

/** Kaydı başka öğüne taşır */
export function moveEntry(data: Data, key: string, id: string, meal: Meal): Data {
  return withDay(data, key, (d) => ({ ...d, food: d.food.map((e) => (e.id === id ? { ...e, meal } : e)) }));
}

export function removeEntry(data: Data, key: string, type: 'food' | 'water', id: string): Data {
  if (data.fs && id.startsWith('fs-')) data = { ...data, fs: { ...data.fs, skip: [...(data.fs.skip ?? []), id] } };
  return withDay(data, key, (d) =>
    type === 'food' ? { ...d, food: d.food.filter((e) => e.id !== id) } : { ...d, water: d.water.filter((e) => e.id !== id) },
  );
}

/** Bir günün bir öğününü başka güne kopyalar ("dünkü kahvaltıyı tekrarla") */
export function copyMeal(data: Data, fromKey: string, toKey: string, meal: Meal): Data {
  const src = data.days[fromKey]?.food.filter((f) => f.meal === meal) ?? [];
  let next = data;
  for (const { id: _id, t: _t, ...rest } of src) next = addFoodEntry(next, toKey, rest);
  return next;
}

export function setWeight(data: Data, key: string, kg: number | null): Data {
  const weights = { ...data.weights };
  if (kg == null) delete weights[key];
  else weights[key] = Math.round(kg * 10) / 10;
  // Profil kilosu en güncel ölçümü izler
  const latestKey = Object.keys(weights).sort().pop();
  const profile = latestKey ? { ...data.profile, weight: weights[latestKey] } : data.profile;
  return { ...data, weights, profile };
}
