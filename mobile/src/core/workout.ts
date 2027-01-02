// Kettlebell Haftası programı ve antrenman takibi (önceki "Kettlebell Haftası" uygulamasından taşındı)
import { Activity, Data, addDays, keyToDate, todayKey, uid } from './model';
import { GYM_ARMS, GYM_LEGS, GYM_LIGHT, GYM_REST, GYM_SESSIONS, GYM_SHORT_SKIP, GymSession, LiftSpec, applySwaps, gymPhase, gymSlotOf, gymVideoQuery, gymWeekSlots, isGymShort, logLift, nextGymSession, setGymSlot, suggestLift } from './gym';
import { CLIPS, Hold, TENDONS, TENDON_HOME, TENDON_LEGS, TX, Tendon, doseSets, tendonDose, workMinutes } from './tendon';

export interface Exercise {
  n: string;
  /** set sayısı */
  s: number;
  /** tekrar / süre */
  r: string;
  /** dinlenme (sn) */
  rest: number;
  /** kettlebell kullanılıyor mu (0 = vücut ağırlığı) */
  kg: number;
  tip: string;
  /** Aktivite nedeniyle bu gün atlanır (ör. basketbol öncesi/sonrası bacak hareketi) */
  skip?: boolean;
  /** Kilosu kaydedilen salon hareketi */
  lift?: LiftSpec;
  /** Zamanlayıcıyla yapılan itiş ya da bekleme */
  hold?: Hold;
  /** Yavaş tekrar: indir, bekle, kaldır (sn) */
  tempo?: [number, number, number];
  /** Hangi tendonun haftalık setine sayılır */
  tendon?: Tendon;
  /** Makine doluysa yapılacak karşılıkları */
  alt?: { n: string; tip: string; lift?: LiftSpec; hold?: Hold; tempo?: [number, number, number]; /** en çok set */ s?: number; rest?: number }[];
  /** Alternatif seçildiyse asıl hareketin adı */
  base?: string;
  /** Süreli hareketin MET değeri */
  met?: number;
}
export interface Block {
  t: string;
  ex: Exercise[];
  /** Programdan önce gösterilir (ısınma) */
  pre?: boolean;
  /** Ekrandaki sırası; yoksa dizideki yeri (set anahtarları dizine bağlı olduğu için yeni bloklar hep sona eklenir) */
  pos?: number;
  /** Set sayısı haftanın tendon dozuna uyar */
  dose?: boolean;
  /** Başlığın altındaki not (haftanın dozu) */
  note?: string;
  /** İtiş gücü, 10 üzerinden */
  effort?: number;
}
export interface WorkoutDay {
  k: string;
  /** Set anahtarlarının öneki (hangi programın günü olduğu) */
  kp?: string;
  name: string;
  focus: string;
  intro: string;
  /** Tam dinlenme günü */
  rest?: boolean;
  /** Aktif dinlenme (hafif) */
  light?: boolean;
  blocks?: Block[];
  /** Aktiviteye göre yapılan düzenlemelerin açıklaması */
  notes?: string[];
  /** Kettlebell bu gün isteğe bağlı (aynı gün aktivite yapıldı) */
  optional?: boolean;
}

export const PROGRAM: WorkoutDay[] = [
  { k: 'PZT', name: 'Alt Vücut Güç', focus: 'Bacak · Kalça · Arka zincir',
    intro: 'Tek kettlebell bacak için hafif kalır; zorluğu tempo ve tek bacak varyasyonlarıyla artırıyoruz.',
    blocks: [
      { t: 'Ana hareketler', ex: [
        { n: 'Tempolu Goblet Squat', s: 4, r: '12', rest: 75, kg: 1, tip: '3 sn iniş, dipte 1 sn bekle, güçlü çık. Tempo, hafif ağırlığı ağır hissettirir.' },
        { n: 'Tek Bacak RDL', s: 4, r: '10 / bacak', rest: 60, kg: 1, tip: 'Kettlebell karşı elde. Kalçayı geri it, arka bacak gövdeyle düz bir çizgi olsun. Kalça yere paralel kalsın.' },
        { n: 'Bulgarian Split Squat', s: 3, r: '10 / bacak', rest: 75, kg: 1, tip: 'Arka ayak sandalye/kanepede, kettlebell goblet tutuşta. Ön topuktan it.' }] },
      { t: 'Güç & bitiriş', ex: [
        { n: 'Tek Kol Swing', s: 5, r: '12 / kol', rest: 60, kg: 1, tip: 'Tek elde iki elden belirgin zor. Omuz paketli, gövde dönmesin.' },
        { n: 'Cossack Squat', s: 3, r: '8 / taraf', rest: 45, kg: 1, tip: 'Geniş duruş, bir bacağa otur, diğeri düz. Goblet tutuş dengeyi kolaylaştırır.' },
        { n: 'Tek Bacak Glute Bridge', s: 3, r: '15 / bacak', rest: 45, kg: 1, tip: 'Kettlebell kalça kemiği üstünde. Üstte 2 sn bekle.' }] }] },
  { k: 'SAL', name: 'Üst Vücut İt & Çek', focus: 'Göğüs · Sırt · Omuz',
    intro: 'Tek kol çalışarak her kola tam yükü veriyoruz. Duraklamalar yükü artırır.',
    blocks: [
      { t: 'Süperset A', ex: [
        { n: 'Tek Kol Floor Press', s: 4, r: '12 / kol', rest: 60, kg: 1, tip: 'Dirsek yere değince 1 sn tam dur, sonra it. Diğer el gövdeyi dengeler.' },
        { n: 'Tek Kol Row', s: 4, r: '15 / kol', rest: 60, kg: 1, tip: 'Tepede 2 sn bekle, 3 sn indir. Dirsek kalçaya doğru.' }] },
      { t: 'Süperset B', ex: [
        { n: 'Tek Kol Overhead Press', s: 3, r: '8 / kol', rest: 60, kg: 1, tip: "Rack'ten başla, karın ve kalça kilitli." },
        { n: 'Ayak Yüksek Push-up', s: 3, r: 'Max −2', rest: 75, kg: 0, tip: 'Ayaklar sandalyede. Kolay geliyorsa dipte 2 sn bekle.' }] },
      { t: 'Core & sırt', ex: [
        { n: 'Plank Pull-through', s: 3, r: '8 / taraf', rest: 45, kg: 1, tip: "Yüksek plank'ta kettlebell'i karşı elle altından çek. Kalça dönmesin." },
        { n: 'Kettlebell Pullover', s: 3, r: '12', rest: 45, kg: 1, tip: 'Sırt üstü, boynuzlardan tut, dirsekler hafif bükük. Kaburgalar aşağıda kalsın.' }] }] },
  { k: 'ÇAR', name: 'Aktif Dinlenme', focus: 'Mobilite · Kardiyo', light: true,
    intro: 'Düşük yoğunluk. Amaç toparlanmayı hızlandırmak, yorulmak değil.',
    blocks: [
      { t: 'Hareket', ex: [
        { n: 'Tempolu Yürüyüş', s: 1, r: '30 dk', rest: 0, kg: 0, tip: 'Konuşabileceğin tempoda.' }] },
      { t: 'Mobilite akışı', ex: [
        { n: 'Kettlebell Halo', s: 2, r: '6 / yön', rest: 30, kg: 1, tip: 'Kafanın etrafında yavaş daireler, gövde sabit.' },
        { n: '90/90 Kalça Geçişi', s: 2, r: '8 / taraf', rest: 30, kg: 0, tip: 'Yerde otur, dizleri bir yandan diğerine kontrollü çevir.' },
        { n: 'Goblet Squat Bekleme', s: 2, r: '45 sn', rest: 30, kg: 1, tip: 'Dipte otur, dirseklerle dizleri dışa it.' },
        { n: 'Cat-Cow + Thread the Needle', s: 2, r: '8', rest: 30, kg: 0, tip: 'Omurgayı segment segment hareket ettir.' }] }] },
  { k: 'PER', name: 'Tüm Vücut Güç', focus: 'Clean · Press · Thruster',
    intro: 'Haftanın en zor günü. Hacim ve yoğunlukla tek kettlebell’den maksimum verim.',
    blocks: [
      { t: 'Ana hareketler', ex: [
        { n: 'Tek Kol Clean & Press', s: 5, r: '6 / kol', rest: 75, kg: 1, tip: "Kettlebell önkolun etrafından yumuşak dönsün. Rack'te nefes al, it." },
        { n: 'Goblet Thruster', s: 4, r: '12', rest: 75, kg: 1, tip: "Squat'tan çıkarken momentumla kettlebell'i başın üstüne it." }] },
      { t: 'Kondisyon', ex: [
        { n: 'Swing EMOM', s: 12, r: '15 / dk', rest: 0, kg: 1, tip: '12 dk boyunca her dakika başında 15 iki el swing. Kolay gelirse tek kol, kollar değişmeli.' },
        { n: 'Suitcase Carry', s: 3, r: '60 m / kol', rest: 45, kg: 1, tip: 'Tek elde, gövde dik. Ağırlık hafif olduğu için mesafeyi uzattık.' }] }] },
  { k: 'CUM', name: 'Ön Kol & Core', focus: 'Kavrama · Stabilite',
    intro: 'Get-up ve ön kol için ideal gün. Kontrollü çalış.',
    blocks: [
      { t: 'Stabilite', ex: [
        { n: 'Turkish Get-up', s: 3, r: '3 / kol', rest: 60, kg: 1, tip: 'Gözün hep kettlebell’de. Her aşamada dur, yavaş in.' },
        { n: 'Bottoms-up Carry', s: 3, r: '30 m / kol', rest: 45, kg: 1, tip: 'Kettlebell ters, rack hizasında. Kavrama ve omuz stabilitesi.' },
        { n: 'Dead Bug (KB tutarak)', s: 3, r: '10 / taraf', rest: 45, kg: 1, tip: 'Kettlebell göğüs üstünde düz kollarla. Bel yere yapışık.' }] },
      { t: 'Ön kol devresi', ex: [
        { n: 'Wrist Curl', s: 3, r: '15', rest: 30, kg: 1, tip: 'Ön kol dize dayalı. Ağır gelirse sapı değil gövdeyi tut, kaldıraç kısalır.' },
        { n: 'Reverse Wrist Curl', s: 3, r: '10-12', rest: 30, kg: 1, tip: 'Avuç aşağı, yavaş. Ağır gelirse iki elle yap.' },
        { n: 'Hammer Curl', s: 3, r: '12 / kol', rest: 30, kg: 1, tip: 'Çekiç tutuş, dirsek gövdeye yakın, 3 sn indir.' },
        { n: 'Waiter Walk', s: 3, r: '30 sn / kol', rest: 45, kg: 1, tip: 'Kol yukarı kilitli, omuz paketli, yavaş yürü.' }] }] },
  { k: 'CMT', name: 'Metcon Kompleks', focus: 'Kondisyon · Dayanıklılık',
    intro: "Kettlebell'i yere bırakmadan kompleks turları. Hafif ağırlık burada avantaj.",
    blocks: [
      { t: 'Kompleks · 6 tur', ex: [
        { n: 'Swing → Clean → Press → Squat', s: 6, r: '10/5/5/5', rest: 75, kg: 1, tip: '10 swing, sonra her kolda 5 clean, 5 press, 5 front squat. Kettlebell elden bırakılmaz.' }] },
      { t: 'Bitiriş', ex: [
        { n: 'Kettlebell Snatch', s: 4, r: '10 / kol', rest: 60, kg: 1, tip: 'Kettlebell vücuda yakın yükselir, üstte yumuşakça kola yerleşir.' },
        { n: 'Burpee', s: 3, r: '12', rest: 60, kg: 0, tip: 'Tempoyu koru.' },
        { n: 'Hollow Hold', s: 3, r: '30 sn', rest: 30, kg: 0, tip: 'Bel yerde, kollar ve bacaklar uzak.' }] }] },
  { k: 'PAZ', name: 'Tam Dinlenme', focus: 'Toparlanma', rest: true,
    intro: 'Kas burada büyür. Uyku, protein ve su öncelikli. İstersen hafif yürüyüş.' },
];


