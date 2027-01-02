// 8 haftalık salon programı: kalori açığında kası koruyan, üst vücut ağırlıklı 3 günlük düzen.
// Dayanaklar (hareketler, sıralama ve metinler bu uygulama için hazırlandı; kimsenin programı kopyalanmadı):
// - Ağırsağlam'ın herkese açık ilkeleri: az sayıda temel hareket, kas başına haftada 10–20 set, önce tekrar sonra ağırlık
//   artırma, ağırlık 3 antrenman artmıyorsa biraz azaltma, haftada en çok 2 ek kardiyo.
// - ACSM 2026 (PMC12965823): kas için haftada ≥10 set, kuvvet için 2–3 set ve tam hareket açıklığı; tükeniş şart değil.
// - Spiering 2021 (PubMed 33629972): şiddet korunursa haftada 1 seans, hareket başına 1 set kası ve kuvveti korur → bacak koruma.
// - Garthe 2011 (PubMed 21558571): haftada ~%0,7 kilo kaybı + kuvvet antrenmanı yağsız kütleyi en iyi koruyan tempo.
import { Data, addDays, daysBetween, keyToDate, todayKey } from './model';
import { TX, holdText } from './tendon';
import type { Exercise, WorkoutDay } from './workout';

export type GymSession = 'A' | 'B' | 'C';
/** Günün salon durumu: seans, aynı seansın evde kettlebell karşılığı ya da salon yok */
export type GymSlot = GymSession | 'hA' | 'hB' | 'hC' | 'off';
export interface LiftLog { /** yapılan hareketin adı */ n: string; kg: number; /** en düşük setteki tekrar */ r: number }

/** Tekrar aralığı ve ağırlık adımı olan (kilosu kaydedilen) hareket */
export interface LiftSpec { lo: number; hi: number; step: number; /** kg = eklenen ağırlık (vücut ağırlığı hareketi) */ bw?: boolean }

const DEFAULT_DAYS = [0, 3, 5]; // Pazartesi, Perşembe, Cumartesi
export const SESSION_LABEL: Record<GymSession, string> = { A: 'A · Göğüs ve sırt', B: 'B · Omuz ve sırt', C: 'C · Üst vücut hacim' };

type Alt = NonNullable<Exercise['alt']>[number];
const ex = (n: string, s: number, lo: number, hi: number, rest: number, step: number, tip: string, alt: Alt[] = [], more: Partial<Exercise> = {}): Exercise =>
  ({ n, s, r: `${lo}–${hi}`, rest, kg: 0, tip, lift: { lo, hi, step }, alt, ...more });
const warm = (r: string, tip: string): Exercise => ({ n: 'Genel ısınma', s: 1, r, rest: 0, kg: 0, met: 4, tip });
const incline = (min: number, tip: string): Exercise => ({ n: 'Eğimli yürüyüş', s: 1, r: `${min} dk`, rest: 0, kg: 0, met: 5.5, tip });

