// Takviyeler: hangileri kullanılıyor, günün hangi saatinde alınır, işaretleme.
// Sınırlar: EFSA üst alım düzeyleri (Ağustos 2025); kreatin: ISSN 2017/2021. Doz tavsiyesi değildir, ürünün etiketi esastır.
import type { Data } from './model';
import { planDayMeals, planOf } from './plan';

export type SuppSlot = 'sabah' | 'ogun' | 'sonra' | 'aksam';
export interface Supplement { id: string; name: string; when: string; why: string; slot: SuppSlot; /** Kullanıcı açmadan listede çıkmaz */ opt?: boolean; /** Ayrı işaretlenmez, öğün planının içinde */ inPlan?: boolean }
export const SUPPLEMENTS: Supplement[] = [
  { id: 'kreatin', name: 'Kreatin', slot: 'sonra', when: 'Her gün 3–5 g: antrenman günü whey ile, diğer günler kahvaltıda',
    why: 'Kilo verirken kuvveti ve tekrar sayısını korumaya yardım eder. Saat değil süreklilik önemli; yükleme dönemi gerekmez. Yeni başladıysan ilk haftalarda tartı 1–2 kg artabilir: bu kas içi su, yağ değil. Böbrek hastalığın varsa doktoruna danışmadan kullanma.' },
  { id: 'omega3', name: 'Omega-3', slot: 'sabah', when: 'Kahvaltıda, yemekle', why: 'Yağ içeren öğünle emilimi artar, ağızda balık tadı azalır. Kan sulandırıcı kullanıyorsan doktoruna sor.' },
  { id: 'd3', name: 'D vitamini', slot: 'sabah', when: 'Kahvaltıda, yağlı öğünle', why: 'Yağda çözünür. Dozu kan değerine (25-OH D) göre doktorun belirlesin; tüm kaynaklardan günde 100 µg (4000 IU) üst sınır.' },
  { id: 'mg', name: 'Magnezyum', slot: 'aksam', when: 'Akşam, yemekle ya da yatmadan önce', why: 'Takviyeden günde 250 mg üst sınır (elementel magnezyum); fazlası ishal yapar. Sitrat ve bisglisinat iyi emilir. Antibiyotik ya da tiroit ilacıyla arasına birkaç saat koy.' },
  { id: 'folik', name: 'Folik asit', slot: 'sabah', opt: true, when: 'İsteğe bağlı, kahvaltıda', why: 'Kan testinde eksiklik yoksa antrenmana ya da kilo vermeye katkısı beklenmez; nohut ve yeşillik zaten folat verir. Takviyeden günde 1000 µg üst sınırı aşma: yüksek doz B12 eksikliğini gizleyebilir.' },
  { id: 'bromelain', name: 'Bromelain', slot: 'ogun', opt: true, when: 'İsteğe bağlı, etiketine göre öğün arasında', why: 'Şişlik ve sakatlık sonrası için küçük çalışmalar var; kas kazanımına etkisi gösterilmiş değil, her gün gerekmez. Kan sulandırıcı ya da antibiyotik kullanıyorsan, ananas alerjin varsa ya da ameliyatın yakınsa alma.' },
  { id: 'whey', name: 'Whey', slot: 'sonra', inPlan: true, when: 'Kahvaltıda ve antrenman sonrası (plana dahil)', why: 'Günlük proteini tamamlamak için. Kalorisi öğünde hesaplı, ayrıca yazma.' },
];
const SLOT_TITLE: Record<SuppSlot, string> = { sabah: 'Kahvaltıda', ogun: 'Öğün arasında', sonra: 'Antrenman sonrası', aksam: 'Akşam' };
/** Saatten itibaren hatırlatılır */
const SLOT_FROM: Record<SuppSlot, number> = { sabah: 5, ogun: 10, sonra: 15, aksam: 20 };
const SLOTS: SuppSlot[] = ['sabah', 'ogun', 'sonra', 'aksam'];

export const suppOn = (data: Data, id: string): boolean => {
  const s = SUPPLEMENTS.find((x) => x.id === id);
  return !!s && !s.inPlan && (planOf(data).suppOn?.[id] ?? !s.opt);
};
export const mySupps = (data: Data) => SUPPLEMENTS.filter((s) => suppOn(data, s.id));
export const setSuppOn = (data: Data, id: string, on: boolean): Data => {
  const plan = planOf(data);
  return { ...data, plan: { ...plan, suppOn: { ...(plan.suppOn ?? {}), [id]: on } } };
};

export interface SuppGroup { slot: SuppSlot; title: string; items: Supplement[]; done: boolean }
/** O günün takviyeleri saatlerine göre; antrenman sonrası öğünü olmayan günlerde kreatin kahvaltıya geçer */
export function suppPlan(data: Data, key: string): SuppGroup[] {
  const post = planDayMeals(data, key).some((m) => m.extra && /sonrası/.test(m.t));
  const all = mySupps(data).map((s) => ({ s, slot: s.slot === 'sonra' && !post ? 'sabah' as const : s.slot }));
  return SLOTS.map((slot) => {
    const items = all.filter((x) => x.slot === slot).map((x) => x.s);
    return { slot, title: SLOT_TITLE[slot], items, done: items.every((s) => suppTaken(data, key, s.id)) };
  }).filter((g) => g.items.length);
}
export const suppNames = (g: SuppGroup) => g.items.map((s) => s.name).join(', ');
/** Şu an alınması gereken, henüz işaretlenmemiş grup */
export const suppNow = (data: Data, key: string, hour: number): SuppGroup | undefined =>
  suppPlan(data, key).filter((g) => !g.done && SLOT_FROM[g.slot] <= hour)[0];

export const suppTaken = (data: Data, key: string, id: string) => !!planOf(data).supps[key]?.[id];
export const takeSupps = (data: Data, key: string, ids: string[], on = true): Data => {
  const plan = planOf(data);
  return { ...data, plan: { ...plan, supps: { ...plan.supps, [key]: { ...(plan.supps[key] ?? {}), ...Object.fromEntries(ids.map((id) => [id, on])) } } } };
};
export const toggleSupp = (data: Data, key: string, id: string): Data => takeSupps(data, key, [id], !suppTaken(data, key, id));
