// Haftalık diyet planı: öğün planı, pazar hazırlığı (kutular), alışveriş listesi, takviyeler, lif.
// Önceki "Haftalık diyet planı" uygulamasından taşındı. Kişisel değerler (kilo, boy, ofis günleri) kodda tutulmaz;
// kullanıcı verisinde (cihazda, kilit açıksa şifreli) saklanır.
import { Data, Meal, addDays, addFoodEntry, calcGoals, keyToDate, removeEntry, todayKey, totals, uid } from './model';
import { fold } from './parse';
import { activitiesOn, activitySkipped, dayMinutes, goalsOn, programFor } from './workout';
import { isGymShort } from './gym';
import { minCalOf, planActive, planTdee } from './target';
import { suppNames, suppPlan } from './supps';
import { EASY_COOK, EASY_DISHES, EASY_FIXED, EASY_STORE, EASY_WEEK } from './menu';

/** Plan malzemesi: 100 g başına (kcal, protein, karb, yağ, lif). Çiğ/kuru ağırlık belirtilmişse tartım o hâliyle. */
export interface PlanFood { n: string; k: number; p: number; c: number; f: number; l: number; unit?: string; unitG?: number }
export type PlanItem = [string, number];

export const PLAN_FOODS: Record<string, PlanFood> = {
  yumurta: { n: 'Yumurta', k: 143, p: 12.6, c: 0.7, f: 9.5, l: 0, unit: 'adet', unitG: 55 },
  yBeyaz: { n: 'Yumurta beyazı', k: 52, p: 10.9, c: 0.7, f: 0.2, l: 0, unit: 'adet', unitG: 33 },
  yulaf: { n: 'Yulaf ezmesi', k: 375, p: 13, c: 63, f: 7, l: 10 },
  sut: { n: 'Süt (yarım yağlı)', k: 46, p: 3.3, c: 4.8, f: 1.5, l: 0, unit: 'ml', unitG: 1 },
  suzme: { n: 'Süzme yoğurt (%2)', k: 75, p: 8, c: 4, f: 2.5, l: 0 },
  yogurt: { n: 'Yoğurt (yarım yağlı)', k: 60, p: 4.5, c: 5, f: 2.5, l: 0 },
  kefir: { n: 'Kefir (sade)', k: 55, p: 3.3, c: 4.5, f: 2.5, l: 0, unit: 'ml', unitG: 1 },
  ayran: { n: 'Ayran', k: 38, p: 1.8, c: 2.5, f: 2, l: 0, unit: 'ml', unitG: 1 },
  lor: { n: 'Lor peyniri', k: 92, p: 11, c: 3.5, f: 3.5, l: 0 },
  beyazPeynir: { n: 'Beyaz peynir (light)', k: 180, p: 18, c: 2, f: 11, l: 0 },
  tavuk: { n: 'Tavuk göğsü (çiğ)', k: 120, p: 23, c: 0, f: 2.5, l: 0 },
  kiyma: { n: 'Dana kıyma %10 (çiğ)', k: 175, p: 20, c: 0, f: 10, l: 0 },
  somon: { n: 'Somon (çiğ)', k: 200, p: 20, c: 0, f: 13, l: 0 },
  levrek: { n: 'Levrek/Çipura (çiğ, temiz)', k: 110, p: 19, c: 0, f: 3.5, l: 0 },
  hamsi: { n: 'Hamsi (temiz)', k: 131, p: 20, c: 0, f: 5, l: 0 },
  ton: { n: 'Ton balığı (suda, süzülmüş)', k: 115, p: 26, c: 0, f: 1, l: 0 },
  mercimek: { n: 'Kırmızı mercimek (kuru)', k: 345, p: 24, c: 60, f: 1.5, l: 11 },
  nohut: { n: 'Nohut (haşlanmış)', k: 165, p: 9, c: 27, f: 2.6, l: 7.6 },
  fasulye: { n: 'Kuru fasulye (haşlanmış)', k: 127, p: 8.7, c: 22.8, f: 0.5, l: 6.4 },
  bulgur: { n: 'Bulgur (kuru)', k: 342, p: 12, c: 76, f: 1.3, l: 12.5 },
  pirinc: { n: 'Basmati pirinç (kuru)', k: 355, p: 7.5, c: 78, f: 0.6, l: 1 },
  makarna: { n: 'Tam buğday makarna (kuru)', k: 350, p: 13, c: 70, f: 2.5, l: 8 },
  ekmek: { n: 'Tam buğday ekmeği', k: 250, p: 10, c: 43, f: 3.5, l: 6, unit: 'dilim', unitG: 30 },
  patates: { n: 'Patates (çiğ)', k: 77, p: 2, c: 17, f: 0.1, l: 2.2 },
  tPatates: { n: 'Tatlı patates (çiğ)', k: 86, p: 1.6, c: 20, f: 0.1, l: 3 },
  zeytinyagi: { n: 'Zeytinyağı', k: 884, p: 0, c: 0, f: 100, l: 0, unit: 'yk', unitG: 10 },
  ceviz: { n: 'Ceviz içi', k: 654, p: 15, c: 14, f: 65, l: 6.7 },
  badem: { n: 'Çiğ badem', k: 579, p: 21, c: 22, f: 50, l: 12.5 },
  fistikEzme: { n: 'Fıstık ezmesi (şekersiz)', k: 590, p: 25, c: 20, f: 50, l: 6 },
  zeytin: { n: 'Siyah zeytin', k: 250, p: 1.5, c: 6, f: 25, l: 3, unit: 'adet', unitG: 4 },
  muz: { n: 'Muz', k: 89, p: 1.1, c: 23, f: 0.3, l: 2.6, unit: 'adet', unitG: 120 },
  elma: { n: 'Elma', k: 52, p: 0.3, c: 14, f: 0.2, l: 2.4, unit: 'adet', unitG: 180 },
  cilek: { n: 'Çilek / orman meyvesi', k: 35, p: 0.7, c: 8, f: 0.3, l: 2.5 },
  hurma: { n: 'Hurma', k: 280, p: 2.5, c: 75, f: 0.4, l: 8, unit: 'adet', unitG: 8 },
  bal: { n: 'Bal', k: 304, p: 0.3, c: 82, f: 0, l: 0, unit: 'tk', unitG: 7 },
  domSal: { n: 'Domates + salatalık', k: 17, p: 0.8, c: 3.8, f: 0.2, l: 1 },
  salata: { n: 'Yeşil salata (marul, roka, maydanoz)', k: 20, p: 1.5, c: 3.5, f: 0.2, l: 2 },
  sebze: { n: 'Sebze (kabak, biber, soğan, karışık)', k: 35, p: 1.8, c: 7, f: 0.3, l: 2 },
  ispanak: { n: 'Ispanak', k: 23, p: 2.9, c: 3.6, f: 0.4, l: 2.2 },
  brokoli: { n: 'Brokoli', k: 34, p: 2.8, c: 7, f: 0.4, l: 2.6 },
  salca: { n: 'Domates salçası', k: 82, p: 4.3, c: 19, f: 0.5, l: 4 },
  chia: { n: 'Chia tohumu', k: 486, p: 17, c: 42, f: 31, l: 34, unit: 'yk', unitG: 10 },
  ofisProtein: { n: 'Izgara/fırın tavuk, balık veya et (pişmiş)', k: 180, p: 27, c: 0, f: 8, l: 0 },
  ofisPilav: { n: 'Pilav/bulgur/makarna (pişmiş, 1 kepçe)', k: 150, p: 3.5, c: 30, f: 2.5, l: 2 },
  ofisSalata: { n: 'Salata + zeytinyağlı sebze', k: 60, p: 1.5, c: 6, f: 3.5, l: 2.5 },
  ofisCorba: { n: 'Mercimek/sebze çorbası (1 kase)', k: 55, p: 3, c: 8, f: 1.5, l: 2 },
  whey: { n: 'Whey protein', k: 400, p: 77, c: 10, f: 6, l: 0, unit: 'ölçek', unitG: 30 },
  // Dışarıda öğle yemeği (lokanta/restoran porsiyonları, pişmiş)
  disTavukDurum: { n: 'Tavuk dürüm (lavaş)', k: 210, p: 15, c: 22, f: 7, l: 1.5, unit: 'adet', unitG: 250 },
  disLahmacun: { n: 'Lahmacun', k: 230, p: 11, c: 32, f: 7, l: 2, unit: 'adet', unitG: 130 },
  disPiyaz: { n: 'Piyaz', k: 130, p: 6, c: 15, f: 5, l: 4 },
  disSebzeYemegi: { n: 'Etli sebze yemeği (lokanta)', k: 95, p: 5, c: 7, f: 5.5, l: 2 },
  disKuruFasulye: { n: 'Kuru fasulye (lokanta)', k: 130, p: 7, c: 17, f: 4, l: 5.5 },
  disBowl: { n: 'Tavuklu salata / bowl (sos ayrı)', k: 110, p: 11, c: 7, f: 4.5, l: 2.5 },
  disBalik: { n: 'Izgara balık (pişmiş)', k: 160, p: 24, c: 0, f: 7, l: 0 },
};

