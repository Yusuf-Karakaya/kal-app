// Eski simgeden yenisine geçiş: kayıtlar eksiksiz taşınıyor mu, kart yalnızca gereken yerde mi çıkıyor, simge dosyaları iPhone'a uygun mu?
// Kullanım: node tools/checks/move.mjs   (ekran görüntüsü için SHOTS=<klasör>)
import fs from 'node:fs';
import { check, chromium, fakeRelay, finish, phone, root, sample, serve } from './lib.mjs';

const web = await serve(`${root}/app`);
const relay = await fakeRelay();
const b = await chromium();
const home = `Object.defineProperty(navigator, 'standalone', { get: () => true })`;
const safari = `Object.defineProperty(navigator, 'standalone', { get: () => false })`;
/** iPhone'daki bir simgeyi ya da Safari sekmesini taklit eder; her biri ayrı kayıt alanıdır, pano ortaktır */
const open = async (init, o = {}) => {
  const p = await phone(b, web.url + (o.hash ?? ''), { init, ...o });
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  p.card = () => p.text('#moveCard');
  p.clip = () => p.evaluate(() => navigator.clipboard.readText());
  p.shot = async (n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/move-${n}.png`, deviceScaleFactor: 2 }); };
  return p;
};
const wipe = (p) => p.evaluate(() => navigator.clipboard.writeText('başka bir şey'));
const all = (p) => p.evaluate(() => JSON.stringify(data));
/** Yeni simge çıkmadan önce kurulmuş, kullanılan uygulama: simge işareti yoktur */
const used = `() => localStorage.removeItem(MOVE_KEY) ?? ({ ...(${sample})(), fs: { ...${JSON.stringify(relay.link)}, from: K.todayKey(), synced: {} }, aiKey: 'deneme-anahtari' })`;

/* 1. Eski simge: kart çıkar, tek dokunuşla her şey panoya gider */
const old = await open(home, { seed: used });
check('eski simgede kart çıkar', /Yeni ad, yeni simge: Pazı/.test(await old.card()) && /FatSecret bağlantın/.test(await old.card()), await old.card());
await old.shot('eski');
await old.click('[data-mv=copy]');
await old.waitForSelector('#moveCard ol');
const text = await old.clip();
check('kayıtlar panoya gider, okunur metin değildir', text.startsWith('pazi1:') && !/yumurta|token|deneme/i.test(text), text.slice(0, 80));
const href = await old.getAttribute('#moveCard a.btn', 'href');
check('Safari bağlantısı bu sayfayı açar', href === `x-safari-${web.url}#pazi`, href);
check('eski simge silmeden önce kayıtlara bakmayı söyler', /Kayıtlarını orada görünce bu eski simgeyi sil/.test(await old.card()), await old.card());
await old.shot('kopya');

/* 2. Safari: ekleme adımları */
const saf = await open(safari, { hash: '#pazi' });
check('Safari ekleme adımlarını gösterir', /Ana Ekrana Ekle/.test(await saf.card()) && (await saf.locator('#moveCard li').count()) === 4, await saf.card());
await saf.shot('safari');
check('Safari başka adreste kart göstermez', !(await (async () => { await saf.goto(web.url); return saf.card(); })()));

/* 3. Yeni simge: boş açılır, yapıştırınca her şey gelir */
const neu = await open(home);
check('yeni simge kayıtları ister', /Eski simgeden mi geliyorsun/.test(await neu.card()), await neu.card());
await neu.shot('yeni');
await wipe(neu);
await neu.click('[data-mv=paste]');
await neu.waitForSelector('.mv-err');
check('pano boşsa ne yapılacağını söyler, hiçbir şey değişmez', /Yeniden kopyala/.test(await neu.card()) && !(await neu.evaluate(() => hasRecords())), await neu.card());
await neu.shot('bulunamadi');
await neu.fill('#movePaste', `${text.slice(0, 900)}`);
await neu.waitForFunction(() => /eksik/.test(document.querySelector('.mv-err')?.textContent ?? ''));
check('yarım kopya alınmaz', !(await neu.evaluate(() => hasRecords())));
await old.click('[data-mv=copy]'); await old.waitForTimeout(100);
const asked = relay.calls.length;
await neu.click('[data-mv=paste]');
await neu.waitForSelector('[data-mv=ok]');
const before = JSON.parse(await old.evaluate(() => localStorage.getItem(STORE_KEY)));
const after = JSON.parse(await neu.evaluate(async () => { await saveChain; return localStorage.getItem(STORE_KEY); }));
const same = (k) => JSON.stringify(before[k]) === JSON.stringify(after[k]);
const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => k !== 'fs');
check('bütün kayıtlar eksiksiz gelir', keys.length > 10 && keys.every(same), keys.filter((k) => !same(k)));
check('FatSecret bağlantısı ve anahtar da gelir', after.fs?.token === relay.link.token && after.fs.url === relay.link.url && after.aiKey === 'deneme-anahtari', Object.keys(after));
check('ne geldiğini söyler', /\d+ günlük kayıt, \d+ kilo ölçümü ve FatSecret bağlantın geldi\. Eski simgeyi artık silebilirsin/.test(await neu.card()), await neu.card());
check('panoda kayıt kalmaz', !(await neu.clip()).includes('pazi1:'), await neu.clip());
await neu.waitForTimeout(300);
check('FatSecret hemen okunur', relay.calls.length > asked, [asked, relay.calls.length]);
await neu.shot('geldi');
await neu.click('[data-mv=ok]');
await neu.reload();
check('kart bir daha çıkmaz, kayıtlar durur', !(await neu.card()) && (await neu.evaluate(() => hasRecords())), await neu.card());
check('yeni simgede “Yeni simgeye geç” görünmez', await (async () => { await neu.click('[data-view=settings]'); return neu.locator('#aboutMove').isHidden(); })());
check('sayfa hatası yok (yeni simge)', !neu.errs.length, neu.errs);

/* 4. Eski simge sonradan açılınca hatırlatır; ertelenebilir, Ayarlar'dan geri gelir */
await old.reload();
check('eski simge açılınca hatırlatır', /Kayıtların kopyalandı/.test(await old.card()), await old.card());
await old.click('[data-mv=later]');
check('vazgeçince kart kalkar', !(await old.card()));
await old.reload();
check('vazgeçilen kart dönmez', !(await old.card()));
await old.click('[data-view=settings]'); await old.click('#aboutMove');
check('Ayarlar\'dan yeniden açılır', /Yeni ad, yeni simge/.test(await old.card()) && (await old.locator('#view-today.active').count()) === 1, await old.card());
await old.evaluate((t) => { switchTab('settings'); document.querySelector('#importText').value = t; }, text);
await old.click('#importBtn'); await old.click('#confirmYes'); await old.waitForTimeout(150);
check('metin eski simgenin kendisine yapıştırılırsa “sil” denmez', !/silebilirsin/.test(await old.card()), await old.card());
check('sayfa hatası yok (eski simge)', !old.errs.length, old.errs);

/* 5. Panoya yazılamazsa metin elle kopyalanır */
const man = await open(home, { seed: used });
await man.evaluate(() => { navigator.clipboard.write = navigator.clipboard.writeText = () => Promise.reject(new Error('izin yok')); });
await man.click('[data-mv=copy]');
await man.waitForSelector('#moveText');
check('panoya yazılamazsa metin kutuda durur', (await man.inputValue('#moveText')).startsWith('pazi1:') && /Kopyalanamadı/.test(await man.card()), await man.card());
await man.shot('elle');
const fresh = await open(home);
await fresh.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new Error('izin yok')); });
await fresh.click('[data-mv=paste]'); await fresh.waitForSelector('#movePaste');
await fresh.fill('#movePaste', await man.inputValue('#moveText'));
await fresh.waitForSelector('[data-mv=ok]');
check('kutuya elle yapıştırınca da gelir', await fresh.evaluate(() => hasRecords() && !!data.fs), await fresh.card());

