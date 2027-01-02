// Tarayıcı denetimlerinin ortak parçaları: uygulamayı yerelde sunar, sahte FatSecret'e bağlı gerçek aracıyı çalıştırır.
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../../worker/src/index.js';

const require = createRequire(import.meta.url);
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const listen = (srv) => new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv.address().port)));

/** Bir klasörü http://localhost üzerinden sunar */
export async function serve(dir) {
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, p);
    if (!f.startsWith(dir) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' });
    r.end(fs.readFileSync(f));
  });
  const port = await listen(srv);
  return { url: `http://localhost:${port}/`, close: () => { srv.closeAllConnections(); srv.close(); } };
}

/** Gerçek aracı kodu + sahte FatSecret. diary: gün sayısı -> kayıtlar; fail: aracının vereceği hata; slow: yanıt gecikmesi (ms) */
export async function fakeRelay() {
  const env = { FS_KEY: 'deneme-anahtar', FS_SECRET: 'deneme-gizli', APP_CODE: 'denemeuygulamakodu' };
  const s = { diary: {}, calls: [], fail: '', slow: 0, hang: false };
  const real = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    const url = String(u);
    if (!/fatsecret\.com/.test(url)) return real(u, init);
    if (url.includes('request_token')) return new Response('oauth_token=istek&oauth_token_secret=x&oauth_callback_confirmed=true');
    if (url.includes('access_token')) return new Response('oauth_token=hesap&oauth_token_secret=y');
    const p = new URLSearchParams(init.body);
    s.calls.push(Number(p.get('date')));
    if (s.fail) return new Response(JSON.stringify({ error: { code: s.fail, message: 'deneme' } }));
    const list = s.diary[p.get('date')] ?? [];
    return new Response(JSON.stringify(list.length ? { food_entries: { food_entry: list.length === 1 ? list[0] : list } } : { food_entries: null }));
  };
  const srv = http.createServer(async (q, r) => {
    const b = [];
    for await (const c of q) b.push(c);
    if (s.hang && q.method === 'POST') return; // yanıt hiç gelmez
    if (s.slow && q.method === 'POST') await new Promise((ok) => setTimeout(ok, s.slow));
    const res = await worker.fetch(new Request('http://x' + q.url, { method: q.method, headers: q.headers, ...(b.length ? { body: Buffer.concat(b) } : {}) }), env);
    r.writeHead(res.status, Object.fromEntries(res.headers));
    r.end(Buffer.from(await res.arrayBuffer()));
  });
  const url = `http://localhost:${await listen(srv)}`;
  const ask = async (p, body) => (await (await real(url + p, { method: 'POST', headers: { 'x-kal-code': env.APP_CODE }, body: JSON.stringify(body) })).json());
  const { state } = await ask('/start', {});
  const { token } = await ask('/finish', { state, code: '12345' });
  return Object.assign(s, {
    link: { url, code: env.APP_CODE, token },
    add(day, id, name, kcal, meal = 'Lunch') {
      (s.diary[day] ??= []).push({ food_entry_id: String(id), food_entry_name: name, food_entry_description: `100 g ${name}`, meal, calories: String(kcal), protein: '10', carbohydrate: '20', fat: '5' });
    },
    close: () => { srv.closeAllConnections(); srv.close(); globalThis.fetch = real; },
  });
}

export const chromium = () => require('playwright').chromium.launch();
/**
 * Telefon boyunda sayfa açar. seed: nesneyse varsayılan kayıtların üstüne yazılır, işlevse (ya da işlev metniyse) sayfada çalışıp bütün kayıtları verir
 * (gymAsk: undefined = uygulamayı önceden kullanan kurulum). Saat durur gibi başlar, p.clock ile ilerletilir.
 */
export async function phone(b, url, { at = '2027-01-02T14:00:00+03:00', seed, init, width = 390, dark = false, sw = 'block' } = {}) {
  const ctx = await b.newContext({ viewport: { width, height: 844 }, colorScheme: dark ? 'dark' : 'light', serviceWorkers: sw, timezoneId: 'Europe/Istanbul', locale: 'tr-TR' });
  await ctx.route(/fonts\./, (r) => r.abort());
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.clock.install({ time: new Date(at) });
  await p.goto(url);
  if (seed) {
    if (typeof seed !== 'object') await p.evaluate(`(async () => { data = (${seed})(); await save(); })()`);
    else await p.evaluate(async (s) => { data = K.migrate({ ...data, ...s }); await save(); }, seed);
    await p.reload();
  }
  p.text = (sel) => p.evaluate((q) => { const e = document.querySelector(q); return !e || e.hidden ? '' : e.innerText.replace(/\s+/g, ' ').trim(); }, sel);
  return p;
}
/** Uygulamayı üç haftadır kullanan biri (uydurma değerler); phone({ seed: sample }) ile sayfada çalışır */
export const sample = () => {
  const day = (n) => K.addDays(K.todayKey(), n);
  let d = K.migrate({
    profile: { sex: 'm', age: 35, height: 178, weight: 82, activity: 1.55, goal: -500 },
    programFocus: 'upper',
    activities: [{ id: 'basket', name: 'Basketbol', type: 'basketball', day: 1, minutes: 90 }],
  });
  for (let i = 24; i >= 1; i--) {
    d = K.setWeight(d, day(-i), 82 - (24 - i) * 0.06 + (i % 2 ? 0.3 : -0.3));
    d = K.addWater(d, day(-i), 500 + (i % 3) * 700);
    if (i % 5 !== 1) d = K.addParsedItems(d, day(-i), K.parseMealText('2 yumurta, 1 dilim peynir, 1 kase mercimek çorbası').items, 'ogle');
  }
  return d;
};
const bad = [];
/** Koşulu yazar; tutmayan varsa süreç hata koduyla biter */
export function check(name, ok, got = '') {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok || got === '' ? '' : ` → ${typeof got === 'string' ? got : JSON.stringify(got)}`}`);
  if (!ok) bad.push(name);
}
export function finish() {
  console.log(bad.length ? `\n${bad.length} denetim tutmadı` : '\nHepsi tamam');
  process.exitCode = bad.length ? 1 : 0;
}