export interface PlanMeal {
  /** Başlık ("Kahvaltı", "Öğle · Kutu", "Antrenman sonrası") */
  t: string;
  name: string;
  items: PlanItem[];
  /** Günlükte hangi öğüne yazılır */
  meal: Meal;
  /** D vitamini + Omega-3 bu öğünle */
  sup?: boolean;
  prep?: 'oats' | 'egg';
  /** Kutunun saklama yeri */
  store?: string;
  note?: string;
  extra?: boolean;
  office?: boolean;
  /** Dışarıda yenen öğle yemeği */
  out?: boolean;
  box?: string;
}

type FixedMeal = Omit<PlanMeal, 'meal'>;
const OATS: FixedMeal = { t: 'Kahvaltı', name: 'Gece yulafı kavanozu', items: [['yulaf', 70], ['sut', 250], ['whey', 30], ['chia', 10], ['cilek', 100]], sup: true, prep: 'oats' };
/** Her gün sabit: kahvaltı + ara öğün (Pazartesi = 0) */
export const WEEK_FIXED: [FixedMeal, FixedMeal][] = [
  [OATS, { t: 'Ara', name: 'Süzme yoğurt + elma + ceviz', items: [['suzme', 200], ['elma', 180], ['ceviz', 15]] }],
  [{ t: 'Kahvaltı', name: 'Haşlanmış yumurta + peynir + ekmek', items: [['yumurta', 165], ['beyazPeynir', 30], ['ekmek', 60], ['domSal', 150]], sup: true, prep: 'egg' },
    { t: 'Ara', name: 'Lor + elma', items: [['lor', 150], ['elma', 180]] }],
  [OATS, { t: 'Ara', name: 'Kefir + badem', items: [['kefir', 300], ['badem', 15]] }],
  [{ t: 'Kahvaltı', name: 'Süzme yoğurt kasesi (yulaf, chia, meyve)', items: [['suzme', 300], ['yulaf', 40], ['chia', 10], ['cilek', 150], ['ceviz', 10]], sup: true },
    { t: 'Ara', name: '2 haşlanmış yumurta + elma', items: [['yumurta', 110], ['elma', 180]], prep: 'egg' }],
  [OATS, { t: 'Ara', name: 'Lor + elma', items: [['lor', 150], ['elma', 180]] }],
  [{ t: 'Kahvaltı', name: 'Menemen + peynir', items: [['yumurta', 165], ['sebze', 100], ['domSal', 100], ['zeytinyagi', 5], ['beyazPeynir', 30], ['ekmek', 60]], sup: true },
    { t: 'Ara', name: 'Kefir + elma', items: [['kefir', 300], ['elma', 180]] }],
  [{ t: 'Kahvaltı', name: 'Kontrollü serpme kahvaltı', items: [['yumurta', 165], ['beyazPeynir', 40], ['zeytin', 24], ['domSal', 200], ['ekmek', 60], ['ceviz', 10]], sup: true },
    { t: 'Ara', name: 'Süzme yoğurt + orman meyvesi + chia', items: [['suzme', 200], ['cilek', 150], ['chia', 10]] }],
];

/** Pazar günü toplu pişirilen kutular (1 kutu = 1 öğün). Tavuk ve balık ağırlıklı. */
export const BOXES: Record<string, { name: string; items: PlanItem[]; freeze: boolean; note?: string }> = {
  ...EASY_DISHES,
  tavukTP: { name: 'Limonlu fırın tavuk + tatlı patates + brokoli', items: [['tavuk', 180], ['tPatates', 250], ['brokoli', 200], ['zeytinyagi', 5]], freeze: true },
  kofte: { name: 'Tavuk köfte + bulgur pilavı + fırın sebze', items: [['tavuk', 180], ['bulgur', 60], ['sebze', 250], ['zeytinyagi', 5]], freeze: true },
  somon: { name: 'Fırın somon + tatlı patates + salata', items: [['somon', 160], ['tPatates', 250], ['salata', 150], ['domSal', 100]], freeze: true, note: 'Salata ayrı kapta, sos yerken.' },
  tonNohut: { name: 'Ton balıklı nohut salatası', items: [['ton', 150], ['nohut', 150], ['salata', 150], ['domSal', 100], ['zeytinyagi', 10], ['ekmek', 30]], freeze: false, note: 'Pişirme yok; nohut hazır, ton konserve. Yerken 5 dakikada birleştir.' },
  corba: { name: 'Mercimek çorbası + fırın tavuk + bulgur', items: [['mercimek', 50], ['tavuk', 140], ['bulgur', 40], ['salata', 100], ['zeytinyagi', 5]], freeze: true },
};
/** Evde yenen öğle/akşamlara hazırlık gününden (Pazar) başlayarak sırayla dağıtılır; balık erken günlere denk gelir. */
export const BOX_ORDER = ['somon', 'tavukTP', 'kofte', 'somon', 'corba', 'tavukTP', 'kofte', 'corba', 'tavukTP', 'tonNohut', 'kofte', 'tavukTP', 'somon', 'kofte'];

