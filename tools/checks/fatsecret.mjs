// FatSecret'e yazılan kayıt Pazı'ya kendiliğinden geliyor mu? Kullanım: node tools/checks/fatsecret.mjs [uygulama klasörü]
import { check, chromium, fakeRelay, finish, phone, root, serve } from './lib.mjs';

const web = await serve(process.argv[2] ?? `${root}/app`);
const relay = await fakeRelay();
const b = await chromium();
const DAY = Math.round(Date.UTC(2027, 0, 2) / 86400000);

async function open({ link = relay.link } = {}) {
  const p = await phone(b, web.url, {
    seed: link ? { fs: { ...link, synced: {} } } : {},
    init: () => {
      window.__v = 'visible';
      Object.defineProperty(document, 'visibilityState', { get: () => window.__v });
      window.__go = (v) => { window.__v = v; document.dispatchEvent(new Event('visibilitychange')); };
    },
  });
  p.kcal = () => p.evaluate(() => K.totals(data, K.todayKey()).cal);
  p.note = () => p.text('#fsToday');
  p.calls = async (fn) => { const n = relay.calls.length; await fn(); await p.waitForTimeout(350); return relay.calls.length - n; };
  await p.waitForTimeout(500);
  return p;
}

/* 1. Asıl durum */
relay.add(DAY, 1, 'Mercimek çorbası', 150);
let p = await open();
check('bağlı uygulama açılınca kayıt gelir', (await p.kcal()) === 150, await p.kcal());
check('ilk bağlantıda iki hafta okunur', new Set(relay.calls).size === 14, new Set(relay.calls).size);
await p.evaluate(() => __go('hidden'));
relay.add(DAY, 2, 'Tavuk döner', 520);
check('uygulama arkadayken istek atılmaz', (await p.calls(() => p.clock.fastForward(120000))) === 0);
const back = await p.calls(() => p.evaluate(() => __go('visible')));
check('FatSecret’e yazıp iki dakika sonra dönünce kayıt gelir', (await p.kcal()) === 670, await p.kcal());
check('dönüşte yalnızca bugün okunur', back === 1, back);
check('kalori halkası yeni toplamı gösterir', (await p.text('#calValue')) === '670', await p.text('#calValue'));
check('Bugün ekranı kaç kayıt geldiğini söyler', /FatSecret: 2 kayıt, 670 kcal Son bakış 14:02/.test(await p.note()), await p.note());
relay.add(DAY, 3, 'Ayran', 72);
await p.clock.fastForward(16000); await p.waitForTimeout(350);
check('dönüşten 15 saniye sonra bir kez daha bakılır', (await p.kcal()) === 742, await p.kcal());
relay.add(DAY, 4, 'Elma', 95);
await p.fill('#mealText', '2 yum');
await p.clock.fastForward(61000); await p.waitForTimeout(350);
check('uygulama açık dururken dakikada bir kendiliğinden gelir', (await p.kcal()) === 837, await p.kcal());
check('bu sırada yazılan yazı ve imleç bozulmaz', await p.evaluate(() => document.activeElement.id === 'mealText' && document.activeElement.value === '2 yum'));
await p.fill('#mealText', '');
relay.diary[DAY] = relay.diary[DAY].filter((e) => e.food_entry_id !== '4');
await p.clock.fastForward(61000); await p.waitForTimeout(350);
check('FatSecret’te silinen kayıt burada da çıkar', (await p.kcal()) === 742, await p.kcal());
await p.clock.fastForward(6000); await p.waitForTimeout(100);
const burst = await p.calls(() => p.evaluate(() => { for (let i = 0; i < 20; i++) { window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('pageshow')); } }));
check('art arda gelen dönüş olayları tek istek olur', burst === 1, burst);
relay.add(DAY, 5, 'Yoğurt', 110);
await p.click('[data-fs=now]'); await p.waitForTimeout(500);
check('“Şimdi al” beklemeden alır', (await p.kcal()) === 852, await p.kcal());
await p.clock.fastForward(30 * 60000); await p.waitForTimeout(300);
await p.reload(); await p.waitForTimeout(500);
check('kapatıp açınca kayıtlar yerinde, iki kez sayılmaz', (await p.kcal()) === 852, await p.kcal());
check('sayfa hatası yok', !p.errs.length, p.errs);

/* 2. Yarım kalan istek */
relay.hang = true;
await p.clock.fastForward(61000); await p.waitForTimeout(150);
await p.evaluate(() => __go('hidden'));
relay.hang = false; relay.add(DAY, 6, 'Muz', 105);
await p.clock.fastForward(9000);
await p.evaluate(() => __go('visible')); await p.waitForTimeout(400);
check('arka planda donan istek dönüşü engellemez', (await p.kcal()) === 957, await p.kcal());

/* 3. Hatalar */
relay.fail = '1';
await p.clock.fastForward(61000); await p.waitForTimeout(350);
check('ulaşılamayınca Bugün ekranında söylenir', /ulaşılamıyor.*yeniden dener/.test(await p.note()), await p.note());
relay.fail = '';
await p.clock.fastForward(61000); await p.waitForTimeout(350);
check('sonraki bakışta kendiliğinden düzelir', /: 5 kayıt, 957 kcal/.test(await p.note()), await p.note());
relay.fail = '9';
await p.clock.fastForward(61000); await p.waitForTimeout(350);
check('izin geçersizse bağlantının koptuğu söylenir', /bağlantısı kopmuş/.test(await p.note()) && (await p.kcal()) === 957, await p.note());
await p.click('[data-fs=card]'); await p.waitForTimeout(200);
check('düğme Ayarlar’daki FatSecret kartını açar', await p.isVisible('#fsRenew'));
await p.screenshot({ path: process.env.SHOTS ? `${process.env.SHOTS}/fs-kopuk.png` : undefined });
relay.fail = '';
await p.click('#fsRenew'); await p.waitForTimeout(400);
await p.fill('#fsCode', '12345'); relay.add(DAY, 7, 'Çorba', 43);
await p.click('#fsCodeForm button'); await p.waitForTimeout(700);
check('yeniden izin verince kurulum tekrarlanmadan bağlanır', (await p.kcal()) === 1000, [await p.kcal(), await p.textContent('#fsCard')]);
check('sayfa hatası yok (hatalar)', !p.errs.length, p.errs);
await p.context().close();

/* 4. Başka hesap: iki hafta bomboş */
const keep = relay.diary;
relay.diary = {};
p = await open();
check('hiç kayıt yoksa başka hesap olasılığı söylenir', /başka bir hesap açık olabilir/.test(await p.note()), await p.note());
await p.context().close();

/* 5. Parola kilidi açıkken */
relay.diary = { [DAY]: keep[DAY].slice(0, 1) };
p = await open();
await p.evaluate(async () => { const salt = crypto.getRandomValues(new Uint8Array(16)); lock = { key: await deriveKey('deneme', salt), salt }; await save(); });
relay.add(DAY, 20, 'Pilav', 200);
await p.clock.fastForward(61000); await p.waitForTimeout(500);
const raw = await p.evaluate(async () => { await saveChain; return localStorage.getItem(STORE_KEY); });
check('kilit açıkken de gelir ve şifreli saklanır', (await p.kcal()) === 350 && !/Pilav/.test(raw), await p.kcal());
await p.context().close();

/* 6. Bağlantısı olmayan */
p = await open({ link: null });
check('bağlantı yoksa satır görünmez', (await p.note()) === '' && !p.errs.length, [await p.note(), p.errs]);

await b.close(); relay.close(); web.close(); finish();