/**
 * Üst vücut odaklı program: bacaklar haftada ~4–6 setlik "koruma" düzeyinde tutulur (büyümez),
 * göğüs, sırt, omuz ve kollar 10–20 set aralığına çıkarılır. Swing kısa tutulur: amaç yağ yakımı.
 */
export const PROGRAM_UPPER: WorkoutDay[] = [
  { k: 'PZT', name: 'Göğüs & Omuz (İtiş)', focus: 'Göğüs · Omuz · Triseps',
    intro: 'İtiş günü. Duraklamalı tekrarlar tek kettlebell ile göğüs ve omuza yeterli yükü verir.',
    blocks: [
      { t: 'Süperset A', ex: [
        { n: 'Tek Kol Floor Press', s: 4, r: '12 / kol', rest: 60, kg: 1, tip: 'Dirsek yere değince 1 sn tam dur, sonra it. Diğer el gövdeyi dengeler.' },
        { n: 'Ayak Yüksek Push-up', s: 4, r: 'Max −2', rest: 60, kg: 0, tip: 'Ayaklar sandalyede. Kolay geliyorsa dipte 2 sn bekle.' }] },
      { t: 'Süperset B', ex: [
        { n: 'Tek Kol Overhead Press', s: 4, r: '8 / kol', rest: 60, kg: 1, tip: "Rack'ten başla, karın ve kalça kilitli. Belini büzme." },
        { n: 'Kettlebell Pullover', s: 3, r: '12', rest: 45, kg: 1, tip: 'Sırt üstü, boynuzlardan tut, dirsekler hafif bükük. Göğsü ve kanatları esnetir.' }] },
      { t: 'Bitiriş', ex: [
        { n: 'Overhead Triceps Extension', s: 3, r: '12', rest: 45, kg: 1, tip: 'İki elle boynuzlardan tut, kettlebell başın arkasına insin; dirsekler öne baksın, açılmasın.' }] }] },
  { k: 'SAL', name: 'Sırt & Biseps (Çekiş)', focus: 'Sırt · Biseps · Arka omuz',
    intro: 'Çekiş günü. Geniş bir sırt bel çizgisini daha ince gösterir.',
    blocks: [
      { t: 'Ana hareketler', ex: [
        { n: 'Tek Kol Row', s: 5, r: '15 / kol', rest: 60, kg: 1, tip: 'Tepede 2 sn bekle, 3 sn indir. Dirsek kalçaya doğru.' },
        { n: 'Kettlebell High Pull', s: 4, r: '10 / kol', rest: 60, kg: 1, tip: 'Kalçadan hafif itme al, dirseği yukarı ve geriye çek; kettlebell göğüs hizasında dursun.' }] },
      { t: 'Kol', ex: [
        { n: 'Kettlebell Curl', s: 4, r: '10 / kol', rest: 45, kg: 1, tip: 'Sapın tutamağından tut, dirsek gövdeye yapışık, 3 sn indir. Gövdeyi sallama.' },
        { n: 'Hammer Curl', s: 3, r: '12 / kol', rest: 45, kg: 1, tip: 'Çekiç tutuş, dirsek gövdeye yakın, 3 sn indir.' }] },
      { t: 'Core', ex: [
        { n: 'Plank Pull-through', s: 3, r: '8 / taraf', rest: 45, kg: 1, tip: "Yüksek plank'ta kettlebell'i karşı elle altından çek. Kalça dönmesin." },
        { n: 'Suitcase Carry', s: 3, r: '40 m / kol', rest: 45, kg: 1, tip: 'Tek elde, gövde dik, yan karın sıkı.' }] }] },
  PROGRAM[2], // Aktif dinlenme
  { k: 'PER', name: 'Üst Vücut Güç', focus: 'Clean · Press · Push-up',
    intro: 'Haftanın en yoğun günü; yük omuz, sırt ve göğüste. Swing kısa ve yağ yakımı için.',
    blocks: [
      { t: 'Ana hareketler', ex: [
        { n: 'Tek Kol Clean & Press', s: 5, r: '6 / kol', rest: 75, kg: 1, tip: "Kettlebell önkolun etrafından yumuşak dönsün. Rack'te nefes al, it." },
        { n: 'Clean → Press → Push-up', s: 4, r: '5 / kol', rest: 75, kg: 1, tip: '1 clean, 1 press, kettlebell’i bırak, 1 push-up: bu bir tekrar. Diğer kola geç.' }] },
      { t: 'Kondisyon', ex: [
        { n: 'Swing EMOM', s: 8, r: '12 / dk', rest: 0, kg: 1, tip: '8 dk boyunca her dakika başında 12 iki el swing. Amaç nabzı yükseltmek; bacağı yormaya çalışma.' },
        { n: 'Turkish Get-up', s: 3, r: '2 / kol', rest: 60, kg: 1, tip: 'Gözün hep kettlebell’de. Her aşamada dur, yavaş in.' }] }] },
  { k: 'CUM', name: 'Kollar & Core', focus: 'Biseps · Triseps · Ön kol',
    intro: 'Kol günü. Süperset yaparak kısa sürede yüksek hacim.',
    blocks: [
      { t: 'Süperset', ex: [
        { n: 'Kettlebell Curl', s: 3, r: '10 / kol', rest: 30, kg: 1, tip: 'Dirsek sabit, tepede sık, 3 sn indir.' },
        { n: 'Close-grip Push-up', s: 3, r: 'Max −2', rest: 45, kg: 0, tip: 'Eller omuz genişliğinden dar, dirsekler gövdeye yakın iner. Triseps çalışır.' },
        { n: 'Overhead Triceps Extension', s: 2, r: '12', rest: 45, kg: 1, tip: 'Dirsekler öne baksın, kettlebell başın arkasına kontrollü insin.' }] },
      { t: 'Ön kol & core', ex: [
        { n: 'Hammer Curl', s: 3, r: '12 / kol', rest: 30, kg: 1, tip: 'Çekiç tutuş, dirsek gövdeye yakın, 3 sn indir.' },
        { n: 'Wrist Curl', s: 2, r: '15', rest: 30, kg: 1, tip: 'Ön kol dize dayalı. Ağır gelirse gövdeden tut.' },
        { n: 'Waiter Walk', s: 2, r: '30 sn / kol', rest: 45, kg: 1, tip: 'Kol yukarı kilitli, omuz paketli, yavaş yürü.' },
        { n: 'Dead Bug (KB tutarak)', s: 3, r: '10 / taraf', rest: 45, kg: 1, tip: 'Kettlebell göğüs üstünde düz kollarla. Bel yere yapışık.' }] }] },
  { k: 'CMT', name: 'Kondisyon & Bacak Koruma', focus: 'Kondisyon · Omuz · Koruma',
    intro: 'Yağ yakımı için kondisyon. Bacak sadece koruma düzeyinde: büyütmek değil, diz ve kalça sağlığını korumak için.',
    blocks: [
      { t: 'Kondisyon', ex: [
        { n: 'Kettlebell Snatch', s: 4, r: '8 / kol', rest: 60, kg: 1, tip: 'Kettlebell vücuda yakın yükselir, üstte yumuşakça kola yerleşir.' },
        { n: 'Burpee', s: 3, r: '10', rest: 60, kg: 0, tip: 'Tempoyu koru.' },
        { n: 'Hollow Hold', s: 3, r: '30 sn', rest: 30, kg: 0, tip: 'Bel yerde, kollar ve bacaklar uzak.' }] },
      { t: 'Bacak koruma', ex: [
        { n: 'Goblet Squat (hafif)', s: 2, r: '12', rest: 60, kg: 1, tip: 'Sadece koruma: tempo yok, duraklama yok, tükenişe gitme. Bacak büyütmek için değil, eklem sağlığı için.' }] }] },
  PROGRAM[6], // Tam dinlenme
];