export const GYM_SESSIONS: Record<GymSession, WorkoutDay> = {
  A: {
    k: 'A', name: 'Salon A · Göğüs ve sırt', focus: 'Göğüs · Sırt · Yan omuz',
    intro: 'Haftanın en ağır üst vücut günü. Bacak, Aşil ve diz çalışması yok; ertesi gün basketbol varsa bacakların dinç kalır.',
    blocks: [
      { t: 'Isınma', ex: [warm('7 dk', '5 dk bisiklet ya da kürek, sonra 10 kol çevirme ve 10 boş bar hareketi. İlk iki harekette çalışma setinden önce 2 hafif ısınma seti yap: ağırlığın %50’siyle 8, %75’iyle 4 tekrar.'), TX.rotasyon] },
      { t: 'Ana hareketler', ex: [
        ex('Bench Press', 3, 6, 8, 150, 2.5, 'Kürek kemiklerini geri ve aşağı topla, ayaklar yerde. Barı meme hizasına 2 sn’de indir, dokun, it. Dirsekler gövdeye ~45–60°. Emniyet kolları ya da bir yardımcı olmadan tükenişe gitme.', [
          { n: 'Dambıl Bench Press', tip: 'Dambıllar göğüs hizasında başlar, yukarıda birbirine yaklaşır. İnişi 2 sn tut.', lift: { lo: 8, hi: 10, step: 2 } },
          { n: 'Makine Göğüs Press', tip: 'Oturağı tutamaklar göğüs ortasına gelecek şekilde ayarla. Sırt ve kürekler dayalı kalsın.', lift: { lo: 8, hi: 10, step: 5 } }]),
        ex('Göğüs Destekli Row', 3, 8, 10, 120, 2.5, 'Göğsün sehpaya dayalı, bel yorulmaz. Dirsekleri kalçaya doğru çek, tepede 1 sn sık, 2 sn’de bırak.', [
          { n: 'Oturarak Kablo Row', tip: 'Gövde dik, omuzlar aşağı. Tutamağı göbeğe çek; gövdeyle sallanma.', lift: { lo: 8, hi: 10, step: 5 } },
          { n: 'Barbell Row', tip: 'Kalçadan eğil, bel düz. Barı alt karna çek. Belin yoruluyorsa göğüs destekliye dön.', lift: { lo: 8, hi: 10, step: 2.5 } }])] },
      { t: 'Yardımcı hareketler', ex: [
        ex('Eğimli Dambıl Press', 3, 8, 10, 90, 2, 'Sehpa 30°. Üst göğüs çalışır; gövdeyi daha dolgun ve dik gösterir. Dambılları 2 sn’de indir.', [
          { n: 'Eğimli Makine Press', tip: 'Sırt dayalı, omuzlar aşağıda. Tam uzan, kilitleme.', lift: { lo: 8, hi: 10, step: 5 } }]),
        ex('Lat Pulldown', 3, 8, 10, 90, 5, 'Omuz genişliğinden biraz geniş tut. Barı köprücük kemiğine çek, göğsü yukarı ver. Enseye çekme.', [
          { n: 'Barfiks', tip: 'Gerekirse destekli makinede. Askıdan başla, çene barı geçsin. Kilo kutusuna yalnızca eklediğin ağırlığı yaz (yoksa 0).', lift: { lo: 5, hi: 10, step: 2.5, bw: true } },
          { n: 'Düz Kol Kablo Pullover', tip: 'Kollar düz ve sabit; halatı ya da barı yukarıdan uyluğuna indir. Kol yorulmadan yalnızca kanat çalışır.', lift: { lo: 10, hi: 12, step: 2.5 } }]),
        ex('Yana Açış', 3, 12, 15, 45, 1, 'Göğsünü eğimli sehpaya daya, sallanamazsın. Dirsek hafif bükük; kolları tam yana değil 30° öne, omuz hizasına kadar kaldır. Geniş omuz beli daha ince gösterir.', [
          { n: 'Kablo Yana Açış', tip: 'Kablo arkandan geçsin, tek kol çalış. Gerilim hareket boyunca sürer.', lift: { lo: 12, hi: 15, step: 2.5 } }])] },
      { t: 'Karın ve bitiriş', ex: [
        ex('Kablo Crunch', 3, 12, 15, 45, 5, 'Diz çök, halatı alnının yanında tut. Kalçadan değil, kaburgayı leğene yaklaştırarak bükül.', [
          { n: 'Dead Bug', tip: 'Bel yere yapışık; karşı kol ve bacağı yavaşça uzat. Kilo yazmana gerek yok.', lift: { lo: 10, hi: 12, step: 1, bw: true } }]),
        incline(10, 'Eğim %5–8, hız 4,5–5 km/s. Konuşabileceğin tempo; yarın basketbol varsa burada yorulma.')] },
    ],
  },
  B: {
    k: 'B', name: 'Salon B · Omuz ve sırt', focus: 'Tendon · Omuz · Sırt · Kol',
    intro: 'Aşil ve diz tendonu başta, dinçken. Sonra omuz ve sırt genişliği; bacak yalnızca korunuyor.',
    blocks: [
      { t: 'Isınma', ex: [warm('7 dk', '5 dk bisiklet ya da yürüyüş, 10 kalça menteşesi (ağırlıksız), 10 bant ya da hafif kabloyla arka omuz açışı. RDL ve press için 2’şer hafif ısınma seti. Tendon itişlerinden önce her bacakla yarım güçte 2–3 deneme itişi yap.')] },
      { t: 'Arka bacak koruma', ex: [
        ex('Romanian Deadlift', 2, 8, 10, 120, 5, 'Diz hafif bükük sabit, kalçayı geriye it; bar bacağa sürtünerek 3 sn’de dizin az altına insin, 1 sn dur, kalk. Bel düz. Bacağı büyütmemek için 2 set yeter, 3 tekrar yedek bırak.', [
          { n: 'Oturarak Leg Curl', tip: 'Topukları altına çek, 2 sn’de bırak. Belin yorgunsa bunu seç.', lift: { lo: 10, hi: 12, step: 5 } },
          { n: 'Hip Thrust', tip: 'Üst sırt sehpada, çene göğse yakın. Tepede kalçayı 1 sn sık.', lift: { lo: 10, hi: 12, step: 5 } }], { tempo: [3, 1, 1] })] },
      { t: 'Ana hareketler', ex: [
        ex('Dambıl Omuz Press', 3, 6, 8, 120, 2, 'Sehpa neredeyse dik, sırt dayalı. Avuçlar birbirine baksın, dirsekler hafif önde: omza en rahat açı bu. Kulak hizasına indir, yukarıda kilitleme.', [
          { n: 'Overhead Press', tip: 'Ayakta, karın ve kalça sıkı. Bar yüzün önünden yukarı; beli geriye büzme.', lift: { lo: 6, hi: 8, step: 2.5 } },
          { n: 'Makine Omuz Press', tip: 'Tutamaklar çene hizasında başlasın. Sırt dayalı kalsın.', lift: { lo: 8, hi: 10, step: 5 } }]),
        ex('Nötr Tutuş Lat Pulldown', 3, 8, 10, 90, 5, 'Avuçlar birbirine bakar. Dirsekleri cebine doğru çek, yukarıda kanadı tam uzat.', [
          { n: 'Nötr Tutuş Barfiks', tip: 'Gerekirse destekli. Kilo kutusuna yalnızca eklediğin ağırlığı yaz (yoksa 0).', lift: { lo: 5, hi: 10, step: 2.5, bw: true } }]),
        ex('Oturarak Kablo Row (geniş)', 2, 10, 12, 90, 5, 'Geniş tutuş, dirsekler 45–60° açık. Kürek kemiklerini birleştir. Üst sırt ve duruş için.', [
          { n: 'Makine Row', tip: 'Göğüs dayalı, omuzlar aşağı. Tepede 1 sn bekle.', lift: { lo: 10, hi: 12, step: 5 } },
          { n: 'Kelso Shrug', tip: 'Göğsün eğimli sehpada, kollar düz. Dirseğini bükmeden yalnızca kürek kemiklerini geriye sık, 1 sn tut. Orta trapez ve duruş için.', lift: { lo: 10, hi: 12, step: 2 } }])] },
      { t: 'Yan omuz', ex: [
        ex('Kablo Yana Açış (tek kol)', 2, 12, 15, 45, 2.5, 'Kol başına set. Kablo bileğin hizasında; omuz yüksekliğine kadar, yavaş indir.', [
          { n: 'Dambıl Yana Açış', tip: 'Dirsek hafif bükük, sallanmadan omuz hizasına.', lift: { lo: 12, hi: 15, step: 1 } }])] },
      { t: 'Süperset · art arda yap', ex: [
        ex('Eğimli Dambıl Curl', 2, 10, 12, 30, 1, 'Sehpa 50–60°, kollar arkada asılı başlar. Dirsek sabit, 3 sn’de indir. Ardından dinlenmeden pushdown’a geç.', [
          { n: 'Kablo Curl', tip: 'Dirsekler gövdeye yapışık; kablo altta da gerilimi korur.', lift: { lo: 10, hi: 12, step: 2.5 } }]),
        ex('Triceps Pushdown', 2, 10, 12, 60, 2.5, 'Halat ya da düz bar. Dirsekler yanda sabit; aşağıda tam aç, 1 sn sık.', [
          { n: 'Dar Tutuş Şınav', tip: 'Eller omuzdan dar. Kilo kutusuna 0 yaz.', lift: { lo: 8, hi: 15, step: 2.5, bw: true } },
          { n: 'JM Press', tip: 'Dar tutuş, barı çenene doğru indir; dirsekler önde kalsın, sonra it. Hafif başla: dirseğe çok yük bindirir.', lift: { lo: 8, hi: 10, step: 2.5 } }]), TX.dirsek] },
      { t: 'Karın ve bitiriş', ex: [
        ex('Asılı Diz Çekme', 2, 8, 12, 60, 2.5, 'Sallanmadan, dizleri göğse çekerken leğeni yukarı kıvır. Kilo kutusu: ek ağırlık yoksa 0.', [
          { n: 'Ters Crunch', tip: 'Sehpada ya da yerde; kalçayı yerden kaldır, yavaş indir.', lift: { lo: 10, hi: 15, step: 1, bw: true } }], { lift: { lo: 8, hi: 12, step: 2.5, bw: true } }),
        incline(8, 'Eğim %8–10, hız 5–5,5 km/s. Nefesin hızlansın ama cümle kurabil. Tutamaklara asılma.')] },
      { t: 'Tendon · Aşil ve diz', pos: 0.5, dose: true, ex: [TX.asil, TX.diz] },
    ],
  },
  C: {
    k: 'C', name: 'Salon C · Üst vücut hacim', focus: 'Tendon · Göğüs · Sırt · Arka omuz · Kol',
    intro: 'Aşil ve diz tendonunun haftadaki ikinci günü. Ardından orta ağırlıkta, kontrollü üst vücut ve kol.',
    blocks: [
      { t: 'Isınma', ex: [warm('7 dk', '5 dk bisiklet, 10 ağırlıksız squat, 10 kol çevirme. Leg press ve göğüs press için 1–2 hafif ısınma seti. Tendon itişlerinden önce her bacakla yarım güçte 2–3 deneme itişi yap.'), TX.cossack] },
      { t: 'Ön bacak koruma', ex: [
        ex('Leg Press', 2, 6, 8, 120, 10, 'Ayaklar omuz genişliğinde, platformun ortasında. 3 sn’de in, diz 90°’deyken 3 sn bekle, 3 sn’de it. Kalçan minderden kalkmasın. 3 tekrar yedek bırak: amaç diz tendonu ve koruma, büyütmek değil.', [
          { n: 'Goblet Squat', tip: 'Dambıl göğüste, topuk yerde. 3 sn’de in, dipte 3 sn bekle, 3 sn’de kalk.', lift: { lo: 8, hi: 10, step: 2 } },
          { n: 'Leg Extension', tip: 'Dizini zorlamayan açıda. 3 sn’de kaldır, 3 sn tut, 3 sn’de indir.', lift: { lo: 8, hi: 10, step: 5 } }], { tempo: [3, 3, 3], tendon: 'diz' })] },
      { t: 'Göğüs ve sırt', ex: [
        ex('Düz Dambıl Press', 3, 8, 12, 120, 2, 'Bench Press’ten hafif, açıklığı daha geniş. Dambılı göğüs hizasında 1 sn durdur.', [
          { n: 'Makine Göğüs Press (C)', tip: 'Oturağı tutamaklar göğüs ortasına gelecek şekilde ayarla.', lift: { lo: 8, hi: 12, step: 5 } },
          { n: 'Dips', tip: 'Hafif öne eğil, üst kol yere paralel olunca dur. Omzun ağrıyorsa yapma. Kilo: ek ağırlık yoksa 0.', lift: { lo: 6, hi: 12, step: 2.5, bw: true } }]),
        ex('Tek Kol Dambıl Row', 3, 10, 12, 75, 2, 'Kol başına set. Bir el ve diz sehpada, bel düz. Dirseği kalçaya çek, gövdeyi döndürme.', [
          { n: 'Tek Kol Kablo Row', tip: 'Ayakta ya da oturarak; gövde sabit, kürek geri.', lift: { lo: 10, hi: 12, step: 2.5 } }]),
        ex('Pec Deck', 2, 12, 15, 60, 5, 'Sırtın dayalı, dirsekler omuz hizasının az altında. Yavaş aç, göğsün gerilsin, sonra kapat. Makine dengeyi üstlendiği için bütün iş göğüste kalır.', [
          { n: 'Kablo Fly', tip: 'Kollar hafif bükük, geniş bir kucaklama gibi kapat. Açılışta göğsün gerildiğini hisset.', lift: { lo: 12, hi: 15, step: 2.5 } }])] },
      { t: 'Omuz', ex: [
        ex('Ters Pec Deck', 3, 12, 15, 60, 5, 'Göğsün dayalı ve hiç kalkmasın. Kolları yana aç, kürekleri sıkıştırma; iş arka omuzda kalsın. Duruş ve omuz dengesi için.', [
          { n: 'Face Pull', tip: 'Kablo yüz hizasında. Halatı alnına çekerken elleri geriye döndür.', lift: { lo: 12, hi: 15, step: 2.5 } }]),
        TX.yana] },
      { t: 'Süperset · art arda yap', ex: [
        ex('Scott Curl', 2, 10, 12, 30, 2.5, 'Koltuk altın sehpaya otursun, üst kolun kalkmasın. 3 sn’de indir, dipte dirseği kilitleme. Yavaş iniş pazıyı dirseğe bağlayan tendonu da çalıştırır.', [
          { n: 'Dambıl Hammer Curl', tip: 'Avuçlar birbirine bakar. Kolu kalınlaştıran alt pazıyı ve ön kolu çalıştırır.', lift: { lo: 10, hi: 12, step: 1 } },
          { n: 'Ters Tutuş Curl', tip: 'Avuçlar aşağı baksın, hafif ağırlık. Ön kolun üstünü ve dirseğin dış tendonunu güçlendirir.', lift: { lo: 10, hi: 12, step: 2.5 } }], { tempo: [3, 0, 1], tendon: 'dirsek' }),
        ex('Baş Üstü Kablo Triceps', 2, 10, 12, 60, 2.5, 'Sırtın kabloya dönük, dirsekler önde sabit. Başın arkasında tam ger, sonra aç.', [
          { n: 'Dambıl Baş Üstü Triceps', tip: 'Tek dambılı iki elle tut, dirsekler açılmasın.', lift: { lo: 10, hi: 12, step: 1 } }])] },
      { t: 'Bitiriş', ex: [
        incline(10, 'Eğim %8–10, hız 5–5,5 km/s. Bacağı büyütmez, kalori harcatır. Vaktin varsa 20 dakikaya çıkar.')] },
      { t: 'Tendon · Aşil ve diz', pos: 0.5, dose: true, ex: [TX.asil, TX.diz] },
    ],
  },
};

