// Genel tarama: bütün sekmeler, yemek ve su kaydı, antrenman, tek dosyalık sürüm, internetsiz açılış.
// Kullanım: node tools/checks/app.mjs   (ekran görüntüsü için SHOTS=<klasör>)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { check, chromium, finish, phone, root, sample, serve } from './lib.mjs';

const web = await serve(`${root}/app`);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kal-'));
execFileSync('python3', [`${root}/tools/build_single.py`, `${tmp}/index.html`]);
const one = await serve(tmp);
const b = await chromium();
const at = '2027-01-21T18:05:00+03:00'; // programın 3. haftası, Perşembe
const started = `() => K.startProgram((${sample})(), '2027-01-04')`;
const kcal = (p) => p.evaluate(() => K.totals(data, K.todayKey()).cal);

/** Her sekmeyi ve alt bölümü açar; taşan ya da bozuk metin gösteren yerleri döner */
async function tour(name, o) {
  const p = await phone(b, web.url, { at, seed: started, ...o });
  const bad = [];
  let seen = 0;
  const look = async (where) => {
    seen++;
    const r = await p.evaluate(() => {
      document.querySelectorAll('.view.active details').forEach((d) => { d.open = true; });
      return { over: document.documentElement.scrollWidth - innerWidth, odd: /.{0,20}(undefined|NaN|\[object|Infinity).{0,20}/.exec(document.querySelector('.view.active').innerText)?.[0] };
    });
    if (r.over > 0) bad.push(`${where}: ${r.over}px taşıyor`);
    if (r.odd) bad.push(`${where}: "${r.odd}"`);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}-${where}.png`, fullPage: true });
  };
  for (const v of ['today', 'workout', 'plan', 'body', 'progress', 'settings']) {
    await p.click(`[data-view=${v}]`); await look(v);
    if (v === 'workout') for (let i = 0; i < 7; i++) { await p.locator('#wkRail button').nth(i).click(); await look(`workout-${i + 1}`); }
    if (v === 'plan') {
      for (const t of ['gun', 'hazirlik', 'liste', 'hafta']) { await p.click(`#plTabs [data-pt=${t}]`); await look(`plan-${t}`); }
      await p.evaluate(() => { commit(K.setMenu(data, 'classic')); });
      for (const t of ['gun', 'hazirlik', 'liste']) { await p.click(`#plTabs [data-pt=${t}]`); await look(`plan-${t}-cesitli`); }
    }
    if (v === 'body') { await p.locator('#bodyModeSeg button').last().click(); await look('body-hedef'); }
  }
  check(`${name}: ${seen} ekran temiz`, !bad.length && !p.errs.length, [...bad, ...p.errs]);
  await p.context().close();
}

/** Yemek, hızlı öğün, su ve silme */
async function log() {
  const p = await phone(b, web.url, { at, seed: started });
  await p.fill('#mealText', '2 yumurta, 1 dilim peynir ve 1 bardak ayran');
  await p.waitForSelector('#parsePreview:not([hidden])');
  check('yazılan öğün önizlenir', /Yumurta/i.test(await p.text('#parsePreview')) && /Ayran/i.test(await p.text('#parsePreview')), await p.text('#parsePreview'));
  await p.click('#addParsed');
  const a = await kcal(p);
  check('öğün eklenince kalori halkası artar', a > 200 && a < 500 && (await p.text('#calValue')) === String(a), [a, await p.text('#calValue')]);
  await p.locator('#quickCard .qk-btn').first().click();
  const c = await kcal(p);
  check('tek dokunuşla öğün eklenir', c > a, [a, c]);
  await p.click('#qkUndo');
  check('tek dokunuş geri alınır', (await kcal(p)) === a, await kcal(p));
  const w0 = await p.evaluate(() => K.totals(data, K.todayKey()).water);
  await p.locator('#view-today [data-water]').first().click();
  check('su eklenir', (await p.evaluate(() => K.totals(data, K.todayKey()).water)) === w0 + 200, await p.evaluate(() => K.totals(data, K.todayKey()).water));
  await p.reload();
  check('kapatıp açınca kayıtlar yerinde', (await kcal(p)) === a, await kcal(p));
  await p.locator('#logList .del').first().click(); await p.click('#confirmYes'); await p.waitForTimeout(100);
  check('kayıt silinir', (await kcal(p)) < a, await kcal(p));
  check('sayfa hatası yok (kayıt)', !p.errs.length, p.errs);
  await p.context().close();
}

/** Set işareti, dinlenme sayacı ve bekleme sayacı */
async function workout() {
  const p = await phone(b, web.url, { at, seed: started });
  const sets = () => p.evaluate(() => Object.values((data.workouts ?? {})[wkKey] ?? {}).flat().filter(Boolean).length);
  await p.click('[data-view=workout]');
  check('Perşembe salon günüdür', /B · Omuz ve sırt/.test(await p.text('#wkView')), (await p.text('#wkView')).slice(0, 100));
  await p.locator('[data-ek="gB1-0"]').first().click();
  check('set işaretlenir, dinlenme sayacı başlar', (await sets()) === 1 && (await p.locator('#timer.show').count()) === 1, [await sets(), await p.getAttribute('#timer', 'class')]);
  await p.click('#tskip');
  await p.click('[data-hold="gB6-0"]');
  const all = Number((await p.text('#hSet')).match(/\/(\d+) ·/)[1]);
  await p.clock.runFor(10 * 60000);
  check('bekleme sayacı bitince setleri kendisi işaretler', (await p.text('#hWord')) === 'Bitti' && (await sets()) === 1 + all, [await p.text('#hWord'), await sets(), all]);
  check('sayfa hatası yok (antrenman)', !p.errs.length, p.errs);
  await p.context().close();
}

/** Tek dosyalık sürüm (claude.ai sayfası) */
async function single() {
  const p = await phone(b, one.url, { at, seed: started });
  await p.fill('#mealText', '1 kase mercimek çorbası'); await p.waitForSelector('#addParsed:not([disabled])'); await p.click('#addParsed');
  for (const v of ['workout', 'plan', 'body', 'progress', 'settings']) await p.click(`[data-view=${v}]`);
  check('tek dosyalık sürüm çalışır', (await kcal(p)) > 50 && /GitHub sürümünde çalışır/.test(await p.text('#fsCard')) && !p.errs.length, [await kcal(p), p.errs]);
  await p.context().close();
}

/** Bir kez açıldıktan sonra internetsiz */
async function offline() {
  const p = await phone(b, web.url, { at, sw: 'allow' });
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  const v = await p.evaluate(async () => (await caches.keys()).filter((k) => /^kal-v\d+$/.test(k)));
  await p.context().setOffline(true);
  await p.reload();
  await p.fill('#mealText', '1 elma'); await p.waitForSelector('#addParsed:not([disabled])'); await p.click('#addParsed');
  check(`internetsiz açılır ve kayıt alır (${v})`, (await kcal(p)) > 30 && v.length === 1 && !p.errs.length, [await kcal(p), v, p.errs]);
  await p.context().close();
}

await Promise.all([
  tour('açık tema', {}), tour('koyu tema', { dark: true }), tour('dar ekran', { width: 360 }),
  log(), workout(), single(), offline(),
]);
await b.close(); web.close(); one.close(); fs.rmSync(tmp, { recursive: true }); finish();