export type Focus = 'balanced' | 'upper' | 'gym';
const DAY_K = ['PZT', 'SAL', 'ÇAR', 'PER', 'CUM', 'CMT', 'PAZ'];
/** Salon programının varsayılan haftası (A Pazartesi, B Perşembe, C Cumartesi) */
export const PROGRAM_GYM: WorkoutDay[] = DAY_K.map((k, i) => ({
  ...(i === 0 ? GYM_SESSIONS.A : i === 3 ? GYM_SESSIONS.B : i === 5 ? GYM_SESSIONS.C : i === 6 ? GYM_REST : GYM_LIGHT), k,
}));
/** Salona gidilemeyen günde aynı seansın tek kettlebell'le evdeki karşılığı */
const withTendon = (d: WorkoutDay): WorkoutDay => ({ ...d, blocks: [...d.blocks!, { t: 'Tendon · diz ve Aşil', dose: true, ex: [TX.evDiz, TX.evAsil] }] });
const GYM_HOME: Record<GymSession, WorkoutDay> = { A: PROGRAM_UPPER[0], B: withTendon(PROGRAM_UPPER[3]), C: withTendon(PROGRAM_UPPER[1]) };
export const PROGRAMS: Record<Focus, WorkoutDay[]> = { balanced: PROGRAM, upper: PROGRAM_UPPER, gym: PROGRAM_GYM };
export const FOCUS_LABEL: Record<Focus, string> = { balanced: 'Dengeli', upper: 'Üst vücut odaklı', gym: 'Salon' };
type FocusData = Pick<Data, 'programFocus'> & Partial<Data>;
export const focusOf = (data?: Pick<Data, 'programFocus'>): Focus => data?.programFocus ?? 'balanced';
/** O tarihte geçerli program: salon programına geçmeden önceki günler eski programla kalır */
export const focusOn = (data: FocusData | undefined, key: string): Focus => {
  const f = focusOf(data);
  return f === 'gym' && data?.gymFrom && key < data.gymFrom ? data.gymPrev ?? 'balanced' : f;
};
export const programOf = (data?: Pick<Data, 'programFocus'>) => PROGRAMS[focusOf(data)];
/** Haftanın yedi günü (düzenleme yapılmamış hâliyle) */
export const programWeek = (data: Data, key: string): WorkoutDay[] => {
  const mon = addDays(key, -programIndex(key));
  return DAY_K.map((_, i) => baseDay(addDays(mon, i), data));
};

/** Tendon çalışmasının eklendiği gün; daha eski günler yapıldıkları hâliyle görünür */
const TENDON_FROM = '2027-01-02';
const TENDON_ADDED = new Set([TX.rotasyon.n, TX.cossack.n, TX.dirsek.n]);
const OLD_LIGHT: Block[] = [{ ...GYM_LIGHT.blocks![0], ex: [GYM_LIGHT.blocks![0].ex[0], { n: 'Kalça ve omuz açma', s: 1, r: '5 dk', rest: 0, kg: 0, met: 2.5, tip: '90/90 kalça geçişi, kedi-deve ve duvarda omuz kaydırma: her birinden 8 tekrar.' }] }];
/** O gün Aşil ve diz çalışması var mı: geçmişte işaretlenen set, bugün ve sonrasında plan */
function legTendonOn(data: Data, key: string): boolean {
  if (!/[BC]$/.test(gymSlotOf(data, key))) return false;
  if (Object.entries(data.workouts?.[key] ?? {}).some(([ek, v]) => v.some(Boolean) && TENDON_LEGS.has(resolveExercise(key, ek)?.n ?? ''))) return true;
  const y = addDays(key, -1);
  return key >= todayKey() && !activeActs(data, key).length && !activeActs(data, addDays(key, 1)).length
    && !legActs(data, y).some((a) => activityDone(data, y, a.id)) && !legTendonOn(data, y);
}

/** Salon programında bir tarihin seansı; set sayısı haftanın dönemine ve tendon dozuna göre */
function gymDay(data: Data, key: string): WorkoutDay {
  const i = programIndex(key);
  const slot = gymSlotOf(data, key);
  const old = key < TENDON_FROM;
  if (slot === 'off') return i === 6 ? { ...GYM_REST, k: DAY_K[i] } : { ...GYM_LIGHT, k: DAY_K[i], kp: 'gL', ...(old ? { blocks: OLD_LIGHT } : {}) };
  const s = slot.slice(-1) as GymSession;
  const home = slot.startsWith('h');
  const ph = gymPhase(data, key);
  const short = !home && isGymShort(data, key);
  const dose = tendonDose(ph.week, ph.light);
  const gap = !old && s !== 'A' && legTendonOn(data, addDays(key, -1));
  const g = home ? GYM_HOME[s] : GYM_SESSIONS[s];
  const blocks = g.blocks!.filter((b) => !old || !b.dose).map((b) => ({
    ...b, ...(!b.dose ? {} : home ? { note: TENDON_HOME } : { note: dose.text, effort: dose.effort }),
    ex: b.ex.filter((x) => !old || !TENDON_ADDED.has(x.n)).map((x) => ({
      ...x, s: x.hold ? doseSets(x.s, dose, short) : home ? x.s : Math.min(x.s, ph.cap),
      ...((short && GYM_SHORT_SKIP.has(x.n)) || (gap && TENDON_LEGS.has(x.n)) ? { skip: true } : {}),
    })),
  }));
  const notes = gap ? { notes: ['Dün de Aşil ve diz çalışması vardı. Tendon iki ağır seans arasında en az 48 saat ister; bugün bu hareketler yok.'] } : {};
  return home
    ? { ...g, k: DAY_K[i], kp: slot, blocks, ...notes, name: `Evde · ${g.name}`, intro: `Salon ${s} yerine evde tek kettlebell'le 30–40 dakika. ${g.intro}` }
    : { ...g, k: DAY_K[i], kp: 'g' + s, blocks, ...notes };
}
/** Blokların ekrandaki sırası (dizin listesi); set anahtarları dizideki sırayla kalır */
export const blockOrder = (p: WorkoutDay): number[] => {
  const at = (i: number) => (p.blocks![i].pre ? -1 : p.blocks![i].pos ?? i);
  return (p.blocks ?? []).map((_, i) => i).sort((a, b) => at(a) - at(b));
};
function baseDay(key: string, data?: FocusData): WorkoutDay {
  const f = focusOn(data, key);
  if (f === 'gym') return gymDay(data as Data, key);
  const d = PROGRAMS[f][programIndex(key)];
  return { ...d, kp: f === 'upper' ? 'u' : '' };
}