/** Salonsuz günlerin içeriği: adım ve hareketlilik */
export const GYM_LIGHT: WorkoutDay = {
  k: 'L', name: 'Yürüyüş günü', focus: 'Adım · Toparlanma', light: true,
  intro: 'Salon yok. Günü 8–10 bin adımla kapat, sonra yerde 7 dakikalık kalça çalışması: duruş ve bel için.',
  blocks: [{ t: 'Hareket', ex: [
    { n: 'Tempolu Yürüyüş', s: 1, r: '35 dk', rest: 0, kg: 0, met: 4.3, tip: 'Tek seferde ya da ikiye bölerek. Konuşabileceğin tempoda.' },
    TX.havlu, TX.kalca] }],
};
export const GYM_REST: WorkoutDay = {
  k: 'PAZ', name: 'Tam Dinlenme', focus: 'Toparlanma', rest: true,
  intro: 'Kas burada toparlanır. Uyku, protein ve su öncelikli. Haftanın yemek hazırlığı için iyi gün.',
};

/** Salon hareketi → kas katkısı (body.ts haritasına eklenir) */
export const GYM_MUSCLES: Record<string, Record<string, number>> = {
  'Bench Press': { chest: 1, triceps: 0.5, shoulders: 0.5 },
  'Göğüs Destekli Row': { upperback: 1, biceps: 0.5, traps: 0.5, forearms: 0.25 },
  'Eğimli Dambıl Press': { chest: 1, shoulders: 0.5, triceps: 0.5 },
  'Lat Pulldown': { upperback: 1, biceps: 0.5, forearms: 0.25 },
  'Yana Açış': { shoulders: 1 },
  'Kablo Crunch': { abs: 1, obliques: 0.25 },
  'Romanian Deadlift': { hamstrings: 1, glutes: 1, lowerback: 0.5, forearms: 0.25 },
  'Dambıl Omuz Press': { shoulders: 1, triceps: 0.5, traps: 0.25 },
  'Nötr Tutuş Lat Pulldown': { upperback: 1, biceps: 0.5, forearms: 0.25 },
  'Oturarak Kablo Row (geniş)': { upperback: 1, traps: 0.5, biceps: 0.5 },
  'Kablo Yana Açış (tek kol)': { shoulders: 1 },
  'Eğimli Dambıl Curl': { biceps: 1, forearms: 0.5 },
  'Triceps Pushdown': { triceps: 1 },
  'Asılı Diz Çekme': { abs: 1, obliques: 0.5, forearms: 0.25 },
  'Leg Press': { quads: 1, glutes: 0.5, adductors: 0.25 },
  'Düz Dambıl Press': { chest: 1, triceps: 0.5, shoulders: 0.5 },
  'Tek Kol Dambıl Row': { upperback: 1, biceps: 0.5, forearms: 0.5 },
  'Pec Deck': { chest: 1 },
  'Ters Pec Deck': { shoulders: 0.5, upperback: 0.5, traps: 0.5 },
  'Scott Curl': { biceps: 1, forearms: 0.5 },
  'Baş Üstü Kablo Triceps': { triceps: 1 },
  // Kısa itiş ve beklemeler: kuvvet ve tendon için; kas uyarısı normal setin küçük bir parçası
  'Aşil İtişi': { calves: 0.2 },
  'Diz Tendonu İtişi': { quads: 0.2 },
  'Topuk Yukarıda Duvar Oturuşu': { quads: 0.25, calves: 0.25 },
  'Tek Bacak Baldır Bekleme': { calves: 0.25 },
  'Cossack Bekleme': { adductors: 0.25 },
  'Dirsek Tendonu Bekleme': { biceps: 0.5, triceps: 0.5, forearms: 0.5 },
  'Yana Açış Bekleme': { shoulders: 0.5 },
  'Dış Rotasyon Bekleme': { shoulders: 0.25 },
  '90/90 Kalça Kaldırma': { glutes: 0.25, abs: 0.25, hamstrings: 0.1 },
};
/** Basketbol öncesi/sonrası düzenlemede kullanılan sınıflar */
export const GYM_LEGS = ['Romanian Deadlift', 'Leg Press'];
export const GYM_ARMS = ['Triceps Pushdown', 'Baş Üstü Kablo Triceps', 'Eğimli Dambıl Curl', 'Scott Curl'];