/** Ofis günü öğle yemekhanede (tahmini; seçimi tabak kuralına göre yap) */
export const OFFICE_LUNCH: FixedMeal = { t: 'Öğle · Yemekhane', name: 'Izgara protein + 1 kepçe pilav + salata', items: [['ofisProtein', 180], ['ofisPilav', 150], ['ofisSalata', 200]] };
/** Dışarıda öğle yemeği: plana uyan menüler (birini seçersin, kalori ve miktarlar ona göre hesaplanır) */
export const OUT_MENUS: { name: string; items: PlanItem[]; note?: string }[] = [
  { name: 'Izgara köfte/tavuk şiş + salata + ayran', items: [['ofisProtein', 180], ['ofisSalata', 200], ['ayran', 300]], note: 'Lavaş/ekmek yerine salata; pilav istersen yarım porsiyon.' },
  { name: 'Mercimek çorbası + ızgara + yarım pilav', items: [['ofisCorba', 250], ['ofisProtein', 150], ['ofisPilav', 100], ['ofisSalata', 150]] },
  { name: 'Tavuk dürüm + ayran + salata', items: [['disTavukDurum', 250], ['ayran', 300], ['ofisSalata', 100]], note: 'Patates kızartması ve soslu ekstra yok; mayonez yerine acı sos.' },
  { name: 'Izgara köfte + piyaz', items: [['ofisProtein', 150], ['disPiyaz', 200], ['ofisSalata', 100]] },
  { name: 'Esnaf lokantası: etli sebze + yoğurt + 1 dilim ekmek', items: [['disSebzeYemegi', 300], ['yogurt', 150], ['ekmek', 30]] },
  { name: 'Kuru fasulye + yarım pilav + cacık', items: [['disKuruFasulye', 250], ['ofisPilav', 100], ['yogurt', 150]], note: 'Pilavın yarısını bırak; turşu serbest.' },
  { name: 'Izgara balık + salata', items: [['disBalik', 200], ['ofisSalata', 250], ['ekmek', 30]] },
  { name: 'Tavuklu salata / bowl', items: [['disBowl', 400], ['ekmek', 30]], note: 'Sosu ayrı iste, yarısını kullan.' },
  { name: 'Lahmacun + bol salata + ayran', items: [['disLahmacun', 130], ['ofisSalata', 200], ['ayran', 300]], note: 'Tek lahmacun; ikinciyi istersen akşam karbonhidratını azalt.' },
];
export const OUT_RULES = [
  'Önce proteini seç: ızgara tavuk, köfte, balık ya da kuşbaşı. Kızartma, kaşarlı ve kremalı yemekleri atla.',
  'Karbonhidrat tek kaynak: pilav, ekmek ya da lavaştan yalnızca biri, yarım porsiyon.',
  'Salata/söğüş tabağın yarısı olsun; sosu ayrı iste.',
  'İçecek ayran, maden suyu ya da su. Tatlı ve şekerli içecek yok.',
  'Menüde yoksa en yakınını seç ya da Bugün sekmesine yediğini yazarak ekle; kalorisi hesaplanır.',
];
export type LunchMode = 'box' | 'office' | 'out';
export const LUNCH_LABEL: Record<LunchMode, string> = { box: 'Kutu', office: 'Yemekhane', out: 'Dışarıda' };
/** Gün düğmesindeki kısa etiket */
export const LUNCH_SHORT: Record<LunchMode, string> = { box: 'ev', office: 'ofis', out: 'dışarı' };

export const OFFICE_RULES = [
  'Proteini 1,5 porsiyon al: ızgara/fırın tavuk, balık, et. Kızartma ve sulu-yağlı yemek yerine ızgarayı seç.',
  'Pilav VEYA ekmek; ikisini aynı öğünde alma. Bulgur ve kepekli makarna önce gelsin.',
  'Tabağın yarısı salata/sebze olsun. Hazır sosu az, zeytinyağı + limon iyi.',
  'Tatlı yok; ayran ve meyve serbest (meyve alırsan ara öğündeki elmayı atla).',
];

/** Pazar hazırlığı (~2–2,5 saat). Paralel çalışınca fırın hiç boş kalmaz. */
export const PREP_STEPS: [string, string][] = [
  ['Önceki akşam', 'Nohut kuruysa ıslat (kavanoz/konserve kullanıyorsan gerek yok). Tavuğun yarısını limon, sarımsak, kekik, pul biberle marine et.'],
  ['0:00', 'Fırın 200 °C. Tatlı patatesi küp doğra, 1 yk zeytinyağı + baharatla tepsiye (35–40 dk). Bulgur pilavını ve mercimek çorbasını ocağa al.'],
  ['0:15', 'Tavuğun diğer yarısını robottan geçir: soğan, maydanoz, kimyon, 1 yumurta → köfte. Fırın sebzesini (kabak, biber, soğan, karnabahar) ikinci tepsiye.'],
  ['0:40', 'Patates ve sebze çıkar. Marine tavuk + köfteler fırına, 200 °C 20–25 dk (iç ısı 74 °C). Nohudu haşla.'],
  ['1:05', 'Somon 200 °C 12–15 dk. Bu arada brokoliyi 4 dk buharla (diri kalsın), yumurtaları 10 dk haşla.'],
  ['1:25', 'Gece yulafı kavanozlarını hazırla (yulaf + süt + whey + chia; meyveyi yiyeceğin sabah ekle).'],
  ['1:40', 'Yeşillikleri yıka, iyice kurut, kâğıt havlulu kaba koy. Domates-salatalığı günlük doğra.'],
  ['1:50', 'Her şey 1–2 saat içinde soğusun, sonra tart ve kutula. Etiketle: gün + öğün.'],
];
export const STORAGE_RULES = [
  'Pişmiş tavuk ve balık buzdolabında 3 gün. Bu yüzden Perşembe–Cumartesi kutuları dondurucuya, bir önceki akşam buzdolabına alınır.',
  'Mercimek çorbası, köfte, bulgur ve tatlı patates donmaya çok iyi dayanır. Somon donunca biraz kurur; ilk günlere konmasının nedeni bu.',
  'Gece yulafı 4–5 gün, kabuklu haşlanmış yumurta 1 hafta dayanır.',
  'Salata ve sos ayrı kapta. Isıtırken kutuya 1–2 yk su ekle, tavuk kurumaz.',
  'Cam kutu (≈1 L, 2–3 bölmeli) en pratiği: mikrodalga ve dondurucuya girer, koku tutmaz.',
];

/** Gün türüne göre eklenen öğünler: antrenman günü whey, basketbol günü öncesi ve sonrası */
export type PlanDayKind = 'kb' | 'basket' | 'rest';
export const PLAN_DAY_LABEL: Record<PlanDayKind, string> = { kb: 'Antrenman günü', basket: 'Basketbol günü', rest: 'Dinlenme günü' };
const EXTRAS: Record<PlanDayKind, FixedMeal[]> = {
  kb: [{ t: 'Antrenman sonrası', name: 'Whey + muz', items: [['whey', 30], ['muz', 120]] }],
  basket: [
    { t: 'Basket öncesi (60–90 dk)', name: 'Muz + hurma', items: [['muz', 120], ['hurma', 24]] },
    { t: 'Basket sonrası', name: 'Whey + süt', items: [['whey', 30], ['sut', 250]] },
  ],
  rest: [],
};

export const DIET_RULES = [
  'Tartıyı öğün planındaki çiğ/kuru ağırlıkla yap; pişince değişir.',
  'Yağı ölçerek kullan (1 yk = 10 g = 88 kcal). Gizli kalorinin çoğu buradan gelir.',
  'Günde 2,5–3,5 L su; basket günü +0,5–1 L. Lif arttıkça su da artmalı, yoksa şişkinlik/kabızlık yapar.',
  'Lif hedefi 30–45 g/gün. Şu an daha az yiyorsan ilk hafta chia ve baklagili yarım porsiyonla başla.',
  'Öğünleri günler arasında takas edebilirsin; aynı tip öğün (öğle↔öğle) kalorice yakın.',
  'Haftada 1 serbest öğün olabilir ama ~800–1000 kcal\'i aşmasın.',
  'Uyku 7+ saat: açlık hormonları ve antrenman performansı için en ucuz takviye.',
];

export const WEEKDAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

