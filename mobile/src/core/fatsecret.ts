// Kişinin kendi FatSecret günlüğünü Pazı'ya aktarır (worker/ klasöründeki aracı sunucu üzerinden).
// FatSecret kuralı: alınan değerler 24 saatten uzun süre yenilenmeden tutulmaz; bu yüzden aktarılmış günler
// uygulama açıldıkça günde bir yeniden okunur. Böylece FatSecret'te düzeltilen ya da silinen kayıt burada da düzelir.
import { Data, FoodEntry, FsLink, Meal, addDays, dateKey, hhmm, keyToDate, todayKey } from './model';

export interface FsEntry { id: string; name?: string; desc?: string; meal?: string; kcal: number; p?: number; c?: number; f?: number }

const MEAL_OF: Record<string, Meal> = { breakfast: 'kahvalti', lunch: 'ogle', dinner: 'aksam', other: 'ara' };
const HOUR = 3600000;
/** İlk bağlantıda geriye dönük alınan gün sayısı */
export const FS_BACKFILL = 14;
/** Uygulama açıkken bugünün günlüğü bu aralıkla okunur; dün on dakikada bir */
export const FS_EVERY = 60000;
const YESTERDAY_EVERY = 10 * 60000;
const MAX_DAYS = 40;
const isFs = (e: FoodEntry) => e.fs != null;

export const fsDayInt = (key: string) => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
export const fsKeyOf = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);