/* Bildirim izni yeni simgede baştan istenir; hatırlatma bandı taşıma kartını kapatmaz */
const ask = await open(`${home}; Object.defineProperty(Notification, 'permission', { get: () => window.izin ?? 'default' }); Notification.requestPermission = async () => (window.izin = 'granted')`);
check('kayıt beklenirken hatırlatma bandı çıkmaz', await ask.locator('#banner').isHidden(), await ask.text('#banner'));
await ask.evaluate((t) => navigator.clipboard.writeText(t), text);
await ask.click('[data-mv=paste]'); await ask.waitForSelector('[data-mv=notif]');
await ask.shot('izin');
await ask.click('[data-mv=notif]'); await ask.waitForTimeout(50);
check('kayıtlar gelince bildirim izni tek dokunuşla istenir', (await ask.evaluate(() => Notification.permission)) === 'granted' && !(await ask.locator('[data-mv=notif]').count()), await ask.card());

/* 6. Parola kilidi */
const lk = await open(home, { seed: used });
await lk.evaluate(async () => { const salt = crypto.getRandomValues(new Uint8Array(16)); lock = { key: await deriveKey('gizli', salt), salt }; await save(); });
await lk.click('[data-mv=copy]'); await lk.waitForSelector('#moveCard ol');
const enc = await lk.clip();
check('kilit açıkken kopya şifrelidir', JSON.parse(Buffer.from(enc.slice(6), 'base64').toString()).kalEnc === 1);
const ln = await open(home);
await ln.click('[data-mv=paste]'); await ln.waitForSelector('#pwBox:not([hidden])');
await ln.fill('#pwInput', 'yanlış'); await ln.click('#pwForm [type=submit]'); await ln.waitForSelector('.mv-err');
check('yanlış parolada kayıt gelmez', /Parola yanlış/.test(await ln.card()) && !(await ln.evaluate(() => hasRecords())), await ln.card());
await ln.click('[data-mv=paste]'); await ln.waitForSelector('#pwBox:not([hidden])');
await ln.fill('#pwInput', 'gizli'); await ln.click('#pwForm [type=submit]'); await ln.waitForSelector('[data-mv=ok]');
const stored = await ln.evaluate(async () => { await saveChain; return localStorage.getItem(STORE_KEY); });
check('doğru parolada gelir, yeni simgede de kilitli durur', stored.includes('kalEnc') && (await ln.evaluate(() => hasRecords())), stored.slice(0, 60));
await ln.reload();
await ln.fill('#unlockPw', 'gizli'); await ln.click('#unlockBtn'); await ln.waitForSelector('#lock', { state: 'hidden' });
check('aynı parolayla açılır', await ln.evaluate(() => hasRecords()));