const VIDEO: Record<string, string> = {
  'Tempolu Goblet Squat': 'kettlebell goblet squat tempo', 'Tek Bacak RDL': 'kettlebell single leg RDL',
  'Bulgarian Split Squat': 'kettlebell goblet bulgarian split squat', 'Tek Kol Swing': 'one arm kettlebell swing',
  'Cossack Squat': 'kettlebell cossack squat', 'Tek Bacak Glute Bridge': 'single leg glute bridge kettlebell',
  'Tek Kol Floor Press': 'single arm kettlebell floor press', 'Tek Kol Row': 'single arm kettlebell row',
  'Tek Kol Overhead Press': 'single arm kettlebell overhead press', 'Ayak Yüksek Push-up': 'decline push up form',
  'Plank Pull-through': 'kettlebell plank pull through', 'Kettlebell Pullover': 'kettlebell pullover',
  'Kettlebell Halo': 'kettlebell halo', '90/90 Kalça Geçişi': '90 90 hip switch', 'Goblet Squat Bekleme': 'goblet squat hold mobility',
  'Cat-Cow + Thread the Needle': 'cat cow thread the needle', 'Tek Kol Clean & Press': 'kettlebell clean and press',
  'Goblet Thruster': 'kettlebell goblet thruster', 'Swing EMOM': 'kettlebell swing form', 'Suitcase Carry': 'kettlebell suitcase carry',
  'Turkish Get-up': 'kettlebell turkish get up', 'Bottoms-up Carry': 'kettlebell bottoms up carry',
  'Dead Bug (KB tutarak)': 'kettlebell dead bug', 'Wrist Curl': 'kettlebell wrist curl', 'Reverse Wrist Curl': 'kettlebell reverse wrist curl',
  'Hammer Curl': 'kettlebell hammer curl', 'Waiter Walk': 'kettlebell waiter walk',
  'Swing → Clean → Press → Squat': 'kettlebell complex swing clean press squat', 'Kettlebell Snatch': 'kettlebell snatch',
  'Burpee': 'burpee proper form', 'Hollow Hold': 'hollow body hold',
  'Overhead Triceps Extension': 'kettlebell overhead triceps extension', 'Kettlebell High Pull': 'kettlebell high pull',
  'Kettlebell Curl': 'kettlebell bicep curl', 'Close-grip Push-up': 'close grip push up',
  'Clean → Press → Push-up': 'kettlebell clean press push up complex', 'Goblet Squat (hafif)': 'kettlebell goblet squat form',
  'Baldır esnetme': 'calf stretch wall soleus', 'Kalça fleksör esnetme': 'hip flexor stretch half kneeling', 'Ayak bileği mobilitesi': 'ankle mobility knee to wall',
  'Hafif koşu ve yan adım': 'basketball dynamic warm up', 'Bacak sallama': 'leg swings warm up', 'Rotasyonlu hamle (lunge)': 'lunge with rotation warm up',
  'Kol çevirme ve omuz açma': 'arm circles shoulder warm up', 'Hafif sıçrama (pogo)': 'pogo jumps warm up',
  'Dış Rotasyon Bekleme': 'cable external rotation isometric hold shoulder',
};

/** Hareketin videodaki anı; yoksa YouTube aramasının adresi */
export function videoUrl(name: string): string {
  if (CLIPS[name]) return CLIPS[name];
  const g = gymVideoQuery(name);
  if (g) return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(g);
  const q = VIDEO[name];
  return q ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q + ' #shorts') : '';
}

export const PROGRESSION_NOTES = [
  'Ağırlık sabit olduğu için ilerleme sırası: önce tekrar ekle (+2), sonra tempoyu yavaşlat, sonra dinlenmeyi 15 sn kısalt.',
  'Tempolu goblet squat 4×15 ve tek kol row 4×20 kolaylaşınca alt vücut ve çekiş için 16-20 kg ikinci bir kettlebell mantıklı olur.',
  'Her antrenmana 5-7 dk ısınmayla başla: halo, hip hinge, hafif swing, kol çevirme.',
  '4. haftada hacmi %30 düşür (deload), sonra yeni döngüye geç.',
];

/** Tarihin programdaki günü (Pazartesi = 0) */
export const programIndex = (key: string) => (keyToDate(key).getDay() + 6) % 7;
/** Tarihe denk gelen program günü; veri verilirse program odağı, aktiviteler ve seçilen alternatiflere göre düzenlenir */
export function programFor(key: string, data?: FocusData): WorkoutDay {
  const base = baseDay(key, data);
  const any = !!data && (!!data.activities?.length || Object.keys(data.extraActivities ?? {}).length > 0);
  const day = quietTendon(any ? adjustForActivities(data as Data, key, base) : base);
  return data && day.kp?.startsWith('g') ? applySwaps(data, day) : day;
}
/** Aşil ve diz çalışması o gün çıktıysa (basketbol, 48 saat) başlıktaki açıklama da ondan söz etmez */
const quietTendon = (p: WorkoutDay): WorkoutDay => {
  const own = (p.blocks ?? []).filter((b) => b.dose);
  return p.kp?.startsWith('g') && own.length && own.every((b) => b.ex.every((x) => x.skip))
    ? { ...p, focus: p.focus.replace('Tendon · ', ''), intro: 'Aşil ve diz tendonu bugün dinleniyor. Kalan hareketleri kontrollü yap.' } : p;
};
/**
 * Set anahtarı. Önek hangi programın hareketi olduğunu söyler (üst vücut "u", salon "gA", evde "hA"); böylece program
 * değişince ya da salon günü kayınca eski kayıtlar karışmaz. Gün verilirse önek günden alınır.
 */
export const exKey = (bi: number, ei: number, data?: Pick<Data, 'programFocus'>, day?: WorkoutDay) => `${day?.kp ?? (focusOf(data) === 'upper' ? 'u' : '')}${bi}-${ei}`;
/** Ekranda bu hareketten hemen sonra gelen, bitmemiş bekleme hareketi */
export function nextHold(data: Data, key: string, ek: string): { x: Exercise; ek: string } | null {
  const p = programFor(key, data);
  const list = blockOrder(p).flatMap((bi) => p.blocks![bi].ex.map((x, ei) => ({ x, ek: exKey(bi, ei, data, p) }))).filter((e) => !e.x.skip);
  const n = list[list.findIndex((e) => e.ek === ek) + 1];
  return n?.x.hold && (data.workouts?.[key]?.[n.ek] ?? []).filter(Boolean).length < n.x.s ? n : null;
}

/** Saklanan bir set anahtarının hangi harekete ait olduğunu bulur */
export function resolveExercise(key: string, ek: string): Exercise | undefined {
  const m = /^(u|[gh][ABC]|gL)?(\d+)-(\d+)$/.exec(ek);
  if (!m) return undefined;
  const [, pre, bi, ei] = m;
  const day = !pre ? PROGRAM[programIndex(key)] : pre === 'u' ? PROGRAM_UPPER[programIndex(key)] : pre === 'gL' ? GYM_LIGHT
    : pre[0] === 'g' ? GYM_SESSIONS[pre[1] as GymSession] : GYM_HOME[pre[1] as GymSession];
  return day.blocks?.[Number(bi)]?.ex[Number(ei)];
}