/* ---------- veri ---------- */
export interface PlanState {
  /** Ofis günleri (Pazartesi = 0): öğle yemekhanede */
  office: boolean[];
  /** Tarih -> öğün sırası -> günlükteki yemek kaydının kimliği */
  eaten: Record<string, Record<string, string>>;
  /** Tarih -> takviye -> alındı */
  supps: Record<string, Record<string, boolean>>;
  /** Hafta (Pazartesi tarihi) -> malzeme -> alındı */
  shop: Record<string, Record<string, boolean>>;
  /** Tarih -> o günün öğle yemeği (haftalık ofis düzenini o gün için değiştirir) */
  lunch?: Record<string, LunchMode>;
  /** Tarih -> dışarıda seçilen menü sırası */
  outPick?: Record<string, number>;
  /** Hafta (Pazartesi tarihi) -> kendi eklenen alışveriş ürünleri */
  custom?: Record<string, ShopCustom[]>;
  /** Menü: kolay (az malzeme, iki kısa pişirme) ya da çeşitli (pazar kutuları) */
  menu?: 'easy' | 'classic';
  /** Takviye -> kullanılıyor mu (yazılmamışsa varsayılan, bkz. supps.ts) */
  suppOn?: Record<string, boolean>;
}
export interface ShopCustom { id: string; name: string; qty?: string; done?: boolean }
export const DEFAULT_PLAN: PlanState = { office: [false, false, false, false, false, false, false], eaten: {}, supps: {}, shop: {}, lunch: {}, outPick: {} };
export const planOf = (data: Data): PlanState => ({ ...DEFAULT_PLAN, ...(data.plan ?? {}) });

export const isEasyMenu = (data: Data) => planOf(data).menu === 'easy';
export const MENU_LABEL = { easy: 'Kolay', classic: 'Çeşitli' } as const;
/** Menüyü değiştirir; yenen öğünlerin günlükteki kayıtları durur, yalnızca plandaki işaretleri bugünden itibaren kalkar */
export function setMenu(data: Data, menu: 'easy' | 'classic', tk = todayKey()): Data {
  const plan = planOf(data);
  if ((plan.menu ?? 'classic') === menu) return data;
  return { ...data, plan: { ...plan, menu, eaten: Object.fromEntries(Object.entries(plan.eaten).filter(([k]) => k < tk)) } };
}
const fixedOf = (data: Data) => (isEasyMenu(data) ? EASY_FIXED : WEEK_FIXED);

/* ---------- hesaplar ---------- */
export interface Macro { k: number; p: number; c: number; f: number; l: number }
const Z = (): Macro => ({ k: 0, p: 0, c: 0, f: 0, l: 0 });
export function macroOf(items: PlanItem[]): Macro {
  return items.reduce((a, [id, g]) => {
    const f = PLAN_FOODS[id];
    return { k: a.k + (f.k * g) / 100, p: a.p + (f.p * g) / 100, c: a.c + (f.c * g) / 100, f: a.f + (f.f * g) / 100, l: a.l + (f.l * g) / 100 };
  }, Z());
}
const addM = (a: Macro, b: Macro): Macro => ({ k: a.k + b.k, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f, l: a.l + b.l });

/** Tarihin haftadaki sırası (Pazartesi = 0) */
export const weekdayOf = (key: string) => (keyToDate(key).getDay() + 6) % 7;
/** Tarihin bulunduğu haftanın Pazartesisi */
export const weekStart = (key: string) => addDays(key, -weekdayOf(key));

/** Günün türü, uygulamadaki antrenman programı ve düzenli aktivitelerden çıkar */
export function planDayKind(data: Data, key: string): PlanDayKind {
  const basket = activitiesOn(data, key).some((a) => a.type === 'basketball' && !activitySkipped(data, key, a.id));
  if (basket) return 'basket';
  if (activitiesOn(data, key).some((a) => a.type !== 'basketball' && a.type !== 'walking' && !activitySkipped(data, key, a.id))) return 'kb';
  const p = programFor(key, data);
  return p.rest || p.light ? 'rest' : 'kb';
}

const PREP_ORDER = [6, 0, 1, 2, 3, 4, 5]; // hazırlık pazar günü
const storeOf = (d: number, freeze: boolean) => (d === 6 ? 'Taze (hazırlık günü)' : !freeze ? 'Pişirme yok · dolap' : d <= 2 ? 'Buzdolabı' : 'Dondurucu → önceki akşam dolaba');

/** Haftanın her günü için evde yenecek kutular (ofis günü öğle yemekhanede) */
export function boxPlan(data: Data): Record<number, PlanMeal[]> {
  const office = planOf(data).office;
  const map: Record<number, PlanMeal[]> = {};
  if (isEasyMenu(data)) {
    for (const d of PREP_ORDER) {
      map[d] = (office[d] ? [1] : [0, 1]).map((j) => {
        const id = EASY_WEEK[d][j], b = EASY_DISHES[id];
        const store = EASY_STORE[d][j];
        return { t: `${j ? 'Akşam' : 'Öğle'} · Ev`, name: b.name, items: b.items, box: id, store: store === 'Yerken hazırla' ? `${store} · ${b.min} dk` : store, meal: j ? 'aksam' : 'ogle' } as PlanMeal;
      });
    }
    return map;
  }
  let n = 0;
  for (const d of PREP_ORDER) {
    map[d] = (office[d] ? ['Akşam'] : ['Öğle', 'Akşam']).map((t) => {
      const id = BOX_ORDER[n++ % BOX_ORDER.length];
      const b = BOXES[id];
      return { t: `${t} · Kutu`, name: b.name, items: b.items, box: id, store: storeOf(d, b.freeze), note: b.note, meal: t === 'Öğle' ? 'ogle' : 'aksam' } as PlanMeal;
    });
  }
  return map;
}

/** Bir tarihin planlı öğünleri: kahvaltı, öğle, ara, (ek öğünler), akşam */
function baseDayMeals(data: Data, key: string): PlanMeal[] {
  const i = weekdayOf(key);
  const [kah, ara] = fixedOf(data)[i];
  const bx = boxPlan(data)[i];
  const office = planOf(data).office[i];
  const mode = lunchModeOf(data, key);
  let lunch: PlanMeal;
  if (mode === 'office') lunch = { ...OFFICE_LUNCH, office: true, meal: 'ogle' };
  else if (mode === 'out') {
    const o = OUT_MENUS[outPickOf(data, key)];
    lunch = { t: 'Öğle · Dışarıda', name: o.name, items: o.items, note: o.note, out: true, meal: 'ogle' };
  } else if (!office) lunch = bx[0];
  else {
    // Ofis günü evden kutu: hazırlıkta bu güne öğle kutusu yok; fazladan bir kutu gerekir
    const id = isEasyMenu(data) ? EASY_WEEK[i][0] : 'tavukTP';
    const b = BOXES[id];
    lunch = { t: 'Öğle · Kutu', name: b.name, items: b.items, box: id, store: 'Fazladan kutu', note: 'Bu gün için öğle kutusu planlanmamıştı; hazırlıkta bir kutu fazla yap.', meal: 'ogle' };
  }
  if (!office && mode !== 'box') lunch = { ...lunch, note: [lunch.note, 'Bu günün öğle kutusu dolapta kalır; ertesi gün ya da akşam yiyebilirsin.'].filter(Boolean).join(' ') };
  const dinner = bx[bx.length - 1];
  const ex = EXTRAS[planDayKind(data, key)].map((m) => ({ ...m, extra: true, meal: 'ara' as Meal }));
  return [{ ...kah, meal: 'kahvalti' }, lunch, { ...ara, meal: 'ara' }, ...ex, dinner];
}

