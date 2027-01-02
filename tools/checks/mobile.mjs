// Telefon uygulamasının web çıktısı: sekmeler, kendiliğinden başlayan program, FatSecret.
// Önce: cd mobile && npx expo export --platform web --output-dir <klasör>   Kullanım: node tools/checks/mobile.mjs <klasör>
import { check, chromium, fakeRelay, finish, phone, root, sample, serve } from './lib.mjs';

if (!process.argv[2]) { console.error('Kullanım: node tools/checks/mobile.mjs <expo export klasörü>'); process.exit(2); }
const KEY = 'kal-data-v1';
const web = await serve(`${root}/app`);
const app = await serve(process.argv[2]);
const relay = await fakeRelay();
const b = await chromium();
const DAY = Math.round(Date.UTC(2027, 0, 2) / 86400000);

/** Kayıtlar web sürümünde hazırlanır; iki uygulama aynı biçimi kullanır */
async function open({ seed = `() => ({ ...(${sample})(), gymAsk: true })`, at, patch = '(d) => d', dark } = {}) {
  const w = await phone(b, web.url, { at, seed });
  const json = await w.evaluate(`JSON.stringify((${patch})(data))`);
  await w.context().close();
  const p = await phone(b, app.url, { at, dark, init: `if (!localStorage.getItem('${KEY}')) localStorage.setItem('${KEY}', ${JSON.stringify(json)})` });
  p.data = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  p.body = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  p.tab = async (name) => { await p.getByText(name, { exact: true }).last().click(); await p.clock.runFor(300); };
  await p.getByText('Ayarlar', { exact: true }).last().waitFor();
  await p.clock.runFor(500);
  return p;
}
const drop = '({ gymAsk: _g, ...d }) => d'; // uygulamayı önceden kullanan kurulum

async function tour(name, o) {
  const p = await open(o);
  const bad = [];
  for (const t of ['Bugün', 'Antrenman', 'Plan', 'Vücut', 'İlerleme', 'Ayarlar']) {
    await p.tab(t);
    const odd = /.{0,20}(undefined|NaN|\[object|Infinity).{0,20}/.exec(await p.body());
    if (odd) bad.push(`${t}: "${odd[0]}"`);
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push(`${t}: taşıyor`);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/mob-${name}-${t}.png` });
  }
  check(`${name}: altı sekme temiz`, !bad.length && !p.errs.length, [...bad, ...p.errs]);
  await p.context().close();
}

async function start() {
  const p = await open({ patch: drop });
  let d = await p.data();
  check('program kendiliğinden kurulur', d.gymStart === '2027-01-04' && /Programın kuruldu: 4 Ocak Pazartesi başlıyor/.test(await p.body()), d.gymStart);
  check('Pazartesiye kadar eski program görünür', d.gymFrom === '2027-01-04' && !/Salon [ABC]/.test((await p.body()).split('Programın kuruldu')[1].slice(0, 400)), d.gymFrom);
  await p.getByText('Tamam', { exact: true }).first().click(); await p.clock.runFor(300);
  d = await p.data();
  check('“Tamam” bilgiyi kaldırır', !d.gymAuto && !/Programın kuruldu/.test(await p.body()));
  check('sayfa hatası yok (program)', !p.errs.length, p.errs);
  await p.context().close();
}

async function fatsecret() {
  relay.add(DAY, 1, 'Mercimek çorbası', 150);
  const p = await open({ patch: `(d) => ({ ...d, fs: ${JSON.stringify({ ...relay.link, synced: {} })} })` });
  const sum = async () => ((await p.data()).days['2027-01-02']?.food ?? []).reduce((s, e) => s + e.cal, 0);
  const wait = async (ms) => { await p.clock.runFor(ms); await p.waitForTimeout(400); await p.clock.runFor(50); };
  await wait(300);
  check('açılınca FatSecret kaydı gelir', (await sum()) === 150 && /FatSecret: 1 kayıt, 150 kcal/.test(await p.body()), [await sum(), (await p.body()).match(/FatSecret:.{0,60}/)?.[0]]);
  relay.add(DAY, 2, 'Tavuk döner', 520);
  await wait(16000);
  check('15 saniye sonra bir kez daha bakılır', (await sum()) === 670, await sum());
  relay.add(DAY, 3, 'Ayran', 72);
  await wait(61000);
  check('açık dururken dakikada bir bakılır', (await sum()) === 742, await sum());
  relay.add(DAY, 4, 'Elma', 95);
  await wait(6000); await p.getByText('Şimdi al', { exact: true }).click(); await wait(300);
  check('“Şimdi al” beklemeden alır', (await sum()) === 837, await sum());
  relay.fail = '9'; await wait(61000);
  check('izin geçersizse söylenir, kayıtlar durur', /bağlantısı kopmuş/.test(await p.body()) && (await sum()) === 837, await sum());
  await p.getByText('Bağlantıya bak', { exact: true }).click(); await wait(300);
  relay.fail = '';
  await p.getByText('Yeniden bağlan', { exact: true }).click(); await wait(500);
  await p.getByLabel('Onay kodu').fill('12345'); relay.add(DAY, 5, 'Çorba', 43);
  await p.getByText('Bağla', { exact: true }).click(); await wait(500); await wait(500);
  check('yeniden izin verince kurulum tekrarlanmadan bağlanır', (await sum()) === 880, [await sum(), (await p.body()).match(/FatSecret.{0,120}/)?.[0]]);
  check('sayfa hatası yok (FatSecret)', !p.errs.length, p.errs);
  await p.context().close();
}

await Promise.all([
  tour('açık tema', {}), tour('koyu tema, salon haftası', { at: '2027-01-21T18:05:00+03:00', seed: `() => K.startProgram((${sample})(), '2027-01-04')`, dark: true }),
  start(), fatsecret(),
]);
await b.close(); relay.close(); app.close(); web.close(); finish();
