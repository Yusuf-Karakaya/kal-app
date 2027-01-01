// Üşenmeden giriş: bir öğünü yazı yazmadan, tek dokunuşla ekleme seçenekleri
import { Data, FoodEntry, MEALS, MEAL_ORDER, Meal, addDays, addFoodEntry, dateKey, guessMeal, removeEntry, scaleEntry } from './model';
import { macroOf, planDayMeals, planEaten, togglePlanMeal } from './plan';

export interface QuickMeal { id: string; label: string; detail: string; cal: number }
export const QUICK_SIZES = [{ value: 0.7, label: 'Az' }, { value: 1, label: 'Normal' }, { value: 1.35, label: 'Çok' }];

/** Yaklaşık öğün boyları (kcal): ne yediğini ayrıntılı yazmak istemeyene */
const ROUGH: Record<Meal, [number, number, number]> = { kahvalti: [300, 450, 650], ogle: [350, 600, 900], aksam: [350, 600, 900], ara: [100, 200, 350] };
const ROUGH_NAMES = ['Hafif', 'Orta', 'Ağır'];

const mealOf = (data: Data, key: string, meal: Meal) => (data.days[key]?.food ?? []).filter((e) => e.meal === meal);
/** FatSecret'ten gelenler çoğaltılmaz; onlar oradan eşitlenir */
const ownOf = (data: Data, key: string, meal: Meal) => mealOf(data, key, meal).filter((e) => e.fs == null);
const names = (list: FoodEntry[]) => list.map((e) => e.name.replace(/ \(plan\)$/, '')).join(', ');
const sign = (list: FoodEntry[]) => list.map((e) => e.name).sort().join('|');
const kcal = (list: FoodEntry[]) => list.reduce((s, e) => s + e.cal, 0);

/** Son 30 günde bu öğünde en az iki kez aynen yenen kalemler (dünkü hariç) */
function usual(data: Data, key: string, meal: Meal): FoodEntry[][] {
  const seen = new Map<string, { n: number; list: FoodEntry[] }>();
  for (let i = 1; i <= 30; i++) {
    const list = ownOf(data, addDays(key, -i), meal);
    if (!list.length) continue;
    const s = sign(list), cur = seen.get(s);
    if (cur) cur.n++; else seen.set(s, { n: 1, list });
  }
  const last = sign(ownOf(data, addDays(key, -1), meal));
  return [...seen].filter(([s, v]) => v.n >= 2 && s !== last).sort((a, b) => b[1].n - a[1].n).slice(0, 2).map(([, v]) => v.list);
}

/** Bu öğün için tek dokunuşluk seçenekler: plandaki, dünkü, her zamanki, yaklaşık boy */
export function quickMeals(data: Data, key: string, meal: Meal): QuickMeal[] {
  const out: QuickMeal[] = [];
  planDayMeals(data, key).forEach((m, j) => {
    if (m.meal === meal && !planEaten(data, key, j)) out.push({ id: `plan-${j}`, label: 'Plandakini yedim', detail: m.name, cal: Math.round(macroOf(m.items).k) });
  });
  const prev = ownOf(data, addDays(key, -1), meal);
  if (prev.length) out.push({ id: 'dun', label: 'Dünkünün aynısı', detail: names(prev), cal: kcal(prev) });
  usual(data, key, meal).forEach((l, i) => out.push({ id: `sik-${i}`, label: 'Her zamanki', detail: names(l), cal: kcal(l) }));
  return out;
}
export const roughMeals = (meal: Meal): QuickMeal[] => ROUGH[meal].map((cal, i) => ({ id: `boy-${i}`, label: ROUGH_NAMES[i], detail: '', cal }));

const r1 = (n: number) => Math.round(n * 10) / 10;
/** Seçeneği günlüğe işler; ids geri almak içindir */
export function applyQuickMeal(data: Data, key: string, meal: Meal, id: string, scale = 1): { data: Data; ids: string[]; cal: number } {
  const before = new Set((data.days[key]?.food ?? []).map((e) => e.id));
  const [kind, n] = id.split('-');
  let next = data;
  if (kind === 'plan') next = planEaten(data, key, Number(n)) ? data : togglePlanMeal(data, key, Number(n));
  else if (kind === 'boy') {
    const cal = ROUGH[meal][Number(n)];
    // Ortalama ev yemeği dağılımı: %18 protein, %47 karbonhidrat, %35 yağ
    if (cal) next = addFoodEntry(data, key, { name: `${ROUGH_NAMES[Number(n)]} ${MEALS[meal].toLocaleLowerCase('tr-TR')} (yaklaşık)`, cal, meal, p: r1((cal * 0.18) / 4), c: r1((cal * 0.47) / 4), f: r1((cal * 0.35) / 9) });
  } else {
    const list = kind === 'dun' ? ownOf(data, addDays(key, -1), meal) : usual(data, key, meal)[Number(n)] ?? [];
    for (const e of list) next = addFoodEntry(next, key, { name: e.name, cal: e.cal, meal, p: e.p, c: e.c, f: e.f, grams: e.grams, foodId: e.foodId });
  }
  const ids = (next.days[key]?.food ?? []).filter((e) => !before.has(e.id)).map((e) => e.id);
  // Yaklaşık boy zaten az/orta/ağır seçtirir, ayrıca ölçeklenmez
  if (scale !== 1 && kind !== 'boy') for (const x of ids) next = scaleEntry(next, key, x, scale);
  return { data: next, ids, cal: kcal((next.days[key]?.food ?? []).filter((e) => ids.includes(e.id))) };
}
export const undoQuickMeal = (data: Data, key: string, ids: string[]) => ids.reduce((d, id) => removeEntry(d, key, 'food', id), data);

/** Bugün vakti geçtiği hâlde boş duran ana öğünler */
export function missingMeals(data: Data, key: string, now = new Date()): Meal[] {
  const h = now.getHours() + now.getMinutes() / 60;
  const due: Partial<Record<Meal, number>> = { kahvalti: 10, ogle: 13, aksam: 19 };
  return MEAL_ORDER.filter((m) => due[m] != null && (key < dateKey(now) || h >= due[m]!) && !mealOf(data, key, m).length);
}

/** Kartın açılışta göstereceği öğün: şu anki; o girildiyse en son atlanan */
export function suggestMeal(data: Data, key: string, now = new Date()): Meal {
  const cur = key === dateKey(now) ? guessMeal(now) : 'kahvalti';
  const missing = missingMeals(data, key, now);
  return missing.includes(cur) || !missing.length ? cur : missing[missing.length - 1];
}