/** Ağır antrenman günü mü (dinlenme ve aktif dinlenme hariç) */
export const isTrainingDay = (key: string, data?: Pick<Data, 'programFocus'>) => {
  const p = programFor(key, data);
  return !p.rest && !p.light;
};

export function dayProgress(data: Data, key: string) {
  const p = programFor(key, data);
  const sets = data.workouts?.[key] ?? {};
  let total = 0, done = 0;
  (p.blocks ?? []).forEach((b, bi) => b.ex.forEach((x, ei) => {
    if (x.skip) return;
    total += x.s;
    done += Math.min(x.s, (sets[exKey(bi, ei, data, p)] ?? []).filter(Boolean).length);
  }));
  return { total, done, ratio: total ? done / total : 0 };
}


/* ===================== Dış aktiviteler (basketbol vb.) ===================== */
export interface ActivityType {
  label: string;
  icon: string;
  /** Compendium of Physical Activities MET değeri */
  met: number;
  /** Bacakları ve sıçramayı yoğun kullanıyor mu (önceki/sonraki gün düzenlemesi için) */
  legLoad: boolean;
  /** Kol/el becerisi gerektiriyor mu (şut, top kontrolü): öncesinde kavrama ve triseps yorulmamalı */
  upperSkill: boolean;
  /** Kas haritasına katkı (yaklaşık etkili set) */
  muscles: Record<string, number>;
}

export const ACTIVITY_TYPES: Record<Activity['type'], ActivityType> = {
  basketball: { label: 'Basketbol', icon: '🏀', met: 6.5, legLoad: true, upperSkill: true, muscles: { calves: 2, quads: 1, hamstrings: 1, glutes: 1 } },
  gym: { label: 'Salon', icon: '🏋️', met: 5, legLoad: true, upperSkill: false, muscles: { quads: 3, hamstrings: 3, glutes: 3, chest: 3, upperback: 6, shoulders: 3, biceps: 1.5, triceps: 1.5, lowerback: 2, abs: 2 } },
  football: { label: 'Futbol', icon: '⚽', met: 7, legLoad: true, upperSkill: false, muscles: { calves: 1.5, quads: 1.5, hamstrings: 1.5, adductors: 1 } },
  running: { label: 'Koşu', icon: '🏃', met: 8.3, legLoad: true, upperSkill: false, muscles: { calves: 2, quads: 1, hamstrings: 1 } },
  cycling: { label: 'Bisiklet', icon: '🚴', met: 6.8, legLoad: true, upperSkill: false, muscles: { quads: 2, glutes: 1, calves: 1 } },
  swimming: { label: 'Yüzme', icon: '🏊', met: 6, legLoad: false, upperSkill: false, muscles: { upperback: 2, shoulders: 2, chest: 1, triceps: 1 } },
  walking: { label: 'Yürüyüş', icon: '🚶', met: 4.3, legLoad: false, upperSkill: false, muscles: {} },
  other: { label: 'Diğer', icon: '⭐', met: 5, legLoad: false, upperSkill: false, muscles: {} },
};

/** O güne planlanmış (haftalık tekrarlı) ve yalnızca o güne eklenmiş aktiviteler */
export function activitiesOn(data: Partial<Pick<Data, 'activities' | 'extraActivities'>>, key: string): Activity[] {
  const idx = programIndex(key);
  return [...(data.activities ?? []).filter((a) => a.day === idx), ...(data.extraActivities?.[key] ?? [])];
}
/** Bu aktivite yalnızca o güne mi eklendi (haftalık tekrar değil) */
export const isDayActivity = (data: Pick<Data, 'extraActivities'>, key: string, id: string) => !!data.extraActivities?.[key]?.some((a) => a.id === id);

/**
 * Bir güne tek seferlik aktivite ekler ("bugün salona gittim"). Bugün ya da geçmiş bir günse
 * "gittim" olarak işaretlenir; gelecek gün için planlı olarak eklenir.
 */
export function addDayActivity(data: Data, key: string, type: Activity['type'], minutes: number, name?: string, gym?: 'A' | 'B' | 'free'): Data {
  if (type === 'gym' && gym !== 'free' && focusOn(data, key) === 'gym') return setGymSlot(data, key, nextGymSession(data, key));
  const a: Activity = { id: 'x-' + uid(), name: (name ?? '').trim() || ACTIVITY_TYPES[type].label + (type === 'gym' ? ' antrenmanı' : ''), type, day: programIndex(key), minutes: Math.max(10, Math.min(300, Math.round(minutes) || 60)) };
  let next: Data = { ...data, extraActivities: { ...(data.extraActivities ?? {}), [key]: [...(data.extraActivities?.[key] ?? []), a] } };
  if (key <= todayKey()) next = setActivity(next, key, a.id, true);
  if (type === 'gym' && gym) next = setGymProgram(next, key, a.id, gym);
  return next;
}
/** Güne eklenen aktiviteyi siler */
export function removeDayActivity(data: Data, key: string, id: string): Data {
  const list = (data.extraActivities?.[key] ?? []).filter((a) => a.id !== id);
  const extra = { ...(data.extraActivities ?? {}) };
  if (list.length) extra[key] = list; else delete extra[key];
  const next = setActivity({ ...data, extraActivities: extra }, key, id, undefined);
  const gl = { ...(next.gymLog?.[key] ?? {}) };
  delete gl[id];
  return { ...next, gymLog: { ...(next.gymLog ?? {}), [key]: gl } };
}

/* ---------- Salon programları (önceki diyet planı uygulamasından) ---------- */
export interface GymProgram { label: string; note: string; blocks: [string, string[]][] }
export const GYM_PROGRAMS: Record<'A' | 'B', GymProgram> = {
  A: {
    label: 'Salon A · Full body',
    note: 'Kuvveti korumak kalori açığında kas kaybını önler. Her hafta ağırlık ya da tekrar artır; son sette 1–2 tekrar yedekte kalsın.',
    blocks: [
      ['Isınma', ['5 dk bisiklet/yürüyüş', 'Kalça-omuz mobilite 5 dk', 'Squat ile 2 hafif ısınma seti']],
      ['Ana', ['Back squat 4×6–8', 'Bench press 4×6–8', 'Barbell row 3×8–10', 'Romanian deadlift 3×8–10', 'Dumbbell shoulder press 3×10', 'Plank 3×45 sn']],
      ['Bitiriş', ['10 dk eğimli yürüyüş (eğim %8–10, 5–5,5 km/s)']],
    ],
  },
  B: {
    label: 'Salon B · Full body',
    note: 'Basketbol gününden bir önceki gün ağır bacak yapma; o hafta B gününü basketboldan uzak bir güne koy.',
    blocks: [
      ['Isınma', ['5 dk kürek/bisiklet', 'Dinamik esneme 5 dk']],
      ['Ana', ['Trap bar / konvansiyonel deadlift 3×5', 'Incline dumbbell press 3×8–10', 'Barfiks veya lat pulldown 4×8', 'Bulgarian split squat 3×10/bacak', 'Face pull 3×15', 'Hanging knee raise 3×12']],
      ['Bitiriş', ['10 dk eğimli yürüyüş']],
    ],
  },
};
/** O gün salonda hangi program yapıldı/yapılacak (seçilmediyse haftanın ilk salonu A, sonrakiler sırayla) */
export function gymProgramOf(data: Data, key: string, id: string): 'A' | 'B' | 'free' {
  const chosen = data.gymLog?.[key]?.[id];
  if (chosen) return chosen;
  const monday = addDays(key, -programIndex(key));
  let n = 0;
  for (let k = monday; k < key; k = addDays(k, 1)) {
    n += activitiesOn(data, k).filter((a) => a.type === 'gym' && !activitySkipped(data, k, a.id)).length;
  }
  return n % 2 === 0 ? 'A' : 'B';
}
export function setGymProgram(data: Data, key: string, id: string, v: 'A' | 'B' | 'free'): Data {
  return { ...data, gymLog: { ...(data.gymLog ?? {}), [key]: { ...(data.gymLog?.[key] ?? {}), [id]: v } } };
}
/**
 * Aktivite durumu: true = gitti (tik), false = gitmedi / gitmeyecek, undefined = planlı (gidileceği varsayılır).
 * Program, planlı ya da yapılmış aktiviteye göre düzenlenir; "gitmedim" seçilirse düzenleme kalkar.
 */