/* 7. Kartın çıkmaması gereken yerler */
const first = await open(home);
await first.click('[data-mv=fresh]');
check('“Yeni başlıyorum” kartı kaldırır', !(await first.card()));
await first.reload();
check('bir daha sormaz', !(await first.card()) && !first.errs.length, first.errs);
const log = await open(home);
await log.evaluate(() => addWaterMl(200));
check('yeni simgede kayıt girilince kart kendiliğinden kalkar', !(await log.card()), await log.card());
const desk = await open('', { seed: used, hash: '#pazi' });
check('Android ve bilgisayarda kart çıkmaz', !(await desk.card()), await desk.card());
await desk.click('[data-view=settings]');
check('Ayarlar\'ın altında ad yazar', /^Pazı/.test(await desk.text('.about')), await desk.text('.about'));

/* 8. Ad ve simge dosyaları */
const man2 = JSON.parse(fs.readFileSync(`${root}/app/manifest.json`, 'utf8'));
const html = fs.readFileSync(`${root}/app/index.html`, 'utf8');
const png = (f) => { const d = fs.readFileSync(`${root}/app/${f}`); return { w: d.readUInt32BE(16), h: d.readUInt32BE(20), alpha: d[25] === 6 || d[25] === 4 || d.includes('tRNS') }; };
const touch = /rel="apple-touch-icon" sizes="180x180" href="([^"]+)"/.exec(html)?.[1];
check('iPhone simgesi 180 piksel, kare ve saydamsız', touch && JSON.stringify(png(touch)) === '{"w":180,"h":180,"alpha":false}', touch && png(touch));
const wrong = man2.icons.filter((i) => i.type === 'image/png' && `${png(i.src).w}x${png(i.src).h}` !== i.sizes).map((i) => i.src);
check('manifest simgeleri yazdığı boyutta', !wrong.length && man2.icons.some((i) => i.purpose === 'maskable'), wrong);
check('ad her yerde Pazı', man2.short_name === 'Pazı' && /apple-mobile-web-app-title" content="Pazı"/.test(html) && /<title>Pazı/.test(html) && !/>[^<]*\bKal\b(?!ça)/.test(html), man2.short_name);

await b.close(); relay.close(); web.close(); finish();