/** Salon hareketlerinin video araması (Ağırsağlam ve benzeri Türkçe anlatımlar) */
export const gymVideoQuery = (n: string): string | null => {
  const base = n.replace(/\s*\(.*\)$/, '');
  const all = new Set<string>();
  for (const s of Object.values(GYM_SESSIONS)) for (const b of s.blocks ?? []) for (const x of b.ex) if (x.lift) { all.add(x.n); x.alt?.forEach((a) => all.add(a.n)); }
  return all.has(n) ? `ağırsağlam ${base} nasıl yapılır` : null;
};

/* ---------- dönemler ---------- */
export interface GymPhase { week: number; name: string; text: string; rir: string; light: boolean; /** hareket başına en çok set */ cap: number }
type GymData = Pick<Data, 'gymStart' | 'gymFrom' | 'gymDays' | 'gymDay' | 'workouts'>;
const monday = (k: string) => addDays(k, -((keyToDate(k).getDay() + 6) % 7));
export const GYM_WEEKS = 8;
/** Programın kaçıncı haftası (başlamadan önce 1) */
export const gymWeek = (data: Pick<Data, 'gymStart'>, key: string) => (data.gymStart ? Math.max(1, Math.floor(daysBetween(data.gymStart, monday(key)) / 7) + 1) : 1);
/** 1. hafta alışma, 5. hafta hafif; 8 haftadan sonra 4 haftada bir hafif hafta */
export function gymPhase(data: Pick<Data, 'gymStart'>, key: string): GymPhase {
  const week = gymWeek(data, key);
  if (week === 1) return { week, name: 'Alışma', text: 'Hareket başına 2 set. Formu otur, doğru ağırlıkları bul.', rir: 'Her sette 3 tekrar yedek bırak', light: false, cap: 2 };
  if (week === 5 || (week > GYM_WEEKS && (week - 9) % 4 === 0)) return { week, name: 'Hafif hafta', text: 'Hareket başına 2 set, ağırlık %10 az. Kalori açığında biriken yorgunluğu atar; atlama.', rir: 'Her sette 4 tekrar yedek bırak', light: true, cap: 2 };
  if (week < 5) return { week, name: 'Yükleme 1', text: 'Tam set sayısı. Her antrenmanda bir tekrar ya da biraz ağırlık eklemeye çalış.', rir: 'Her sette 2 tekrar yedek bırak', light: false, cap: 9 };
  return { week, name: week > GYM_WEEKS ? 'Devam' : 'Yükleme 2', text: 'Set sayısı aynı, zorluk bir tık yukarı. Ağırlık düşmüyorsa kasın korunuyor demektir.', rir: 'İlk setlerde 2, son sette 1 tekrar yedek bırak', light: false, cap: 9 };
}