/* ---------- hedef planına göre porsiyon ---------- */
/** Kısılabilen kalemler: önce karbonhidrat, sonra kuruyemiş, yine yetmezse meyve yarım olur; protein, sebze ve basket öncesi öğün değişmez */
const FIT_TIERS = [new Set(['tPatates', 'patates', 'bulgur', 'pirinc', 'makarna', 'ekmek', 'ofisPilav', 'yulaf']), new Set(['ceviz', 'badem', 'zeytin', 'fistikEzme']), new Set(['muz', 'elma'])];
const FIT_STEP: Record<string, number> = { ekmek: 15, zeytin: 4, tPatates: 10, patates: 10, ofisPilav: 10, muz: 60, elma: 90 };
const sumK = (meals: PlanMeal[]) => meals.reduce((a, m) => addM(a, macroOf(m.items)), Z());
/** Günün porsiyonlarını kalori ve protein hedefine yaklaştırır (kalemler en fazla yarıya iner ya da %40 artar) */
function fitMeals(meals: PlanMeal[], cal: number, prot: number): PlanMeal[] {
  let out = meals;
  // Protein belirgin eksikse ara öğüne 1 ölçek whey
  if (prot - sumK(out).p >= 15) {
    const j = out.findIndex((m) => m.t === 'Ara' && !m.items.some(([id]) => id === 'whey'));
    if (j >= 0) out = out.map((m, i) => (i === j ? { ...m, name: `${m.name} + whey`, items: [...m.items, ['whey', 30] as PlanItem] } : m));
  }
  for (const tier of FIT_TIERS) {
    const diff = sumK(out).k - cal;
    if (Math.abs(diff) <= 30 || (diff < 0 && tier !== FIT_TIERS[0])) break;
    const can = (m: PlanMeal, id: string) => !m.out && tier.has(id) && !m.t.startsWith('Basket');
    const k = out.reduce((a, m) => a + m.items.reduce((s, [id, g]) => s + (can(m, id) ? (PLAN_FOODS[id].k * g) / 100 : 0), 0), 0);
    if (!k) continue;
    const f = Math.min(1.4, Math.max(0.5, 1 - diff / k));
    out = out.map((m) => ({ ...m, items: m.items.map(([id, g]) => {
      if (!can(m, id)) return [id, g] as PlanItem;
      const st = FIT_STEP[id] ?? 5;
      return [id, Math.max(st, Math.round((g * f) / st) * st)] as PlanItem;
    }) }));
  }
  return out;
}
/** Hedef planı sürüyorsa ya da kolay menüde günün öğünleri o günün hedefine göre, değilse olduğu gibi */
function fitDay(data: Data, key: string, meals: PlanMeal[], cut = 0): PlanMeal[] {
  if (!planActive(data, key) && !isEasyMenu(data)) return meals;
  const g = goalsOn(data, key);
  return fitMeals(meals, Math.max(minCalOf(data.profile), g.cal - cut), g.p);
}

/* ---------- haftalık denge: balık sayısı ve kalori ---------- */
/** Haftada önerilen balık öğünü (Türkiye Beslenme Rehberi: haftada 2–3 kez) */
export const FISH_MIN = 2;
export const FISH_MAX = 3;
const FISH_ITEMS = new Set(['somon', 'levrek', 'hamsi', 'ton', 'disBalik']);
const FISH_RE = /bal[iı]k|somon|levrek|cupra|cipura|hamsi|uskumru|palamut|lufer|alabalik|sardalya|istavrit|mezgit|barbun|kalkan|orkinos|ton bal|karides|kalamar|midye|ahtapot|kilic|torik|kefal|sushi|susi/;
const CARB_ITEMS = new Set(['tPatates', 'patates', 'bulgur', 'pirinc', 'makarna', 'ekmek', 'ofisPilav']);
export const isFishMeal = (m: { items: PlanItem[] }) => m.items.some(([id]) => FISH_ITEMS.has(id));
const isPlanEntry = (name: string) => name.endsWith('(plan)');
/** Günlükte (Bugün sekmesinde) balık içeren kayıtlar; plandan eklenenler hariç tutulabilir */
function loggedFish(data: Data, key: string, meal?: Meal, includePlan = false): number {
  return (data.days[key]?.food ?? []).filter((e) => (includePlan || !isPlanEntry(e.name)) && (!meal || e.meal === meal) && FISH_RE.test(fold(e.name))).length;
}

export interface WeekDayPlan { key: string; meals: PlanMeal[]; fish: number; notes: string[] }
export interface WeekPlan {
  days: WeekDayPlan[];
  /** Haftada şimdiye kadarki ve planlı toplam balık öğünü */
  fish: number;
  /** Bu haftanın balık üst sınırı (planın kendi balık sayısı, en az FISH_MAX) */
  fishCap: number;
  /** Geçen günlerde plana göre fazla (+) ya da eksik (−) yenen kalori */
  surplus: number;
  /** Kalan günlerin her birinde azaltılan kalori */
  perDayCut: number;
  messages: string[];
}

function swapBox(m: PlanMeal, id: string, note: string): PlanMeal {
  const b = BOXES[id];
  return { ...m, name: b.name, items: b.items, box: id, note: [note, b.note].filter(Boolean).join(' ') };
}

/**
 * Haftanın planı, yenenlere göre düzenlenmiş hâliyle. Geçmiş günler olduğu gibi kalır; bugün ve sonrası için:
 * - Öğlen balık yendiyse (dışarıda balık menüsü ya da günlüğe yazılan balık) akşamki balık kutusu, haftanın ileriki
 *   bir gününün tavuk kutusuyla yer değiştirir (pişmiş kutular boşa gitmez).
 * - Haftalık balık FISH_MAX'ı aşacaksa kalan balık kutuları tavuğa döner (somon kutusu dondurucuda kalır).
 * - Geçen günlerde plandan fazla yendiyse fark kalan günlere bölünür: akşam (ve evden öğle) kutularındaki
 *   karbonhidrat azaltılır (en fazla %50, günde en fazla 300 kcal).
 */
