// Salon programı önceden kullanan kurulumda bir kez kendiliğinden başlıyor mu? Kullanım: node tools/checks/start.mjs [uygulama klasörü]
import { check, chromium, finish, phone, root, sample, serve } from './lib.mjs';

const web = await serve(process.argv[2] ?? `${root}/app`);
const b = await chromium();
const open = (o) => phone(b, web.url, { seed: sample, ...o });
const state = (p) => p.evaluate(() => [data.programFocus, data.gymStart ?? '', K.isEasyMenu(data), !!data.gymAuto]);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* 1. Cumartesi açılış: gelecek Pazartesi için kurulur, o güne kadar eski program sürer */
let p = await open();
check('program kendiliğinden kurulur', same(await state(p), ['gym', '2027-01-04', true, true]), await state(p));
check('Bugün bunu söyler', /Programın kuruldu: 4 Ocak Pazartesi başlıyor/.test(await p.text('#dayCard')), await p.text('#dayCard'));
check('Pazartesiye kadar eski program görünür', !/Salon [ABC]/.test(await p.text('#dayCard .dy-main')), await p.text('#dayCard .dy-main'));
await p.click('[data-dy=shop]');
check('gelecek haftanın alışveriş listesi açılır', /Gelecek hafta/.test(await p.text('#plView')) && (await p.locator('[data-shop]').count()) > 10, await p.locator('[data-shop]').count());
await p.click('[data-view=workout]'); await p.click('#wkNext'); await p.click('#wkRail button');
check('Pazartesi salon programını gösterir', /A · Göğüs ve sırt/.test(await p.text('#wkView')), (await p.text('#wkView')).slice(0, 120));
await p.click('[data-view=today]'); await p.click('[data-dy=auto-ok]');
check('“Tamam” bilgiyi kaldırır', !/Programın kuruldu/.test(await p.text('#dayCard')));
await p.reload();
check('bilgi yeniden açılınca dönmez, program durur', !/Programın kuruldu/.test(await p.text('#dayCard')) && same(await state(p), ['gym', '2027-01-04', true, false]), await state(p));
check('sayfa hatası yok', !p.errs.length, p.errs);
await p.context().close();

/* 2. Pazartesi sabahı */
p = await open();
await p.clock.setSystemTime(new Date('2027-01-04T09:00:00+03:00')); await p.reload();
check('Pazartesi bugünün kartı Salon A olur', /Salon A/.test(await p.text('#dayCard .dy-main')) && /8 haftalık programın başladı/.test(await p.text('#dayCard')), await p.text('#dayCard'));
await p.context().close();

/* 3. Geri alma */
p = await open();
await p.click('[data-dy=auto-undo]'); await p.click('#confirmYes'); await p.waitForTimeout(150);
check('“Eski programa dön” önceki programı ve menüyü getirir', same(await state(p), ['upper', '', false, false]), await state(p));
await p.reload();
check('geri alınca bir daha kendiliğinden başlamaz', same(await state(p), ['upper', '', false, false]) && !/Programı başlat/.test(await p.text('#dayCard')), await state(p));
check('sayfa hatası yok (geri alma)', !p.errs.length, p.errs);
await p.context().close();

/* 4. Dokunulmaması gerekenler */
p = await phone(b, web.url, { seed: {} });
check('yeni kurulumda başlamaz, yalnızca sorulur', !(await p.evaluate(() => data.gymStart)) && /Programı başlat/.test(await p.text('#dayCard')), await p.text('#dayCard'));
await p.context().close();
p = await open({ seed: `() => ({ ...(${sample})(), gymHide: true })` });
check('“Şimdi değil” diyene dokunulmaz', same(await state(p), ['upper', '', false, false]), await state(p));
await p.context().close();

/* 5. Parola kilidi açıkken */
p = await open({ seed: `() => ({ ...(${sample})(), gymAsk: true })` });
await p.evaluate(async () => { const { gymAsk: _g, ...d } = data; data = d; const salt = crypto.getRandomValues(new Uint8Array(16)); lock = { key: await deriveKey('deneme', salt), salt }; await save(); });
await p.reload();
await p.fill('#unlockPw', 'deneme'); await p.click('#unlockBtn'); await p.waitForSelector('#lock', { state: 'hidden' }); await p.waitForTimeout(200);
const raw = await p.evaluate(async () => { await saveChain; return localStorage.getItem(STORE_KEY); });
check('kilit açılınca da başlar ve şifreli saklanır', same(await state(p), ['gym', '2027-01-04', true, true]) && raw.includes('kalEnc') && !raw.includes('gymStart'), await state(p));
check('sayfa hatası yok (kilit)', !p.errs.length, p.errs);

await b.close(); web.close(); finish();