/** Kısa sürümde (iş çıkışı, az vakit) atlanan hareketler; ana hareketler ve set sayıları kalır */
export const GYM_SHORT_SKIP = new Set(['Kablo Crunch', 'Eğimli yürüyüş', 'Oturarak Kablo Row (geniş)', 'Asılı Diz Çekme', 'Pec Deck', 'Yana Açış Bekleme', 'Cossack Bekleme', 'Dirsek Tendonu Bekleme']);
/** Ofis günü mü: o gün için seçilen öğle yeri, yoksa haftalık ofis günleri (hafta içi dışarıda yemek de ofis sayılır) */
export function isOfficeDay(data: Pick<Data, 'plan'>, key: string): boolean {
  const wd = (keyToDate(key).getDay() + 6) % 7;
  const m = data.plan?.lunch?.[key] ?? (data.plan?.office?.[wd] ? 'office' : 'box');
  return m === 'office' || (m === 'out' && wd < 5);
}
/** Ofis gününde salon kendiliğinden kısa sürüme iner; elle seçim her zaman önceliklidir */
export const isGymShort = (data: Pick<Data, 'plan' | 'gymShort'>, key: string) => data.gymShort?.[key] ?? isOfficeDay(data, key);
export const setGymShort = (data: Data, key: string, on: boolean): Data => ({ ...data, gymShort: { ...(data.gymShort ?? {}), [key]: on } });