export function weekPlan(data: Data, key: string, tk = todayKey()): WeekPlan {
  const ws = weekStart(key);
  const keys = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const days: WeekDayPlan[] = keys.map((k) => ({ key: k, meals: baseDayMeals(data, k), fish: 0, notes: [] }));
  const messages: string[] = [];
  // Planın kendisi haftada kaç balık öğünü içeriyorsa o normaldir; fazlası (dışarıda/ekstra balık) dengelenir
  const cap = Math.max(FISH_MAX, days.reduce((a, d) => a + d.meals.filter((m) => m.box && isFishMeal(m)).length, 0));
  let fish = 0;
  const editable = (d: WeekDayPlan, j: number) => d.key >= tk && !planEaten(data, d.key, j);
  const nonFishBoxes = isEasyMenu(data) ? ['kFirin', 'kKofte', 'kSote'] : ['tavukTP', 'kofte', 'corba'];
  const pickChicken = (d: WeekDayPlan) => nonFishBoxes.find((id) => !d.meals.some((m) => m.box === id)) ?? nonFishBoxes[0];

  days.forEach((d, i) => {
    const lunchI = 1;
    const dinnerI = d.meals.length - 1;
    if (d.key >= tk) {
      // Aynı gün iki balık olmasın
      const lunch = d.meals[lunchI];
      const lunchFish = isFishMeal(lunch) || loggedFish(data, d.key, 'ogle') > 0 || loggedFish(data, d.key, 'kahvalti') > 0;
      const dinner = d.meals[dinnerI];
      if (lunchFish && isFishMeal(dinner) && editable(d, dinnerI)) {
        // İleriki bir günün balık olmayan kutusuyla yer değiştir
        let swapped = false;
        for (let x = i + 1; x < 7 && !swapped; x++) {
          const o = days[x];
          for (const j of [o.meals.length - 1, 1]) {
            const om = o.meals[j];
            if (om.box && !isFishMeal(om) && editable(o, j)) {
              const fishBox = dinner.box!;
              d.meals[dinnerI] = swapBox(dinner, om.box, `Öğlen balık yediğin için ${WEEKDAYS[x].toLocaleLowerCase('tr-TR')} günüyle yer değiştirdi.`);
              messages.push(`${WEEKDAYS[i]} öğlen balık: akşamki balık kutusu ${WEEKDAYS[x].toLocaleLowerCase('tr-TR')} gününe kaydı, yerine ${BOXES[om.box].name.toLocaleLowerCase('tr-TR')}.`);
              o.meals[j] = swapBox(om, fishBox, `${WEEKDAYS[i]} akşamından kaydırıldı (o gün öğlen balık yendi).`);
              swapped = true;
              break;
            }
          }
        }
        if (!swapped) {
          d.meals[dinnerI] = swapBox(dinner, pickChicken(d), 'Öğlen balık yediğin için akşam tavuk; somon kutusunu dondurucuda tut.');
          messages.push(`${WEEKDAYS[i]} öğlen balık: akşam tavuk kutusu; balık kutusu dondurucuda kalsın.`);
        }
      }
    }
    // Günün balık sayısı
    const planned = d.meals.filter(isFishMeal).length;
    if (d.key < tk) d.fish = (data.days[d.key]?.food.length ? loggedFish(data, d.key, undefined, true) : planned);
    else d.fish = planned + loggedFish(data, d.key);
    // Haftalık üst sınır
    if (d.key >= tk && fish + d.fish > cap) {
      for (const j of [d.meals.length - 1, 1]) {
        const m = d.meals[j];
        if (fish + d.fish <= cap) break;
        if (m.box && isFishMeal(m) && editable(d, j)) {
          d.meals[j] = swapBox(m, pickChicken(d), `Bu hafta balık ${cap} öğünü doldurdu (planın dışında balık yendi); tavuğa döndü, balık kutusunu dondurucuda tut.`);
          messages.push(`Planın dışında balık yendiği için ${WEEKDAYS[i].toLocaleLowerCase('tr-TR')} ${j === 1 ? 'öğle' : 'akşam'} balık kutusu yerine ${BOXES[d.meals[j].box!].name.toLocaleLowerCase('tr-TR')} (balık kutusu dondurucuda kalsın).`);
          d.fish--;
        }
      }
    }
    fish += d.fish;
  });

  // Hedef planı: porsiyonlar günün kalori hedefine göre
  const unfit = days.map((d) => d.meals);
  for (const d of days) d.meals = fitDay(data, d.key, d.meals);

  // Kalori dengesi: geçen günlerde (günlük tutulmuşsa) plan farkı
  let surplus = 0;
  for (const d of days) {
    if (d.key >= tk || !data.days[d.key]?.food.length) continue;
    surplus += totals(data, d.key).cal - d.meals.reduce((a, m) => a + macroOf(m.items).k, 0);
  }
  surplus = Math.round(surplus);
  const rest = days.filter((d) => d.key > tk);
  let perDayCut = 0;
  if (surplus > 150 && rest.length) {
    perDayCut = Math.min(300, Math.round(surplus / rest.length / 10) * 10);
    for (const d of rest) {
      if (planActive(data, d.key) || isEasyMenu(data)) {
        d.meals = fitDay(data, d.key, unfit[days.indexOf(d)], Math.min(200, perDayCut));
        continue;
      }
      const js = [d.meals.length - 1, 1].filter((j) => d.meals[j].box && editable(d, j));
      const carbK = js.reduce((a, j) => a + d.meals[j].items.filter(([id]) => CARB_ITEMS.has(id)).reduce((s, [id, g]) => s + PLAN_FOODS[id].k * g / 100, 0), 0);
      if (!carbK) continue;
      const f = Math.max(0.5, 1 - perDayCut / carbK);
      for (const j of js) {
        const m = d.meals[j];
        d.meals[j] = {
          ...m,
          items: m.items.map(([id, g]) => (CARB_ITEMS.has(id) ? [id, Math.round((g * f) / 5) * 5] : [id, g]) as PlanItem),
          note: [m.note, `Haftalık denge: karbonhidrat %${Math.round((1 - f) * 100)} azaltıldı (önceki günlerde ~${surplus} kcal fazla).`].filter(Boolean).join(' '),
        };
      }
    }
  }
  if (fish < FISH_MIN && days.some((d) => d.key >= tk)) messages.push(`Bu hafta ${fish} balık öğünü var; önerilen ${FISH_MIN}–${FISH_MAX}. Bir öğlen dışarıda balık seçebilirsin.`);
  if (surplus > 150) messages.push(rest.length ? `Önceki günlerde plandan ~${surplus} kcal fazla yendi; kalan ${rest.length} günde günde ~${perDayCut} kcal azaltıldı (akşam karbonhidratı).` : `Bu hafta plandan ~${surplus} kcal fazla yendi.`);
  else if (surplus < -300) messages.push(`Önceki günlerde plandan ~${-surplus} kcal az yendi. Açık büyüdü; aç kalma, protein ve sebzeyi eksik bırakma.`);
  return { days, fish, fishCap: cap, surplus, perDayCut, messages };
}

/** Bir tarihin planlı öğünleri (haftalık dengeye göre düzenlenmiş) */
export function planDayMeals(data: Data, key: string): PlanMeal[] {
  return weekPlan(data, key).days[weekdayOf(key)].meals;
}
export const planDayTotal = (data: Data, key: string) => planDayMeals(data, key).reduce((a, m) => addM(a, macroOf(m.items)), Z());

/** Planlı öğün yendi mi (günlükteki kaydı hâlâ duruyorsa) */
export function planEaten(data: Data, key: string, j: number): boolean {
  const id = planOf(data).eaten[key]?.[j];
  return !!id && !!data.days[key]?.food.some((e) => e.id === id);
}

/** "Yedim" kutusu: öğünü günlüğe ekler ya da günlükten çıkarır */
export function togglePlanMeal(data: Data, key: string, j: number): Data {
  const plan = planOf(data);
  const day = { ...(plan.eaten[key] ?? {}) };
  let next = data;
  if (planEaten(data, key, j)) {
    next = removeEntry(next, key, 'food', day[j]);
    delete day[j];
  } else {
    const m = planDayMeals(data, key)[j];
    if (!m) return data;
    const x = macroOf(m.items);
    const grams = m.items.reduce((s, [, g]) => s + g, 0);
    next = addFoodEntry(next, key, {
      name: `${m.name} (plan)`, cal: Math.round(x.k), meal: m.meal, grams,
      p: Math.round(x.p * 10) / 10, c: Math.round(x.c * 10) / 10, f: Math.round(x.f * 10) / 10,
    });
    const food = next.days[key].food;
    day[j] = food[food.length - 1].id;
  }
  return { ...next, plan: { ...plan, eaten: { ...plan.eaten, [key]: day } } };
}

/** Günlükte plandan eklenen öğünlerin toplamı (yenen) */
export function planEatenTotal(data: Data, key: string): Macro {
  return planDayMeals(data, key).reduce((a, m, j) => (planEaten(data, key, j) ? addM(a, macroOf(m.items)) : a), Z());
}