/** Aracı adresini düzeltir; geçersizse boş döner */
export function fsUrl(text: string): string {
  let t = text.replace(/\s+/g, '');
  if (t && !/^https?:\/\//i.test(t)) t = 'https://' + t;
  // Yalnızca sunucu adresi gerekir; sondaki yol atılır, büyük harf düzeltilir
  t = t.replace(/^(https?:\/\/[^/?#]*).*$/i, '$1').toLowerCase();
  if (/\/\/dash\.cloudflare\.com$/.test(t)) return '';
  return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d+)?$/i.test(t) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(t) ? t : '';
}
/** Aracıyı yalnızca bu uygulamanın kullanabilmesi için rastgele kod */
export function fsNewCode(): string {
  const a = new Uint8Array(20);
  const c = (globalThis as any).crypto;
  if (c?.getRandomValues) c.getRandomValues(a); else for (let i = 0; i < a.length; i++) a[i] = Math.random() * 248;
  return Array.from(a, (x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
}

const ERR: Record<string, string> = {
  code: 'Uygulama kodu aracıdakiyle aynı değil. Kodu kopyalayıp Cloudflare\'de APP_CODE olarak yeniden kaydet.',
  setup: 'Aracıda eksik ayar var. Cloudflare\'de FS_KEY, FS_SECRET ve APP_CODE değerlerini gir.',
  keys: 'FatSecret anahtarı kabul etmedi. OAuth 1.0 "Consumer Key" ve "Consumer Secret" değerlerini kullandığından emin ol (OAuth 2.0 olanlar çalışmaz).',
  token: 'FatSecret hesabının onayı geçersiz ya da iptal edilmiş. Yeniden bağlan.',
  verifier: 'Onay kodu kabul edilmedi. Kodu kontrol et ya da "Yeni izin bağlantısı al" ile yeniden onayla.',
  limit: 'FatSecret çok sık istek yapıldığını söylüyor. Pazı biraz bekleyip kendiliğinden devam eder.',
  ip: 'FatSecret sunucu adresini reddetti. platform.fatsecret.com → API Keys → IP Restrictions bölümüne 0.0.0.0/0 ekle.',
};
export class FsError extends Error { constructor(public code: string, msg: string) { super(msg); } }

const hostOf = (url: string) => url.replace(/^https?:\/\//, '');
/** İstek başarısız olunca nedeni bulur: adres yanlış mı, ayar mı eksik, yoksa yalnızca istek mi engelleniyor */
async function whyFailed(url: string, doFetch: typeof fetch): Promise<FsError> {
  const host = hostOf(url);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  let res: Response;
  try { res = await doFetch(url + '/', { signal: ctl.signal }); } catch {
    return new FsError('net', `${host} adresine ulaşılamadı. Adresi tarayıcıda açıp karşılaştır; aynıysa reklam engelleyici ya da VPN'i kapatıp yeniden dene.`);
  } finally { clearTimeout(timer); }
  let j: any;
  try { j = await res.json(); } catch { /* aracı değil */ }
  if (j?.app !== 'kal-fatsecret') return new FsError('url', `${host} adresinde aracı yok (yanıt: ${res.status}). Cloudflare'de kal-fatsecret projesinin adresini kopyala.`);
  if (!j.ready) return new FsError('setup', `Aracıda eksik ayar var: ${(Array.isArray(j.missing) ? j.missing : []).join(', ')}. Cloudflare'de bunları "Secret" türünde ekle.`);
  return new FsError('net', 'Aracı çalışıyor ama istek tamamlanmadı. Reklam engelleyici ya da VPN açıksa kapatıp yeniden dene.');
}

async function call(link: Pick<FsLink, 'url' | 'code'>, path: string, body: unknown, doFetch: typeof fetch): Promise<any> {
  if (!/^[\x21-\x7e]+$/.test(link.code)) throw new FsError('code', 'Uygulama kodunda Türkçe harf ya da boşluk var. Kodu kopyalayıp yapıştır.');
  let res: Response | undefined;
  let j: any;
  let late = false;
  const ctl = new AbortController();
  const timer = setTimeout(() => { late = true; ctl.abort(); }, 25000);
  try {
    res = await doFetch(link.url + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-kal-code': link.code }, body: JSON.stringify(body), signal: ctl.signal });
    j = await res.json();
  } catch {
    if (late) throw new FsError('late', 'Aracı çalışıyor ama FatSecret 25 saniyede yanıt vermedi. Biraz sonra yeniden dene.');
    throw await whyFailed(link.url, doFetch);
  } finally { clearTimeout(timer); }
  if (!res.ok || !j || j.error) throw new FsError(String(j?.error ?? 'fatsecret'), ERR[j?.error] ?? `FatSecret'ten yanıt alınamadı${j?.detail ? ` (${String(j.detail).slice(0, 80)})` : ''}. Biraz sonra yeniden dene.`);
  return j;
}

/** 1. adım: onay sayfasının adresini alır */
export async function fsStart(link: FsLink, doFetch: typeof fetch = fetch): Promise<FsLink> {
  const j = await call(link, '/start', {}, doFetch);
  if (!/^https:\/\/authentication\.fatsecret\.com\//.test(String(j.url)) || !j.state) throw new FsError('fatsecret', 'Aracıdan beklenmeyen yanıt geldi.');
  return { ...link, authUrl: j.url, state: j.state, askedAt: Date.now() };
}
/** İzin bağlantısı eskidi mi: FatSecret eski ya da kullanılmış bağlantıda "token has already been used or expired" der */
export const fsStale = (link: FsLink, now = Date.now()) => !!link.state && now - (link.askedAt ?? 0) > 10 * 60000;
/** 2. adım: FatSecret'in gösterdiği kodla bağlantıyı tamamlar */
export async function fsFinish(link: FsLink, verifier: string, doFetch: typeof fetch = fetch): Promise<FsLink> {
  const j = await call(link, '/finish', { state: link.state, code: verifier }, doFetch);
  if (!j.token) throw new FsError('fatsecret', 'Aracıdan beklenmeyen yanıt geldi.');
  const { authUrl: _a, state: _s, askedAt: _t, lost: _l, ...rest } = link;
  return { ...rest, token: j.token, synced: {}, skip: rest.skip ?? [] };
}

/** Yenilenmesi gereken günler: her seferinde bugün, on dakikada bir dün, (ilk seferde) son iki hafta ve 20 saattir okunmamış aktarılmış günler */
export function fsDueDays(data: Data, now = Date.now(), today = todayKey()): string[] {
  const seen = data.fs?.synced ?? {};
  const yesterday = addDays(today, -1);
  const out = Math.abs(now - (seen[yesterday] ?? 0)) >= YESTERDAY_EVERY ? [today, yesterday] : [today];
  const old: string[] = [];
  for (let i = 2; i < FS_BACKFILL; i++) { const k = addDays(today, -i); if (!seen[k]) old.push(k); }
  for (const [k, d] of Object.entries(data.days)) if (d.food.some(isFs) && now - (seen[k] ?? 0) > 20 * HOUR) old.push(k);
  old.sort((a, b) => (seen[a] ?? 0) - (seen[b] ?? 0) || (a < b ? 1 : -1));
  return [...new Set([...out, ...old])].slice(0, MAX_DAYS);
}

const num = (v: unknown, max: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(max, n) : 0; };
const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * FatSecret'ten okunan günleri günlüğe işler. Kimliği aynı kayıt güncellenir, FatSecret'te silinen çıkar;
 * burada silinen geri gelmez, burada porsiyonu ya da öğünü değiştirilen kayda dokunulmaz.
 */
export function applyFsDays(data: Data, days: Record<string, FsEntry[]>, now = Date.now()): { data: Data; added: number; /** günlükte bir şey değişti */ changed: boolean } {
  if (!data.fs) return { data, added: 0, changed: false };
  const skip = new Set(data.fs.skip ?? []);
  const next: Data = { ...data, days: { ...data.days }, fs: { ...data.fs, synced: { ...(data.fs.synced ?? {}) } } };
  let added = 0;
  let changed = false;
  for (const [key, list] of Object.entries(days)) {
    if (!/^\d{4}-\d\d-\d\d$/.test(key) || !Array.isArray(list)) continue;
    const day = data.days[key] ?? { food: [], water: [] };
    const old = new Map(day.food.filter(isFs).map((e) => [e.id, e]));
    const fresh: FoodEntry[] = [];
    for (const e of list) {
      const id = `fs-${e.id}`;
      if (!e.id || skip.has(id)) continue;
      const prev = old.get(id);
      const kcal = Math.round(num(e.kcal, 20000));
      if (prev && prev.cal !== prev.fs) { fresh.push(prev); continue; }
      const name = String(e.name ?? '').trim();
      const desc = String(e.desc ?? '').trim();
      const label = (name && desc.toLocaleLowerCase('tr-TR').includes(name.toLocaleLowerCase('tr-TR')) ? desc : [name, desc && `(${desc})`].filter(Boolean).join(' ')) || 'FatSecret kaydı';
      const g = /^(\d+(?:[.,]\d+)?)\s*(?:g|gr|gram)\b/i.exec(desc);
      if (!prev) added++;
      fresh.push({
        id, name: label.slice(0, 120), cal: kcal, fs: kcal, meal: prev?.meal ?? MEAL_OF[String(e.meal).toLowerCase()] ?? 'ara',
        t: prev?.t ?? (key === todayKey() ? now : keyToDate(key).setHours(12)),
        p: r1(num(e.p, 2000)), c: r1(num(e.c, 2000)), f: r1(num(e.f, 2000)), ...(g ? { grams: Number(g[1].replace(',', '.')) } : {}),
      });
    }
    const food = [...day.food.filter((e) => !isFs(e)), ...fresh];
    if (JSON.stringify(food) !== JSON.stringify(day.food)) { next.days[key] = { ...day, food }; changed = true; }
    next.fs!.synced![key] = now;
  }
  next.fs!.last = now;
  return { data: next, added, changed };
}

export const fsConnected = (data: Data) => !!data.fs?.token;
/** Gerekli günleri okur; sonuç o anki (beklerken değişmiş olabilecek) veriye applyFsDays ile işlenir */
export async function fsFetch(data: Data, doFetch: typeof fetch = fetch, keys = fsDueDays(data)): Promise<Record<string, FsEntry[]>> {
  const j = await call(data.fs!, '/diary', { token: data.fs!.token, days: keys.map(fsDayInt) }, doFetch);
  return Object.fromEntries(keys.filter((k) => Array.isArray(j.days?.[fsDayInt(k)])).map((k) => [k, j.days[fsDayInt(k)]]));
}
export const fsCount = (data: Data) => Object.values(data.days).reduce((s, d) => s + d.food.filter(isFs).length, 0);
/** Günün FatSecret'ten gelen kısmı */
export function fsDay(data: Data, key = todayKey()): { n: number; kcal: number } {
  const list = (data.days[key]?.food ?? []).filter(isFs);
  return { n: list.length, kcal: list.reduce((s, e) => s + e.cal, 0) };
}
/** Son iki hafta okundu ama hiç kayıt yok: büyük olasılıkla FatSecret uygulamasında başka bir hesap açık */
export const fsEmpty = (data: Data) => fsConnected(data) && !fsCount(data) && !data.fs!.skip?.length && Object.keys(data.fs!.synced ?? {}).length >= FS_BACKFILL;
export interface FsNote { text: string; /** Son bakış zamanı */ at?: string; warn?: boolean; /** Düğme: hemen bak ya da Ayarlar'daki karta git */ go: 'now' | 'card' }
/** Bugün ekranındaki durum satırı; bağlantı hiç kurulmadıysa boş */
export function fsNote(data: Data, error: FsSyncer['error'], key = todayKey()): FsNote | null {
  const f = data.fs;
  if (f?.lost && !f.token) return { text: 'FatSecret bağlantısı kopmuş, yeni kayıtlar gelmiyor.', warn: true, go: 'card' };
  if (!f?.token) return null;
  if (error) {
    return SOFT.includes(error.code) ? { text: 'FatSecret\'e şu an ulaşılamıyor. Pazı açıkken kendiliğinden yeniden dener.', warn: true, go: 'now' }
      : { text: error.text, warn: true, go: error.code === 'limit' ? 'now' : 'card' };
  }
  if (fsEmpty(data)) return { text: 'Son iki haftada FatSecret\'ten hiç kayıt gelmedi. FatSecret uygulamasında başka bir hesap açık olabilir.', warn: true, go: 'card' };
  const d = fsDay(data, key);
  const last = f.last ? new Date(f.last) : null;
  const at = last && `${dateKey(last) === todayKey() ? '' : last.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' '}${hhmm(f.last!)}`;
  return { text: `FatSecret: ${d.n ? `${d.n} kayıt, ${d.kcal.toLocaleString('tr-TR')} kcal` : `${key === todayKey() ? 'bugün' : 'bu gün'} kayıt yok`}`, ...(at ? { at: `Son bakış ${at}` } : {}), go: 'now' };
}

/* ---------- kendiliğinden eşitleme (web ve telefon ortak) ---------- */
/** hand: düğme, wake: açılış ya da uygulamaya dönüş, tick: uygulama açıkken dakikada bir */
export type FsWhy = 'hand' | 'wake' | 'tick';
export interface FsHost {
  get: () => Data | null;
  /** changed: günlükte bir şey değişti, ekran yenilensin; değilse yalnızca kaydet */
  set: (data: Data, changed: boolean) => void;
  /** Meşgul ya da hata durumu değişti */
  state: () => void;
  done?: (added: number, why: FsWhy) => void;
  online?: () => boolean;
  fetch?: typeof fetch;
  now?: () => number;
}
export interface FsSyncer {
  busy: boolean;
  error: { code: string; text: string } | null;
  sync: (why: FsWhy) => Promise<void>;
  wake: () => void;
  stop: () => void;
}
/** Bu hatalar kendiliğinden geçebilir; ötekiler ayar ya da hesap sorunudur, dakikada bir denemek işe yaramaz */
const SOFT = ['net', 'late', 'fatsecret'];

/**
 * Önce bugünü, sonra gerekiyorsa eski günleri okur. Uygulama arka plana geçince donan istek dönüşteki bakışı engellemez:
 * yeni okuma başlayınca eskisinin sonucu yok sayılır.
 */
export function fsSyncer(host: FsHost): FsSyncer {
  const now = host.now ?? Date.now;
  let run = 0;
  let next = 0; // kendiliğinden bakışlar arası en az 5 saniye
  let rest = 0; // hatadan sonra dakikalık bakışlara ara
  let timer: ReturnType<typeof setTimeout> | undefined;
  const s: FsSyncer = {
    busy: false, error: null,
    async sync(why) {
      const start = host.get();
      const token = start?.fs?.token;
      if (!start || !token) return;
      if (why !== 'hand' && (now() < next || (why === 'tick' && now() < rest) || host.online?.() === false)) return;
      const me = ++run;
      const mine = () => me === run && host.get()?.fs?.token === token;
      next = now() + 5000;
      s.busy = why !== 'tick';
      if (why === 'hand') s.error = null;
      host.state();
      let added = 0;
      try {
        const today = todayKey();
        const due = fsDueDays(why === 'hand' ? { ...start, fs: { ...start.fs!, synced: {} } } : start, now(), today);
        for (const keys of [[today], due.filter((k) => k !== today)]) {
          if (!keys.length) continue;
          const days = await fsFetch(host.get()!, host.fetch ?? fetch, keys);
          if (!mine()) return;
          const r = applyFsDays(host.get()!, days, now());
          added += r.added;
          s.error = null;
          rest = 0;
          host.set(r.data, r.changed);
        }
        host.done?.(added, why);
      } catch (e) {
        if (!mine()) return;
        const code = e instanceof FsError ? e.code : 'fatsecret';
        s.error = { code, text: (e as Error).message };
        if (code === 'limit') { next = now() + 5 * 60000; rest = now() + 30 * 60000; } else if (!SOFT.includes(code)) rest = now() + 10 * 60000;
        if (code === 'token') { const { token: _t, ...fs } = host.get()!.fs!; host.set({ ...host.get()!, fs: { ...fs, lost: true } }, true); }
      } finally {
        if (me === run) { s.busy = false; host.state(); }
      }
    },
    wake() {
      s.stop();
      s.sync('wake');
      // FatSecret kaydı birkaç saniye geç yollayabilir: 15 saniye sonra bir kez daha, sonra dakikada bir
      const tick = () => { timer = setTimeout(tick, FS_EVERY); s.sync('tick'); };
      timer = setTimeout(tick, 15000);
    },
    stop() { if (timer) clearTimeout(timer); timer = undefined; },
  };
  return s;
}
/** Yedeğe anahtar ve hesap bağlantısı girmez */
export function withoutSecrets(data: Data): Data {
  const { aiKey: _a, fs: _f, ...safe } = data;
  return safe;
}
/** Yedek yüklenince bu cihazdaki anahtar ve bağlantı korunur */
export function keepSecrets(imported: Data, cur: Data): Data {
  return { ...withoutSecrets(imported), ...(cur.aiKey ? { aiKey: cur.aiKey } : {}), ...(cur.fs ? { fs: { ...cur.fs, synced: {} } } : {}) };
}