/* ---------- haftanın düzeni ---------- */
export const gymDaysOf = (data: Pick<Data, 'gymDays'>) => (data.gymDays?.length ? [...data.gymDays].sort((a, b) => a - b) : DEFAULT_DAYS);
const SEQ: GymSession[] = ['A', 'B', 'C'];

/**
 * Haftanın her gününe seans atar. Elle seçilen ya da seti işaretlenmiş günler sabittir; kalan seanslar sıradaki salon
 * günlerine dağılır. Bir seans başka güne kayarsa boşa çıkan salon günü (önce kaçırılan, sonra bitişik olan) düşer.
 */
export function gymWeekSlots(data: GymData, key: string): GymSlot[] {
  const mon = monday(key);
  const keys = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const days = gymDaysOf(data);
  const n = days.length;
  const shift = n === 3 ? 0 : ((gymWeek(data, mon) - 1) * n) % 3;
  const left = Array.from({ length: n }, (_, i) => SEQ[(shift + i) % 3]);
  const logged = (k: string): GymSlot | undefined => {
    for (const [ek, arr] of Object.entries(data.workouts?.[k] ?? {})) {
      const m = /^([gh])([ABC])\d/.exec(ek);
      if (m && arr.some(Boolean)) return (m[1] === 'h' ? 'h' + m[2] : m[2]) as GymSlot;
    }
    return undefined;
  };
  const fixed = keys.map((k) => data.gymDay?.[k] ?? logged(k));
  for (const s of fixed) {
    if (!s || s === 'off') continue;
    const j = left.indexOf(s.slice(-1) as GymSession);
    if (j >= 0) left.splice(j, 1);
  }
  let free = days.filter((d) => !fixed[d] && !(data.gymFrom && keys[d] < data.gymFrom));
  const isOn = (d: number) => !!fixed[d] && fixed[d] !== 'off';
  const last = keys.reduce((a, _, i) => (isOn(i) ? i : a), -1);
  while (free.length > left.length) {
    const drop = free.find((d) => d < last) ?? free.find((d) => isOn(d - 1) || isOn(d + 1)) ?? free[free.length - 1];
    free = free.filter((d) => d !== drop);
  }
  return keys.map((_, i) => {
    if (fixed[i]) return fixed[i]!;
    const j = free.indexOf(i);
    return j >= 0 && left[j] ? left[j] : 'off';
  });
}
export const gymSlotOf = (data: GymData, key: string): GymSlot => gymWeekSlots(data, key)[(keyToDate(key).getDay() + 6) % 7];
/** Bu hafta henüz yerleşmemiş ya da bugünden sonraya bırakılmış ilk seans */
export function nextGymSession(data: GymData, key: string): GymSession {
  const slots = gymWeekSlots(data, key);
  const i = (keyToDate(key).getDay() + 6) % 7;
  const later = slots.slice(i).find((s) => s !== 'off');
  if (later) return later.slice(-1) as GymSession;
  const used = new Set(slots.filter((s) => s !== 'off').map((s) => s.slice(-1)));
  return SEQ.find((s) => !used.has(s)) ?? 'A';
}
/** Günün seansını elle seçer */
export function setGymSlot(data: Data, key: string, slot: GymSlot): Data {
  return { ...data, gymDay: { ...(data.gymDay ?? {}), [key]: slot } };
}
/** Haftanın salon günlerini aç/kapat (2–4 gün) */
export function toggleGymDay(data: Data, day: number): Data {
  const cur = gymDaysOf(data);
  const next = cur.includes(day) ? cur.filter((d) => d !== day) : [...cur, day].sort((a, b) => a - b);
  return next.length < 2 || next.length > 4 ? data : { ...data, gymDays: next };
}