export const activityState = (data: Pick<Data, 'activityLog'>, key: string, id: string): boolean | undefined => data.activityLog?.[key]?.[id];
export const activityDone = (data: Pick<Data, 'activityLog'>, key: string, id: string) => activityState(data, key, id) === true;
export const activitySkipped = (data: Pick<Data, 'activityLog'>, key: string, id: string) => activityState(data, key, id) === false;

function setActivity(data: Data, key: string, id: string, value: boolean | undefined): Data {
  const day = { ...(data.activityLog?.[key] ?? {}) };
  if (value === undefined) delete day[id];
  else day[id] = value;
  return { ...data, activityLog: { ...(data.activityLog ?? {}), [key]: day } };
}
/** "Gittim" kutusu: işaretle / kaldır */
export const toggleActivity = (data: Data, key: string, id: string) => setActivity(data, key, id, activityDone(data, key, id) ? undefined : true);
/** "Gitmedim / gitmeyeceğim": program normale döner; tekrar basılınca plana geri döner */
export const toggleActivitySkip = (data: Data, key: string, id: string) => setActivity(data, key, id, activitySkipped(data, key, id) ? undefined : false);

/** O gün yapılan (tiklenen) aktiviteler */
export const doneActivities = (data: Data, key: string) => activitiesOn(data, key).filter((a) => activityDone(data, key, a.id));

/** Aktivitelerde yakılan tahmini kalori */
export function activityKcal(data: Data, key: string): number {
  return Math.round(doneActivities(data, key)
    .reduce((s, a) => s + (ACTIVITY_TYPES[a.type].met * 3.5 * data.profile.weight / 200) * a.minutes, 0));
}

/** Bacak ağırlıklı hareketler (squat, RDL, köprü, thruster) */
const LEG_PRIMARY = new Set([
  'Tempolu Goblet Squat', 'Tek Bacak RDL', 'Bulgarian Split Squat', 'Cossack Squat', 'Tek Bacak Glute Bridge',
  'Goblet Thruster', 'Goblet Squat (hafif)', 'Goblet Squat Bekleme', ...GYM_LEGS, ...TENDON_LEGS,
]);
/** Sıçramalı / patlayıcı, bacakları yoran hareketler */
const BALLISTIC = new Set(['Tek Kol Swing', 'Swing EMOM', 'Swing → Clean → Press → Squat', 'Kettlebell Snatch', 'Burpee']);
/** Kavrama ve ön kolu yoran hareketler (top kontrolü, şut bileği) */
const GRIP = new Set(['Wrist Curl', 'Reverse Wrist Curl', 'Hammer Curl', 'Waiter Walk', 'Suitcase Carry', 'Bottoms-up Carry', 'Kettlebell Curl', TX.dirsek.n, ...GYM_ARMS.filter((n) => n.includes('Curl'))]);
/** Dirsek açan kasları (triseps) yoran hareketler: şutun ana kası */
const TRICEPS = new Set(['Overhead Triceps Extension', 'Close-grip Push-up', 'Ayak Yüksek Push-up', 'Tek Kol Floor Press', ...GYM_ARMS.filter((n) => n.includes('Triceps'))]);

const RECOVERY_BLOCK: Block = {
  t: 'Basketbol sonrası toparlanma',
  ex: [
    { n: 'Baldır esnetme', s: 2, r: '45 sn / bacak', rest: 15, kg: 0, tip: 'Duvara yaslan, arka bacak düz, topuk yerde. Ardından dizi hafif bükerek tekrarla (soleus).' },
    { n: 'Ayak bileği mobilitesi', s: 2, r: '10 / yön', rest: 15, kg: 0, tip: 'Ayak bileğini iki yöne yavaş çevir, sonra dizi parmak ucuna doğru it (diz-duvar testi).' },
    { n: 'Kalça fleksör esnetme', s: 2, r: '45 sn / taraf', rest: 15, kg: 0, tip: 'Yarım diz çök, kalçayı sık ve öne it; beli büzme.' },
  ],
};

/** Basketbol öncesi 10 dk dinamik ısınma (yorgunluk yapmaz, isabeti ve sıçramayı destekler) */
const WARMUP_BLOCK: Block = {
  t: 'Basketbol öncesi ısınma · 10 dk',
  pre: true,
  ex: [
    { n: 'Hafif koşu ve yan adım', s: 1, r: '3 dk', rest: 0, kg: 0, tip: 'Konuşabileceğin tempoda başla, son dakika yan adım ve geri geri koşu.' },
    { n: 'Bacak sallama', s: 1, r: '10 / yön / bacak', rest: 0, kg: 0, tip: 'Önden arkaya ve yandan yana, kontrollü; kalçayı açar.' },
    { n: 'Rotasyonlu hamle (lunge)', s: 1, r: '6 / taraf', rest: 0, kg: 0, tip: 'Hamle yap, gövdeyi öndeki bacağa doğru çevir. Ağırlık yok.' },
    { n: 'Kol çevirme ve omuz açma', s: 1, r: '10 / yön', rest: 0, kg: 0, tip: 'Küçük daireden büyüğe; sonra kolları göğüs önünde aç-kapa.' },
    { n: 'Hafif sıçrama (pogo)', s: 1, r: '2 × 10', rest: 20, kg: 0, tip: 'Ayak bileğinden, yere az temas ederek. Yormadan kas-tendonu hazırlar.' },
  ],
};

/** Bacağı yoran aktiviteler; salon programındaki "salon" aktivitesi programın kendisi sayılır */
const legActs = (data: Data, key: string) => activitiesOn(data, key).filter((a) => ACTIVITY_TYPES[a.type].legLoad && !(a.type === 'gym' && focusOn(data, key) === 'gym'));
/** Planlı ya da yapılmış ("gitmedim" denmemiş) aktiviteler */
const activeActs = (data: Data, key: string) => legActs(data, key).filter((a) => !activitySkipped(data, key, a.id));

/**
 * Aktiviteye göre günü düzenler (bilimsel dayanak: yorgunluk şut isabetini ve sıçramayı düşürür,
 * kas hasarı sprint/yön değiştirmeyi 48 saate kadar etkiler). Hareketler silinmez, "skip" ile
 * işaretlenir ya da seti azaltılır; saklanan set anahtarları (blok-hareket) değişmez.
 * - Önceki gün (plana göre): bacak yarıya, sıçrama yok; basketbolsa triseps/kavrama -1 set, tükenişe gitme.
 * - Aktivite günü (plana göre): kettlebell sadece aktiviteden SONRA ve isteğe bağlı; bacak, sıçrama,
 *   kavrama ve triseps hareketleri yok; başta 10 dk ısınma.
 * - Sonraki gün (gittiysen): bacak/sıçrama yok, toparlanma hareketleri eklenir.
 * - Hafta içinde gidildiyse: üst vücut programındaki "bacak koruma" squat'ı atlanır.
 * - Salon programında bacak, Aşil ve diz çalışması önceki gün, aktivite günü ve ertesi gün tamamen çıkar.
 * - "Gitmedim" seçilirse o aktivite için hiçbir düzenleme yapılmaz.
 */
