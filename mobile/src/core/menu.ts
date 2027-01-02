// Kolay menü: az malzeme, haftada iki kısa pişirme (Pazar ~50 dk, Çarşamba ~30 dk). Akşam pişen yemek ertesi gün öğle olur.
// Porsiyonlar hedef planına göre plan.ts içinde ayarlanır; burada yalnızca temel miktarlar ve tarifler durur.
import type { PlanItem, PlanMeal } from './plan';

type FixedMeal = Omit<PlanMeal, 'meal'>;
const OATS: FixedMeal = { t: 'Kahvaltı', name: 'Yulaf + süt + whey + muz', items: [['yulaf', 60], ['sut', 250], ['whey', 30], ['muz', 120]], sup: true, note: '3 dakika: akşamdan kavanoza koy ya da sabah 2 dk ısıt. Muzu yerken ekle.' };
const EGGS: FixedMeal = { t: 'Kahvaltı', name: '3 yumurta + peynir + ekmek', items: [['yumurta', 165], ['beyazPeynir', 40], ['ekmek', 60], ['domSal', 150]], sup: true, note: '8 dakika: haşlanmış ya da yağsız tavada.' };
const SNACK: FixedMeal = { t: 'Ara', name: 'Süzme yoğurt + elma + ceviz', items: [['suzme', 250], ['elma', 180], ['ceviz', 15]] };
/** Kahvaltı ve ara öğün (Pazartesi = 0) */
export const EASY_FIXED: [FixedMeal, FixedMeal][] = [[OATS, SNACK], [EGGS, SNACK], [OATS, SNACK], [EGGS, SNACK], [OATS, SNACK], [OATS, SNACK], [EGGS, SNACK]];

export interface EasyDish { name: string; items: PlanItem[]; freeze: boolean; note?: string; /** hazırlama süresi (dk) */ min: number; steps: string[] }
export const EASY_DISHES: Record<string, EasyDish> = {
  kFirin: {
    name: 'Fırın tavuk + pilav + salata', items: [['tavuk', 220], ['pirinc', 70], ['salata', 150], ['domSal', 100], ['zeytinyagi', 5]], freeze: true, min: 40,
    steps: ['Tavuğu iri doğra; yağ, limon, tuz, kekik ve pul biberle karıştır.', '200 °C fırında 22–25 dk pişir (en kalın yerinde iç ısı 74 °C).', 'Bu sırada pirinci 1’e 1,5 suyla kapağı kapalı 12 dk pişir, 10 dk demle.', 'Salatayı yerken doğra; limon ve sirke yeter.'],
  },
  kKofte: {
    name: 'Fırın köfte + makarna + yoğurt', items: [['kiyma', 170], ['makarna', 70], ['domSal', 150], ['yogurt', 100]], freeze: true, min: 30,
    steps: ['Kıymayı rendelenmiş soğan, maydanoz, kimyon, tuz ve karabiberle yoğur; her porsiyon 5–6 köfte.', 'Yağlı kâğıtlı tepside 200 °C’de 15–18 dk. Tavukla aynı anda ikinci tepside pişer.', 'Makarnayı haşla, kutulara böl. Yoğurdu yerken ekle.'],
  },
  kSote: {
    name: 'Körili tavuk sote + bulgur', items: [['tavuk', 220], ['sebze', 250], ['yogurt', 50], ['bulgur', 70], ['zeytinyagi', 5]], freeze: true, min: 30,
    steps: ['Kuşbaşı tavuğu yağda yüksek ateşte 5–6 dk çevir.', 'Doğranmış biber, soğan ve kabağı ekle, 6–7 dk. Köri, tuz, karabiber koy.', 'Ocağı kısıp yoğurdu ekle, 2 dk karıştır.', 'Yan ocakta bulguru 1’e 2 suyla 12 dk pişir.'],
  },
  kTon: {
    name: 'Ton balıklı nohut salatası', items: [['ton', 150], ['nohut', 150], ['salata', 150], ['domSal', 100], ['zeytinyagi', 5], ['ekmek', 60]], freeze: false, min: 7,
    steps: ['Tonu ve nohudu süz, nohudu yıka.', 'Yeşillik, domates ve salatalıkla karıştır; zeytinyağı, limon ve tuz ekle. Pişirme yok.'],
  },
  kBalik: {
    name: 'Fırında levrek/çipura + patates + salata', items: [['levrek', 250], ['patates', 300], ['salata', 150], ['zeytinyagi', 10]], freeze: false, min: 35,
    steps: ['Patatesi ince dilimle, yağın yarısıyla tepsiye yay; 200 °C’de 15 dk.', 'Balığı üstüne koy, limon ve tuz; 15–18 dk daha.', 'Salatayı kalan yağ ve limonla karıştır.'],
  },
  kMenemen: {
    name: 'Lorlu menemen + ekmek', items: [['yumurta', 165], ['lor', 200], ['sebze', 100], ['domSal', 150], ['zeytinyagi', 5], ['ekmek', 60]], freeze: false, min: 12,
    steps: ['Biberi az yağda 3 dk çevir, doğranmış domatesi ekle, suyunu çeksin.', '3 yumurtayı kır, kısık ateşte karıştır; lor peynirini son dakikada ekle. Ekmekle ye.'],
  },
};
/** Haftanın öğle ve akşamları (Pazartesi = 0) */
export const EASY_WEEK: [string, string][] = [
  ['kFirin', 'kKofte'], ['kFirin', 'kKofte'], ['kTon', 'kSote'], ['kSote', 'kBalik'], ['kSote', 'kKofte'], ['kKofte', 'kMenemen'], ['kTon', 'kFirin'],
];
const FRESH_SUN = 'Taze · Pazar pişir', FRESH_WED = 'Taze · Çarşamba pişir', FRIDGE = 'Buzdolabı', FREEZER = 'Dondurucu → önceki akşam dolaba', QUICK = 'Yerken hazırla';
export const EASY_STORE: [string, string][] = [
  [FRIDGE, FRIDGE], [FRIDGE, FRIDGE], [QUICK, FRESH_WED], [FRIDGE, QUICK], [FRIDGE, FREEZER], [FREEZER, QUICK], [QUICK, FRESH_SUN],
];
/** Pişirme günleri: hangi yemekler birlikte hazırlanır */
export const EASY_COOK: { day: number; title: string; min: number; dishes: string[]; tip: string }[] = [
  { day: 6, title: 'Pazar', min: 50, dishes: ['kFirin', 'kKofte'], tip: 'Tavuk ve köfte aynı fırında. Cuma ve Cumartesinin köftesini dondurucuya koy.' },
  { day: 2, title: 'Çarşamba', min: 30, dishes: ['kSote'], tip: 'Perşembe ve Cuma öğlesi de buradan çıkar; yemek pişerken akşamı yemiş olursun.' },
];
export const EASY_RULES = [
  'Tek alışveriş yeter: Çarşambanın tavuğunu ve Perşembenin balığını dondurucuya koy, bir önceki akşam buzdolabına al.',
  'Yemekler soğuyunca 2 saat içinde dolaba girsin; pişmiş tavuk ve köfte dolapta en çok 3 gün durur.',
  'Aynı türden öğünleri günler arasında değiştirebilirsin. Ofise gittiğin gün evdeki kutu o akşamın ya da ertesi günün yemeği olur.',
  'Yağı kaşıkla ölç (1 yemek kaşığı ≈ 10 g ≈ 88 kcal). Çay ve kahve şekersiz.',
  'Canın pişirmek istemezse: ton + nohut + salata ya da yumurta + yoğurt + ekmek her akşamın yerine geçer.',
];