/** Programa geçer; düzenli "salon" aktiviteleri programın günlerine dönüşür, geçmişte gidilenler o günlerde kalır */
export function startGym(data: Data, tk = todayKey(), restart = false): Data {
  const wd = (keyToDate(tk).getDay() + 6) % 7;
  const keep = !restart && data.gymStart && daysBetween(data.gymStart, tk) < 7 * 16;
  const weekly = (data.activities ?? []).filter((a) => a.type === 'gym');
  const days = [...new Set(weekly.map((a) => a.day))];
  const extra = { ...(data.extraActivities ?? {}) };
  for (const [k, log] of Object.entries(data.activityLog ?? {})) {
    for (const a of weekly) if (log[a.id] && k < tk) extra[k] = [...(extra[k] ?? []), a];
  }
  const gymDay = restart ? Object.fromEntries(Object.entries(data.gymDay ?? {}).filter(([k]) => k < tk)) : data.gymDay;
  return {
    ...data, gymDay, extraActivities: extra, activities: (data.activities ?? []).filter((a) => a.type !== 'gym'),
    gymPrev: data.programFocus === 'gym' ? data.gymPrev : data.programFocus ?? 'balanced', programFocus: 'gym',
    gymFrom: data.programFocus === 'gym' && data.gymFrom ? data.gymFrom : tk,
    gymStart: keep ? data.gymStart : addDays(monday(tk), wd >= 3 ? 7 : 0),
    ...(days.length >= 2 && days.length <= 4 && !data.gymDays ? { gymDays: days } : {}),
  };
}