export function adjustForActivities(data: Data, key: string, base: WorkoutDay): WorkoutDay {
  const tomorrow = activeActs(data, addDays(key, 1));
  const today = activeActs(data, key);
  const yesterdayKey = addDays(key, -1);
  const yesterday = legActs(data, yesterdayKey).filter((a) => activityDone(data, yesterdayKey, a.id));
  const monday = addDays(key, -programIndex(key));
  let doneThisWeek = false;
  for (let k = monday; k < key; k = addDays(k, 1)) if (legActs(data, k).some((a) => activityDone(data, k, a.id))) doneThisWeek = true;
  if (!tomorrow.length && !today.length && !yesterday.length && !doneThisWeek) return base;

  const day: WorkoutDay = JSON.parse(JSON.stringify(base));
  const notes: string[] = [];
  const name = (list: Activity[]) => list.map((a) => a.name.toLocaleLowerCase('tr-TR')).join(', ');
  const skill = (list: Activity[]) => list.some((a) => ACTIVITY_TYPES[a.type].upperSkill);
  const each = (fn: (x: Exercise) => void) => (day.blocks ?? []).forEach((b) => b.ex.forEach(fn));

  if (today.length) {
    const sk = skill(today);
    const own = base.kp?.startsWith('g') ? 'salon antrenmanını' : "kettlebell'i";
    if (day.light) {
      // Hafif gün: yürüyüşe gerek yok, aktivitenin kendisi yeter
      if (sk) each((x) => { x.skip = true; });
    } else if (day.blocks) {
      each((x) => {
        if (LEG_PRIMARY.has(x.n) || BALLISTIC.has(x.n) || (sk && (GRIP.has(x.n) || TRICEPS.has(x.n)))) x.skip = true;
        else if (x.s > 1) x.s = Math.max(2, x.s - 1);
      });
      day.optional = true;
    }
    if (sk) (day.blocks ??= []).push(JSON.parse(JSON.stringify(WARMUP_BLOCK)));
    const title = today.map((a) => a.name).join(', ');
    if (day.light && sk) Object.assign(day, { name: title, focus: 'Aktivite günü', intro: 'Bugünün antrenmanı bu. Ek yürüyüş ya da ağırlık gerekmez.' });
    notes.push(day.rest || (day.light && sk)
      ? `${title} günü: öncesinde 10 dk ısın, sonrasında dinlen.`
      : sk
        ? `${title} günü: ${own} sadece bu aktiviteden SONRA yap ya da hiç yapma. Öncesinde yaparsan kol, el ve bacak yorgunluğu şut isabetini ve sıçramanı düşürür. Kavrama, ön kol ve triseps hareketleri bu yüzden çıkarıldı; başa 10 dk ısınma eklendi.`
        : `${title} günü: asıl antrenmanın bu. Program bugün isteğe bağlı; yapacaksan hafif tut. Bacak ve sıçramalı hareketler çıkarıldı, kalan hareketlerden birer set düşüldü.`);
  } else if (yesterday.length && day.blocks && !day.rest) {
    let tendon = false;
    each((x) => { if (LEG_PRIMARY.has(x.n) || BALLISTIC.has(x.n)) { x.skip = true; tendon ||= TENDON_LEGS.has(x.n); } });
    // Yürüyüş gününde kalça önü zaten açılıyor: aynı esnetme ikinci kez yazılmaz
    const dup = day.blocks.some((b) => b.ex.some((x) => x.n === TX.havlu.n));
    day.blocks.push(JSON.parse(JSON.stringify({ ...RECOVERY_BLOCK, ex: dup ? RECOVERY_BLOCK.ex.slice(0, 2) : RECOVERY_BLOCK.ex })));
    notes.push(`Bir önceki gün ${name(yesterday)} yapıldı: ${tendon ? 'bacak, Aşil ve diz çalışması' : 'bacak ve sıçrama hareketleri'} çıkarıldı, toparlanma hareketleri eklendi.`);
  } else if (tomorrow.length && day.blocks && !day.rest) {
    const sk = skill(tomorrow);
    const gym = base.kp?.startsWith('g');
    let legChanged = false, legOut = false, armChanged = false;
    each((x) => {
      if (TENDON_LEGS.has(x.n) || (gym && LEG_PRIMARY.has(x.n))) { x.skip = true; legOut = true; }
      else if (sk && x.n === TX.dirsek.n) x.skip = true;
      else if (BALLISTIC.has(x.n)) { x.skip = true; legChanged = true; }
      else if (LEG_PRIMARY.has(x.n)) { x.s = Math.max(2, Math.ceil(x.s / 2)); legChanged = true; }
      else if (sk && (GRIP.has(x.n) || TRICEPS.has(x.n)) && x.s > 2) { x.s -= 1; armChanged = true; }
    });
    const parts: string[] = [];
    if (legOut) parts.push('bacak, Aşil ve diz çalışması çıkarıldı');
    if (legChanged) parts.push('bacak hacmi azaltıldı, sıçramalı hareketler çıkarıldı');
    if (armChanged) parts.push('triseps ve kavrama hareketlerinden birer set düşüldü');
    notes.push(`Ertesi gün ${name(tomorrow)} var: ${parts.length ? parts.join('; ') : 'bu günün programı zaten bacakları yormuyor'}.`
      + ' Hiçbir sette tükenişe gitme, 2–3 tekrar yedek bırak: kas ağrısı 24–48 saat performansı düşürür.');
  }
  if (doneThisWeek && focusOf(data) === 'upper') {
    let changed = false;
    each((x) => { if (x.n === 'Goblet Squat (hafif)' && !x.skip) { x.skip = true; changed = true; } });
    if (changed) notes.push('Bu hafta yaptığın aktivite (basketbol, salon vb.) bacaklarını yeterince çalıştırdı: bacak koruma squat’ı atlandı.');
  }
  if (!notes.length) return base;
  day.notes = [...(base.notes ?? []), ...notes];
  return day;
}

/** Haftanın tendon setleri: yapılan ve planlanan (basketbol ya da 48 saat kuralıyla çıkanlar sayılmaz) */
export function tendonWeek(data: Data, key: string): { id: Tendon; label: string; done: number; total: number }[] {
  const mon = addDays(key, -programIndex(key));
  const out = (Object.keys(TENDONS) as Tendon[]).map((id) => ({ id, label: TENDONS[id], done: 0, total: 0 }));
  for (let i = 0; i < 7; i++) {
    const k = addDays(mon, i);
    const p = programFor(k, data);
    (p.blocks ?? []).forEach((b, bi) => b.ex.forEach((x, ei) => {
      const o = !x.skip && out.find((t) => t.id === x.tendon);
      if (!o) return;
      o.total += x.s;
      o.done += Math.min(x.s, (data.workouts?.[k]?.[exKey(bi, ei, data, p)] ?? []).filter(Boolean).length);
    }));
  }
  return out.filter((t) => t.total);
}

/** Haftanın (Pazartesi–Pazar) set ilerlemesi */
export function weekProgress(data: Data, key: string) {
  const monday = addDays(key, -programIndex(key));
  let total = 0, done = 0, sessions = 0, activityPlanned = 0, activityDoneCount = 0;
  for (let i = 0; i < 7; i++) {
    const k = addDays(monday, i);
    const d = dayProgress(data, k);
    total += d.total;
    done += d.done;
    if (isTrainingDay(k, data) && d.ratio >= 0.5) sessions++;
    activityPlanned += activitiesOn(data, k).length;
    activityDoneCount += activitiesOn(data, k).filter((a) => activityDone(data, k, a.id)).length;
  }
  return {
    total, done, ratio: total ? done / total : 0, sessions, planned: programWeek(data, key).filter((p) => !p.rest && !p.light).length, monday,
    activityPlanned, activityDone: activityDoneCount,
  };
}

export function toggleSet(data: Data, key: string, ek: string, si: number): Data {
  const day = { ...(data.workouts?.[key] ?? {}) };
  const arr = [...(day[ek] ?? [])];
  arr[si] = !arr[si];
  day[ek] = arr;
  return { ...data, workouts: { ...(data.workouts ?? {}), [key]: day } };
}

export function resetWorkoutDay(data: Data, key: string): Data {
  const workouts = { ...(data.workouts ?? {}) };
  delete workouts[key];
  const lifts = { ...(data.lifts ?? {}) };
  delete lifts[key];
  return { ...data, workouts, ...(data.lifts ? { lifts } : {}) };
}

/** Salon hareketinde set işaretler; kilo henüz yazılmadıysa önerilen kilo ve tekrar kaydedilir (elle düzeltilebilir) */
export function toggleLiftSet(data: Data, key: string, ek: string, si: number, x: Exercise): Data {
  const next = toggleSet(data, key, ek, si);
  const any = (next.workouts?.[key]?.[ek] ?? []).some(Boolean);
  if (!x.lift) return next;
  if (!any) return logLift(next, key, ek, null);
  if (next.lifts?.[key]?.[ek]) return next;
  const g = suggestLift(data, x.n, x.lift, key);
  return g.kg == null ? next : logLift(next, key, ek, { n: x.n, kg: g.kg, r: g.r });
}
/** "Hepsini yaptım": günün atlanmayan bütün setlerini işaretler */
export function completeDay(data: Data, key: string): Data {
  const p = programFor(key, data);
  let next = data;
  (p.blocks ?? []).forEach((b, bi) => b.ex.forEach((x, ei) => {
    if (x.skip) return;
    const ek = exKey(bi, ei, data, p);
    for (let si = 0; si < x.s; si++) if (!next.workouts?.[key]?.[ek]?.[si]) next = toggleLiftSet(next, key, ek, si, x);
  }));
  return next;
}
/** Günün tahmini süresi (dk) */
export const dayMinutes = (p: WorkoutDay) => Math.round((p.blocks ?? []).flatMap((b) => b.ex).filter((x) => !x.skip)
  .reduce((a, x) => a + (x.s === 1 && x.r.includes('dk') ? parseInt(x.r, 10) || 0 : x.s * (workMinutes(x) + x.rest / 60)), 0) / 5) * 5;