/** O günün öğle yemeği nerede: kutu, yemekhane ya da dışarıda (gün için seçilmediyse haftalık ofis düzeni) */
export function lunchModeOf(data: Data, key: string): LunchMode {
  const plan = planOf(data);
  return plan.lunch?.[key] ?? (plan.office[weekdayOf(key)] ? 'office' : 'box');
}
export const outPickOf = (data: Data, key: string) => Math.min(OUT_MENUS.length - 1, Math.max(0, planOf(data).outPick?.[key] ?? 0));

/** Öğle öğünü değişince eski öğle kaydı günlükten çıkarılır (yenen içerik artık farklı) */
function clearLunchEaten(data: Data, key: string): Data {
  const LUNCH = 1;
  if (!planEaten(data, key, LUNCH)) return data;
  return togglePlanMeal(data, key, LUNCH);
}
export function setLunchMode(data: Data, key: string, mode: LunchMode): Data {
  const next = clearLunchEaten(data, key);
  const plan = planOf(next);
  const lunch = { ...(plan.lunch ?? {}) };
  if (mode === (plan.office[weekdayOf(key)] ? 'office' : 'box')) delete lunch[key];
  else lunch[key] = mode;
  return { ...next, plan: { ...plan, lunch } };
}
export function setOutPick(data: Data, key: string, n: number): Data {
  const next = clearLunchEaten(data, key);
  const plan = planOf(next);
  return { ...next, plan: { ...plan, outPick: { ...(plan.outPick ?? {}), [key]: n } } };
}

export const toggleOffice = (data: Data, weekday: number): Data => {
  const plan = planOf(data);
  const office = plan.office.slice();
  office[weekday] = !office[weekday];
  return { ...data, plan: { ...plan, office } };
};


/** Malzeme miktarını okunur yazar: "3 adet (165 g)", "250 ml", "1,2 kg" */
export function amountText(id: string, g: number, shop = false): string {
  const f = PLAN_FOODS[id];
  const r1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString('tr-TR');
  if (f.unit === 'ml') return shop && g >= 1000 ? `${r1(g / 1000)} L` : `${g} ml`;
  if (f.unit && f.unitG) {
    if (shop && ['adet', 'dilim', 'ölçek'].includes(f.unit)) return `${Math.ceil(g / f.unitG)} ${f.unit}`;
    if (!shop) {
      const n = g / f.unitG;
      return `${Number.isInteger(n) ? n : r1(n)} ${f.unit} (${g} g)`;
    }
  }
  return shop && g >= 1000 ? `${r1(g / 1000)} kg` : `${g} g`;
}

const SHOP_GROUPS: [string, string[]][] = [
  ['Protein', ['tavuk', 'kiyma', 'somon', 'levrek', 'hamsi', 'ton', 'yumurta', 'yBeyaz', 'whey']],
  ['Süt ürünleri', ['sut', 'suzme', 'yogurt', 'kefir', 'ayran', 'lor', 'beyazPeynir']],
  ['Karbonhidrat ve bakliyat', ['yulaf', 'bulgur', 'pirinc', 'makarna', 'ekmek', 'patates', 'tPatates', 'mercimek', 'nohut', 'fasulye']],
  ['Sebze ve meyve', ['domSal', 'salata', 'sebze', 'ispanak', 'brokoli', 'muz', 'elma', 'cilek', 'hurma']],
  ['Diğer', ['zeytinyagi', 'chia', 'ceviz', 'badem', 'fistikEzme', 'zeytin', 'bal', 'salca']],
];

/** Haftalık alışveriş listesi: ev öğünleri, kutular ve ek öğünlerin 7 günlük toplamı (çiğ ağırlık; yemekhane hariç) */
export function shoppingList(data: Data, key: string) {
  const ws = weekStart(key);
  const agg: Record<string, number> = {};
  const wp = weekPlan(data, ws);
  for (let i = 0; i < 7; i++) {
    for (const m of wp.days[i].meals) {
      if (m.office || m.out) continue; // yemekhane ve dışarıda yenen öğünler alışverişe girmez
      for (const [id, g] of m.items) if (!id.startsWith('ofis')) agg[id] = (agg[id] ?? 0) + g;
    }
  }
  const checked = planOf(data).shop[ws] ?? {};
  return SHOP_GROUPS.map(([title, ids]) => ({
    title,
    items: ids.filter((id) => agg[id]).map((id) => ({ id, name: PLAN_FOODS[id].n, amount: amountText(id, agg[id], true), checked: !!checked[id] })),
  })).filter((g) => g.items.length);
}
export const toggleShopItem = (data: Data, key: string, id: string): Data => {
  const plan = planOf(data);
  const ws = weekStart(key);
  const wk = plan.shop[ws] ?? {};
  return { ...data, plan: { ...plan, shop: { ...plan.shop, [ws]: { ...wk, [id]: !wk[id] } } } };
};
/** Alışveriş listesine kendi ürünlerin (o hafta için) */
export const customShop = (data: Data, key: string): ShopCustom[] => planOf(data).custom?.[weekStart(key)] ?? [];
function setCustom(data: Data, key: string, list: ShopCustom[]): Data {
  const plan = planOf(data);
  return { ...data, plan: { ...plan, custom: { ...(plan.custom ?? {}), [weekStart(key)]: list } } };
}
export function addShopCustom(data: Data, key: string, name: string, qty = ''): Data {
  const n = name.trim();
  if (!n) return data;
  return setCustom(data, key, [...customShop(data, key), { id: uid(), name: n, ...(qty.trim() ? { qty: qty.trim() } : {}) }]);
}
export const toggleShopCustom = (data: Data, key: string, id: string): Data =>
  setCustom(data, key, customShop(data, key).map((x) => (x.id === id ? { ...x, done: !x.done } : x)));
export const removeShopCustom = (data: Data, key: string, id: string): Data =>
  setCustom(data, key, customShop(data, key).filter((x) => x.id !== id));
/** Geçen haftanın kendi ürünlerini bu haftaya kopyalar (işaretsiz) */
export function copyShopCustomFromLastWeek(data: Data, key: string): Data {
  const prev = customShop(data, addDays(weekStart(key), -7));
  const cur = customShop(data, key);
  const have = new Set(cur.map((x) => x.name.toLocaleLowerCase('tr-TR')));
  return setCustom(data, key, [...cur, ...prev.filter((x) => !have.has(x.name.toLocaleLowerCase('tr-TR'))).map((x) => ({ id: uid(), name: x.name, ...(x.qty ? { qty: x.qty } : {}) }))]);
}

/** Paylaşmak ya da nota yapıştırmak için düz metin liste (alınanlar hariç) */
export function shoppingText(data: Data, key: string): string {
  const d = (k: string) => keyToDate(k).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
  const ws = weekStart(key);
  const out = [`Alışveriş listesi · ${d(ws)} – ${d(addDays(ws, 6))}`];
  for (const g of shoppingList(data, key)) {
    const it = g.items.filter((x) => !x.checked);
    if (it.length) out.push('', g.title, ...it.map((x) => `- ${x.name}: ${x.amount}`));
  }
  const own = customShop(data, key).filter((x) => !x.done);
  if (own.length) out.push('', 'Kendi ürünlerim', ...own.map((x) => `- ${x.name}${x.qty ? ': ' + x.qty : ''}`));
  return out.join('\n');
}