/* ---------- ağırlık kaydı ve ilerleme ---------- */
export interface LiftEntry { key: string; kg: number; r: number }
/** Hareketin önceki kayıtları (eskiden yeniye); hafif haftalar ilerleme hesabına girmez */
export function liftHistory(data: Data, name: string, before?: string): LiftEntry[] {
  return Object.keys(data.lifts ?? {}).filter((k) => !before || k < before).sort()
    .flatMap((k) => Object.values(data.lifts![k]).filter((e) => e.n === name).map((e) => ({ key: k, kg: e.kg, r: e.r })))
    .filter((e) => !gymPhase(data, e.key).light);
}
export interface LiftSuggestion { kg: number | null; r: number; kind: 'first' | 'up' | 'rep' | 'stall' | 'light'; text: string }
const kgT = (x: number) => (Math.round(x * 100) / 100).toLocaleString('tr-TR');
/** Bugün için ağırlık ve tekrar önerisi: önce tekrar, aralığın üstüne çıkınca ağırlık; 3 antrenman takılınca %10 azalt */
export function suggestLift(data: Data, name: string, spec: LiftSpec, key: string): LiftSuggestion {
  const h = liftHistory(data, name, key);
  const last = h[h.length - 1];
  if (!last) {
    return { kg: spec.bw ? 0 : null, r: spec.lo, kind: 'first', text: spec.bw ? `İlk sefer: temiz yapabildiğin kadar, hedef ${spec.lo}–${spec.hi}.` : `İlk sefer: ${spec.hi + 3} tekrar yapabileceğin bir ağırlık seç, ${spec.hi} tekrarda dur.` };
  }
  const was = `Geçen: ${spec.bw && !last.kg ? '' : kgT(last.kg) + ' kg × '}${last.r}${spec.bw && !last.kg ? ' tekrar' : ''}`;
  const down = (f: number) => Math.max(0, Math.min(last.kg - (last.kg > spec.step ? spec.step : 0), Math.round((last.kg * f) / spec.step) * spec.step));
  if (gymPhase(data, key).light) return { kg: down(0.9), r: spec.lo, kind: 'light', text: `${was}. Hafif hafta: ağırlığı azalt, rahat bitir.` };
  if (last.r >= spec.hi) return { kg: last.kg + spec.step, r: spec.lo, kind: 'up', text: `${was}. Aralığı tamamladın: +${kgT(spec.step)} kg, ${spec.lo} tekrardan başla.` };
  const t = h.slice(-3);
  if (t.length === 3 && t.every((e) => e.kg === last.kg) && t[2].r <= t[0].r && last.kg > spec.step) {
    return { kg: down(0.9), r: Math.min(spec.hi, last.r + 1), kind: 'stall', text: `${was}. 3 antrenmandır artmadı: biraz azalt, yeniden çık.` };
  }
  return { kg: last.kg, r: Math.max(spec.lo, last.r + 1), kind: 'rep', text: `${was}. Aynı ağırlıkta ${Math.max(spec.lo, last.r + 1)} tekrarı dene.` };
}
export function logLift(data: Data, key: string, ek: string, e: LiftLog | null): Data {
  const day = { ...(data.lifts?.[key] ?? {}) };
  if (e && e.kg >= 0 && e.kg <= 500 && e.r >= 1 && e.r <= 60) day[ek] = { n: e.n, kg: Math.round(e.kg * 100) / 100, r: Math.round(e.r) };
  else delete day[ek];
  const lifts = { ...(data.lifts ?? {}), [key]: day };
  if (!Object.keys(day).length) delete lifts[key];
  return { ...data, lifts };
}
/** Hareketi kalıcı olarak alternatifiyle değiştirir (asıl ad seçilirse geri döner) */
export function swapExercise(data: Data, base: string, to: string): Data {
  const sw = { ...(data.gymSwap ?? {}) };
  if (to === base) delete sw[base]; else sw[base] = to;
  return { ...data, gymSwap: sw };
}
/** Seçilen alternatifleri güne uygular; setler ve kas haritası asıl harekete bağlı kalır */
export function applySwaps(data: Pick<Data, 'gymSwap'>, day: WorkoutDay): WorkoutDay {
  if (!day.blocks || !data.gymSwap) return day;
  return { ...day, blocks: day.blocks.map((b) => ({ ...b, ex: b.ex.map((x) => {
    const a = x.alt?.find((o) => o.n === data.gymSwap![x.n]);
    if (!a) return x;
    const lift = a.lift ?? (a.hold ? undefined : x.lift);
    return {
      ...x, base: x.n, n: a.n, tip: a.tip, lift, met: lift ? undefined : x.met, hold: a.hold, tempo: a.hold ? undefined : a.tempo ?? x.tempo,
      r: a.hold ? holdText(a.hold) : lift ? `${lift.lo}–${lift.hi}` : x.r, s: Math.min(x.s, a.s ?? x.s), rest: a.rest ?? x.rest,
    };
  }) })) };
}
/** Takip edilen hareketlerde ilk kayıttan bugüne değişim (kuvvet korunuyor mu) */
export function liftProgress(data: Data): { n: string; from: LiftEntry; to: LiftEntry; pct: number; count: number }[] {
  const names = new Set(Object.values(data.lifts ?? {}).flatMap((d) => Object.values(d).map((e) => e.n)));
  const e1 = (e: LiftEntry) => e.kg * (1 + e.r / 30); // Epley: tahmini 1 tekrar
  return [...names].map((n) => ({ n, h: liftHistory(data, n) })).filter(({ h }) => h.length >= 2 && h[0].kg > 0)
    .map(({ n, h }) => ({ n, from: h[0], to: h[h.length - 1], count: h.length, pct: Math.round((e1(h[h.length - 1]) / e1(h[0]) - 1) * 100) }))
    .sort((a, b) => b.count - a.count || b.pct - a.pct);
}

export const GYM_NOTES = [
  'Önce tekrar, sonra ağırlık: bütün setlerde aralığın üst sınırına ulaşınca küçük bir artış yap ve alt sınırdan yeniden başla. Uygulama öneriyi kendisi yazar.',
  'Kilo verirken amaç rekor kırmak değil, ağırlıkları düşürmemek. Kilon inerken aynı ağırlığı kaldırıyorsan kasın duruyor demektir.',
  'Ağırlık 3 antrenman üst üste artmıyorsa %10 azalt ve yeniden çık.',
  'Haftada bir gün kaçarsa telafi için iki seansı aynı güne sıkıştırma; günü kaydır ya da kettlebell’le evde yap.',
  'Dinlenme süresi alt sınırdır: ana harekette nefesin düzelmeden yeni sete girme.',
  'Keskin eklem ağrısı, göğüs ağrısı ya da baş dönmesinde dur. Hareketi değiştirince de ağrı sürüyorsa hekime ya da fizyoterapiste görün.',
];
export const GYM_WHY = [
  'Kas başına haftada yaklaşık 10–20 set: göğüs, sırt, omuz. ACSM’nin 2026 kılavuzu kas için haftada en az 10 set öneriyor; tükenişe gitmek şart değil.',
  'Bacak haftada 4 ağır set: ağırlık korunursa bu kadarı kası ve kuvveti tutar, büyütmez. Bacağın incelmesi toplam yağ kaybıyla olur; bölgesel yakım yok.',
  'Basketbolun önündeki seansta bacak, Aşil ve diz çalışması yok. Bunlar Perşembe ve Cumartesi.',
  'Ağırsağlam’ın açık ilkeleri: az sayıda temel hareket, düzenli artış, takılınca hafif geri adım. Hareket seçimi ve gün düzeni sana göre kuruldu; kanalın hazır programı değildir.',
  'Yağ kaybını kalori açığı sağlar; kardiyo kısa ve düşük darbeli tutuldu ki kuvvetin ve basketbolun bozulmasın.',
];