/** Salon setinin MET değeri (Compendium: ağırlık çalışması, yoğun ≈ 6) */
const LIFT_MET = 6;
/** Bir setin yaktığı (dinlenmesiyle): süreli bekleme kendi MET değeriyle, diğerleri türüne göre */
const setKcal = (x: Exercise, perMin: (met: number) => number) => perMin(x.met ?? (x.lift ? LIFT_MET : x.kg ? 9.8 : 8)) * workMinutes(x) + perMin(2.5) * (x.rest / 60);
/**
 * Yakılan kalori tahmini: kettlebell çalışması ~9,8 MET (Compendium of Physical Activities),
 * set başına ~45 sn iş + programdaki dinlenme (~2,5 MET). Bilgi amaçlıdır; günlük hedef zaten aktivite katsayısını içerir.
 */
export function burnedKcal(data: Data, key: string): number {
  const sets = data.workouts?.[key] ?? {};
  const kg = data.profile.weight;
  const perMin = (met: number) => (met * 3.5 * kg) / 200;
  let kcal = 0;
  for (const [ek, arr] of Object.entries(sets)) {
    const x = resolveExercise(key, ek);
    const n = arr.filter(Boolean).length;
    if (!x || !n) continue;
    if (x.r.includes('dk') && x.s === 1) {
      kcal += perMin(x.met ?? 3.5) * (parseInt(x.r, 10) || 30); // yürüyüş
      continue;
    }
    kcal += n * setKcal(x, perMin);
  }
  return Math.round(kcal);
}

/** Programdaki tüm (atlanmayan) setler yapılırsa yakılacak tahmini kalori */
export function plannedBurn(data: Data, key: string): number {
  const p = programFor(key, data);
  if (p.rest || !p.blocks) return 0;
  const perMin = (met: number) => (met * 3.5 * data.profile.weight) / 200;
  let kcal = 0;
  for (const b of p.blocks) for (const x of b.ex) {
    if (x.skip || b.pre) continue;
    if (x.r.includes('dk') && x.s === 1) { kcal += perMin(x.met ?? 3.5) * (parseInt(x.r, 10) || 30); continue; }
    kcal += x.s * setKcal(x, perMin);
  }
  return Math.round(kcal);
}

/**
 * Antrenman günü hedef artışı. Kilo verirken yakılanın tamamını geri yemek açığı siler; yarısını yemek
 * toparlanmayı ve performansı korur. Kalori: yakılan tahmini kalorinin %50'si (150–450 kcal arası).
 * Protein: kilo başına +0,25 g (en fazla 30 g); ek kalorinin geri kalanı karbonhidrata.
 * Bugün ve gelecek günlerde planlanan antrenman, geçmiş günlerde yalnızca yapılan sayılır.
 */
export function trainingBoost(data: Data, key: string): { kcal: number; p: number; c: number; reasons: string[] } {
  const none = { kcal: 0, p: 0, c: 0, reasons: [] as string[] };
  if (data.trainingBoost === false) return none;
  const past = key < todayKey();
  const perMin = (met: number) => (met * 3.5 * data.profile.weight) / 200;
  let burn = 0;
  let own = false;
  const reasons: string[] = [];
  const prog = programFor(key, data);
  if (!prog.rest && !prog.light) {
    const done = burnedKcal(data, key);
    const kb = past || prog.optional ? done : Math.max(done, plannedBurn(data, key));
    if (kb > 0) { burn += kb; own = prog.kp?.[0] === 'g' || prog.kp?.[0] === 'h'; reasons.push(`${prog.kp?.[0] === 'g' ? 'salon' : 'kettlebell'} ~${kb} kcal`); }
  }
  for (const a of activitiesOn(data, key)) {
    if (own && a.type === 'gym') continue; // aynı salon antrenmanı iki kez sayılmaz
    if (a.type === 'walking') continue; // hafif; yaktığı geri yenmez, açığa yazılır
    if (activitySkipped(data, key, a.id) || (past && !activityDone(data, key, a.id))) continue;
    const k = Math.round(perMin(ACTIVITY_TYPES[a.type].met) * a.minutes);
    burn += k;
    reasons.push(`${a.name.toLocaleLowerCase('tr-TR')} ~${k} kcal`);
  }
  if (!burn) return none;
  const kcal = Math.min(450, Math.max(150, Math.round((burn * 0.5) / 10) * 10));
  const p = Math.min(30, Math.round((data.profile.weight * 0.25) / 5) * 5);
  return { kcal, p, c: Math.max(0, Math.round((kcal - p * 4) / 4)), reasons };
}

/** O günün hedefleri: temel hedef + antrenman günü artışı (+ su artışı) */
export function goalsOn(data: Data, key: string) {
  const b = trainingBoost(data, key);
  return {
    ...data.goals,
    cal: data.goals.cal + b.kcal,
    p: data.goals.p + b.p,
    c: data.goals.c + b.c,
    water: waterGoalOn(data, key),
    boost: b,
  };
}

/** Antrenman günlerinde (en az bir set yapıldıysa) su hedefine 500 ml eklenir */
export const WORKOUT_WATER_BONUS = 500;
export function waterGoalOn(data: Data, key: string): number {
  const started = dayProgress(data, key).done > 0;
  const kb = started && !programFor(key, data).rest ? WORKOUT_WATER_BONUS : 0;
  // Dış aktivite: dakika başına ~6 ml (90 dk basketbol ≈ +550 ml)
  const act = Math.round(doneActivities(data, key).reduce((s, a) => s + a.minutes * 6, 0) / 50) * 50;
  return data.goals.water + Math.min(1000, kb + act);
}

/* ---------- günü kaydırma ---------- */
/** Seansın kaydırılabileceği gün: aynı haftada, aktivitesiz; bitişik salon günü ve bacaklı seansta basketbol öncesi en sona kalır */
function bestDay(data: Data, key: string, from: number): string | null {
  const mon = addDays(key, -programIndex(key));
  const slots = gymWeekSlots(data, key);
  const own = programIndex(key);
  const legs = slots[own].slice(-1) !== 'A';
  let best: { k: string; score: number } | null = null;
  for (let i = from; i < 7; i++) {
    const k = addDays(mon, i);
    if (i === own || slots[i] !== 'off' || legActs(data, k).length) continue;
    const near = [i - 1, i + 1].filter((d) => d !== own && d >= 0 && d < 7 && slots[d] !== 'off').length;
    const score = near * 2 + (legs && legActs(data, addDays(k, 1)).length ? 3 : 0) + Math.abs(i - own) * 0.5;
    if (!best || score < best.score) best = { k, score };
  }
  return best?.k ?? null;
}
/** Günün salon seansını haftanın uygun başka bir gününe taşır; uygun gün yoksa null */
export function moveGym(data: Data, key: string, to?: string): { data: Data; to: string } | null {
  const slot = gymSlotOf(data, key);
  const k = to ?? (slot === 'off' ? null : bestDay(data, key, programIndex(key) + 1));
  return slot === 'off' || !k ? null : { data: setGymSlot(setGymSlot(data, k, slot), key, 'off'), to: k };
}
/** Bu hafta planlanıp hiç seti işaretlenmemiş son salon günü (bugünden önce) */
export function missedGym(data: Data, tk = todayKey()): { key: string; session: GymSession; canToday: boolean } | null {
  if (focusOn(data, tk) !== 'gym') return null;
  const mon = addDays(tk, -programIndex(tk));
  const slots = gymWeekSlots(data, tk);
  for (let i = programIndex(tk) - 1; i >= 0; i--) {
    const k = addDays(mon, i);
    if (slots[i] === 'off' || (data.gymFrom && k < data.gymFrom) || Object.values(data.workouts?.[k] ?? {}).some((a) => a.some(Boolean))) continue;
    return { key: k, session: slots[i].slice(-1) as GymSession, canToday: slots[programIndex(tk)] === 'off' && !legActs(data, tk).length };
  }
  return null;
}