/** Kolay menünün pişirme günleri: porsiyon sayısı ve çiğ miktarlar (ofis günleri ve hedef porsiyonlarına göre) */
export function easyPrep(data: Data, tk = todayKey()) {
  const sun = addDays(weekStart(tk), 6);
  const keys = PREP_ORDER.map((d) => (d === 6 ? sun : addDays(sun, d + 1)));
  const days = keys.map((k) => fitDay(data, k, baseDayMeals(data, k)));
  const sessions = EASY_COOK.map((c) => ({
    ...c, dishes: c.dishes.map((id) => {
      const list = days.flat().filter((m) => m.box === id);
      const sum: Record<string, number> = {};
      for (const m of list) for (const [x, g] of m.items) sum[x] = (sum[x] ?? 0) + g;
      return { id, name: EASY_DISHES[id].name, portions: list.length, steps: EASY_DISHES[id].steps,
        amounts: Object.entries(sum).filter(([x]) => x !== 'salata' && x !== 'domSal').map(([x, g]) => ({ name: PLAN_FOODS[x].n, amount: amountText(x, g, true) })) };
    }).filter((d) => d.portions),
  }));
  const cooked = new Set(EASY_COOK.flatMap((c) => c.dishes));
  const quick = Object.entries(EASY_DISHES).filter(([id]) => !cooked.has(id) && days.flat().some((m) => m.box === id)).map(([id, b]) => ({
    id, name: b.name, min: b.min, steps: b.steps,
    days: keys.filter((_, i) => days[i].some((m) => m.box === id)).map((k) => WEEKDAYS[weekdayOf(k)]),
  }));
  return { sessions, quick };
}

export const clearShop = (data: Data, key: string): Data => {
  const plan = planOf(data);
  return { ...data, plan: { ...plan, shop: { ...plan.shop, [weekStart(key)]: {} } } };
};

/** Pazar hazırlığı özeti: pişirilecek miktarlar, kutular, gece yulafı ve yumurta sayısı */
export function prepSummary(data: Data, tk = todayKey()) {
  const plan = boxPlan(data);
  const cook: Record<string, number> = {};
  const boxes: { day: string; t: string; name: string; store: string; freezer: boolean }[] = [];
  const sun = addDays(weekStart(tk), 6); // bu haftanın hazırlık günü
  for (const d of PREP_ORDER) {
    const key = d === 6 ? sun : addDays(sun, d + 1);
    const fitted = fitDay(data, key, baseDayMeals(data, key));
    for (const m0 of plan[d] ?? []) {
      const m = { ...m0, items: fitted.find((x) => x.t === m0.t && x.box === m0.box)?.items ?? m0.items };
      boxes.push({ day: WEEKDAYS[d], t: m.t.split(' ')[0].toLocaleLowerCase('tr-TR'), name: m.name, store: m.store ?? '', freezer: (m.store ?? '').startsWith('Dondurucu') });
      for (const [id, g] of m.items) cook[id] = (cook[id] ?? 0) + g;
    }
  }
  let oats = 0;
  let eggs = 0;
  for (const pair of fixedOf(data)) for (const m of pair) {
    if (m.prep === 'oats') oats++;
    if (m.prep === 'egg') eggs += (m.items.find(([id]) => id === 'yumurta')?.[1] ?? 0) / (PLAN_FOODS.yumurta.unitG ?? 55);
  }
  const LINES: [string, string][] = [
    ['tavuk', 'Tavuk göğsü (yarısı marine, yarısı köfte)'], ['somon', 'Somon'], ['tPatates', 'Tatlı patates'], ['bulgur', 'Bulgur'],
    ['mercimek', 'Kırmızı mercimek (çorba)'], ['nohut', 'Nohut (haşlanmış)'], ['brokoli', 'Brokoli'], ['sebze', 'Fırın sebzesi'], ['salata', 'Yeşillik (yıka-kurut)'],
  ];
  const cookList = LINES.filter(([id]) => cook[id]).map(([id, name]) => ({
    name, amount: cook[id] >= 1000 ? `${(Math.round(cook[id] / 100) / 10).toLocaleString('tr-TR')} kg` : `${cook[id]} g`,
  }));
  return { boxes, cookList, oats, eggs: Math.ceil(eggs), freezer: boxes.filter((b) => b.freezer).length };
}

/** Haftalık özet: günlük kcal, protein, lif; ortalama, tahmini harcama, açık ve beklenen kayıp */
export function planWeekSummary(data: Data, key: string) {
  const wp = weekPlan(data, key);
  const days = wp.days.map((d, i) => {
    const lunch = lunchModeOf(data, d.key);
    const t = d.meals.reduce((a, m) => addM(a, macroOf(m.items)), Z());
    return { key: d.key, name: WEEKDAYS[i], kind: planDayKind(data, d.key), office: lunch === 'office', lunch, fish: d.fish, ...t };
  });
  const avg = days.reduce((s, d) => s + d.k, 0) / 7;
  const tdee = days.some((d) => planActive(data, d.key)) ? planTdee(data).tdee : calcGoals(data.profile).tdee;
  const deficit = tdee - avg;
  return { days, avg, tdee, deficit, weeklyLoss: (deficit * 7) / 7700, fish: wp.fish, fishCap: wp.fishCap, surplus: wp.surplus, perDayCut: wp.perDayCut, messages: wp.messages };
}

/* ---------- günün özeti ve yarının seçimi ---------- */
/** Antrenman satırı: "Salon A · Göğüs ve sırt, ~60 dk" */
export function trainingLine(data: Data, key: string): { icon: string; text: string; min: number; kind: PlanDayKind } {
  const kind = planDayKind(data, key);
  const p = programFor(key, data);
  const act = activitiesOn(data, key).filter((a) => a.type !== 'walking' && !activitySkipped(data, key, a.id));
  if (act.length) return { icon: kind === 'basket' ? '🏀' : '🏃', text: act.map((a) => a.name).join(' + '), min: act.reduce((a, x) => a + x.minutes, 0), kind };
  if (p.rest) return { icon: '🛌', text: 'Dinlenme günü', min: 0, kind };
  return { icon: p.light ? '🚶' : '🏋️', text: p.name + (p.kp?.[0] === 'g' && !p.light && isGymShort(data, key) ? ' (kısa)' : ''), min: dayMinutes(p), kind };
}
/** Bildirim ve kart metni: o günün antrenmanı ve öğünleri */
export function dayBrief(data: Data, key: string): { title: string; body: string } {
  const t = trainingLine(data, key);
  const meals = planDayMeals(data, key);
  const g = goalsOn(data, key);
  const sup = suppPlan(data, key);
  return {
    title: `${t.icon} ${t.text}${t.min ? `, ~${t.min} dk` : ''}`,
    body: `${meals.filter((m) => !m.extra && m.t !== 'Ara').map((m) => `${m.t.split(' · ')[0]}: ${m.office ? 'yemekhane' : m.name.toLocaleLowerCase('tr-TR')}`).join('. ')}. Hedef ${Math.round(g.cal)} kcal, ${Math.round(g.p)} g protein.${sup.length ? ` Takviye: ${sup.map((x) => `${x.title.toLocaleLowerCase('tr-TR')} ${suppNames(x)}`).join('; ')}.` : ''}`,
  };
}
/** Dondurucudan alınacak ya da akşamdan hazırlanacaklar (yarın için) */
export function tonightTodo(data: Data, key: string): string[] {
  const meals = planDayMeals(data, key);
  const out: string[] = [];
  for (const m of meals) if (m.store?.startsWith('Dondurucu')) out.push(`${m.name} kutusunu dondurucudan dolaba al`);
  if (isEasyMenu(data)) {
    if (meals.some((m) => m.box === 'kBalik')) out.push('Balık donuksa dolaba al');
    if (meals.some((m) => m.box === 'kSote' && m.store?.startsWith('Taze'))) out.push('Çarşambanın tavuğu donuksa dolaba al');
  }
  return [...new Set(out)];
}
