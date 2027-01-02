/* Yeni ada ve simgeye geçiş (yalnızca iPhone). app.js ile aynı genel kapsamı kullanır.
   iPhone, ana ekrana eklenmiş bir uygulamanın adını ve simgesini değiştirmez; yeniden eklenen uygulamanın kayıt alanı da ayrıdır.
   Bu yüzden eski simge bütün kayıtları panoya koyar, Safari ekleme adımlarını gösterir, yeni simge kayıtları panodan alır. */
'use strict';
const MOVE_GEN = '2'; // simgenin kaçıncı çizimi; simge dosyalarının adı değişirse artır
const MOVE_KEY = 'kal-simge'; // yok: eski simge · 'kopya': kayıtlar kopyalandı · 'sonra': ertelendi · '2': yeni simge · '2-tamam': yeni simge, kart kapandı
const MOVE_MARK = 'pazi1:';
let moveGot = null; // az önce gelen kayıtların özeti
let moveErr = '';
let moveManual = ''; // panoya yazılamadıysa elle kopyalanacak metin
let moveShown = null; // ekrandaki kartın durumu; null: daha çizilmedi

const moveFlag = () => { try { return localStorage.getItem(MOVE_KEY) ?? ''; } catch { return MOVE_GEN; } };
const setMoveFlag = (v) => { try { localStorage.setItem(MOVE_KEY, v); } catch { /* depolama kapalı */ } };
const newIcon = () => navigator.standalone === true && moveFlag().startsWith(MOVE_GEN);
const oldIcon = () => navigator.standalone === true && !newIcon();
const hasRecords = () => Object.values(data.days).some((d) => d.food.length || d.water.length)
  || [data.weights, data.workouts, data.measures].some((o) => Object.keys(o ?? {}).length) || !!data.fs;
const movePage = () => `${location.pathname.replace(/index\.html$/, '')}#pazi`;
const moveLink = () => `x-safari-${location.origin}${movePage()}`; // ana ekran uygulamasından Safari'yi açar

function moveState() {
  if (navigator.standalone === false) return location.hash === '#pazi' ? 'safari' : '';
  if (navigator.standalone !== true) return '';
  if (moveGot) return 'geldi';
  return { '': 'eski', kopya: 'kopya', [MOVE_GEN]: hasRecords() ? '' : 'yeni' }[moveFlag()] ?? '';
}

const moveHead = (title, text) => `<div class="mv-head"><img src="icon.svg" width="56" height="56" alt="" /><div><b>${title}</b><p>${text}</p></div></div>`;
const moveErrLine = () => (moveErr ? `<p class="mv-err" role="alert">${esc(moveErr)}</p>` : '');
const MOVE_CARDS = {
  eski: () => `${moveHead('Yeni ad, yeni simge: Pazı', `iPhone eski simgeyi kendisi değiştirmez, yeniden eklemen gerekir. Kayıtların${data.fs ? ' ve FatSecret bağlantın' : ''} yanında gelir.`)}
    ${moveManual ? `${moveErrLine()}<textarea id="moveText" rows="2" readonly aria-label="Kayıtların">${moveManual}</textarea>` : ''}
    <div class="btn-row">${moveManual ? '<button type="button" class="btn" data-mv="copied">Kopyaladım</button>' : '<button type="button" class="btn" data-mv="copy">Yeni simgeye geç</button>'}
      <button type="button" class="btn ghost" data-mv="later">Şimdi değil</button></div>`,
  kopya: () => `${moveHead('Kayıtların kopyalandı', 'Yenisine yapıştırana kadar başka bir şey kopyalama.')}
    <ol><li>Safari'de Pazı'yı ana ekrana ekle.</li><li>Yeni simgeyi aç, <b>Yapıştır</b>'a dokun.</li><li>Kayıtlarını orada görünce bu eski simgeyi sil. Buraya yazdıkların artık oraya geçmez.</li></ol>
    <div class="btn-row"><a class="btn" href="${esc(moveLink())}">Safari'yi aç</a><button type="button" class="btn ghost" data-mv="copy">Yeniden kopyala</button></div>
    <p class="hint">Safari açılmazsa bu adresi Safari'ye kendin yaz: <b>${esc(location.host + movePage())}</b></p>
    <button type="button" class="link-btn" data-mv="later">Vazgeç, eski simgede kalacağım</button>`,
  safari: () => `${moveHead('Pazı\'yı ana ekrana ekle', 'Dört kısa adım. Bu arada başka bir şey kopyalama, kayıtların panoda.')}
    <ol><li><b>Paylaş</b>'a dokun (kare içinde yukarı ok). Ekranda yoksa önce adresin yanındaki üç çizgiye ya da üç noktaya dokun.</li>
      <li><b>Ana Ekrana Ekle</b>'yi seç. Görünmüyorsa aşağı oklu düğmeye dokun ya da listeyi aşağı kaydır.</li>
      <li>Sağ üstteki <b>Ekle</b>'ye dokun.</li><li>Ana ekrandaki yeni simgeyi aç, <b>Yapıştır</b>'a dokun.</li></ol>`,
  yeni: () => `${moveHead('Eski simgeden mi geliyorsun?', 'Kopyaladığın kayıtları buraya al. Dokununca çıkan <b>Yapıştır</b> balonuna da dokun.')}
    ${moveErr ? `${moveErrLine()}<textarea id="movePaste" rows="2" placeholder="Buraya basılı tut, Yapıştır'a dokun" aria-label="Kopyaladığın kayıtlar"></textarea>` : ''}
    <div class="btn-row"><button type="button" class="btn" data-mv="paste">Yapıştır</button><button type="button" class="btn ghost" data-mv="fresh">Yeni başlıyorum</button></div>`,
  geldi: () => `${moveHead('Kayıtların burada', `${esc(moveGot.text)} Eski simgeyi artık silebilirsin.${moveGot.cleared ? '' : ' Kayıtların panoda da duruyor; başka bir şey kopyalayınca silinir.'}`)}
    <div class="btn-row">${notifSupported() && Notification.permission === 'default' ? '<button type="button" class="btn" data-mv="notif">Bildirimlere izin ver</button>' : ''}<button type="button" class="btn ghost" data-mv="ok">Tamam</button></div>`,
};
function renderMove() {
  const s = moveShown = moveState();
  const el = $('#moveCard');
  el.hidden = !s;
  el.innerHTML = s ? MOVE_CARDS[s]() : '';
  $('#aboutMove').hidden = !oldIcon();
}

/** Bütün kayıtlar, FatSecret bağlantısı ve anahtarlarla birlikte; parola kilidi açıksa şifreli */
const movePack = async () => MOVE_MARK + b64e(te.encode(JSON.stringify(lock ? await encryptJson(data, lock.key, lock.salt) : data)));
async function moveOut() {
  const pack = movePack();
  moveErr = moveManual = '';
  try {
    // Safari, yazma isteğinin dokunuşla aynı anda başlamasını ister; şifreleme sürerken metin söz olarak verilir
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': pack.then((t) => new Blob([t], { type: 'text/plain' })) })]);
  } catch {
    try { await navigator.clipboard.writeText(await pack); } catch {
      moveManual = await pack;
      moveErr = 'Kopyalanamadı. Kutuya dokun, Kopyala\'yı seç, sonra Kopyaladım\'a dokun.';
      setMoveFlag('');
      renderMove();
      return;
    }
  }
  moveCopied();
}
function moveCopied() {
  moveErr = moveManual = '';
  setMoveFlag('kopya');
  renderMove();
  location.href = moveLink(); // açılmazsa karttaki "Safari'yi aç" düğmesi ve adres kalır
}

const moveSummary = (d) => {
  const days = Object.values(d.days).filter((x) => x.food.length || x.water.length).length, kg = Object.keys(d.weights).length;
  const list = [days && `${days} günlük kayıt`, kg && `${kg} kilo ölçümü`, d.fs && 'FatSecret bağlantın'].filter(Boolean);
  return list.length ? `${list.length > 1 ? `${list.slice(0, -1).join(', ')} ve ${list[list.length - 1]}` : list[0]} geldi.` : 'Ayarların geldi.';
};
/** Kopyalanan kayıtları bu uygulamaya alır; olmadıysa nedenini döner */
async function moveIn(text) {
  const t = String(text ?? '').trim();
  if (!t.startsWith(MOVE_MARK)) return 'Kopyaladığın kayıtlar bulunamadı. Eski simgeyi aç, "Yeniden kopyala"ya dokun, sonra buraya dön.';
  let got, locked = null;
  try { got = JSON.parse(td.decode(b64d(t.slice(MOVE_MARK.length)))); } catch { got = null; }
  if (isEnvelope(got)) {
    const pw = await askPassword('Kayıtların parolayla kilitli. Parolanı gir.');
    const opened = pw == null ? null : await openEnvelope(got, pw);
    if (!opened) return pw == null ? 'Kayıtları almak için parolan gerekiyor.' : 'Parola yanlış. Yeniden dene.';
    got = opened.data;
    locked = { key: opened.key, salt: opened.salt };
  }
  if (!got?.days) return 'Kopya eksik görünüyor. Eski simgeyi aç, "Yeniden kopyala"ya dokun, sonra buraya dön.';
  if (hasRecords() && !(await askConfirm('Buradaki kayıtların yerine kopyaladıkların gelsin mi?', 'Getir'))) return 'Kayıtların değişmedi.';
  lock = locked ?? lock;
  viewKey = K.todayKey();
  moveErr = '';
  const fresh = newIcon(); // Ayarlar'daki kutuya eski simgede yapıştırılmış da olabilir: orada "eskisini sil" denmez
  if (fresh) setMoveFlag(`${MOVE_GEN}-tamam`);
  commit(K.migrate(got));
  await saveChain;
  let cleared = true;
  try { await navigator.clipboard.writeText('Pazı'); } catch { cleared = false; } // kayıtlar panoda kalmasın
  if (fresh) moveGot = { text: moveSummary(data), cleared };
  renderMove();
  toast('Kayıtların geldi');
  fsWake();
  return '';
}
async function movePaste(read) {
  let text = '';
  try { text = await read(); } catch { moveErr = 'Yapıştırma izni verilmedi. Yeniden dokunup çıkan Yapıştır balonuna bas.'; renderMove(); return; }
  moveErr = await moveIn(text);
  renderMove();
}

function bindMove() {
  // Kayıtsız ilk açılış: uygulama bu simgeyle eklenmiştir
  if (navigator.standalone === true && !moveFlag() && !hasRecords()) setMoveFlag(MOVE_GEN);
  $('#moveCard').addEventListener('click', async (e) => {
    const a = e.target.closest('[data-mv]')?.dataset.mv;
    if (a === 'copy') await moveOut();
    if (a === 'copied') moveCopied();
    if (a === 'later') { moveErr = moveManual = ''; setMoveFlag('sonra'); renderMove(); toast('Ayarlar\'ın en altından geçebilirsin'); }
    if (a === 'paste') await movePaste(() => navigator.clipboard.readText());
    if (a === 'fresh') { setMoveFlag(`${MOVE_GEN}-tamam`); renderMove(); }
    if (a === 'notif') { await requestPermission(); renderMove(); }
    if (a === 'ok') { moveGot = null; renderMove(); }
  });
  $('#moveCard').addEventListener('input', (e) => { if (e.target.id === 'movePaste' && e.target.value.trim()) { const t = e.target.value; movePaste(async () => t); } });
  $('#moveCard').addEventListener('focusin', (e) => { if (e.target.id === 'moveText') e.target.select(); });
  $('#aboutMove').onclick = () => { setMoveFlag(''); renderMove(); switchTab('today'); scrollTo(0, 0); };
  window.addEventListener('hashchange', renderMove);
}

/** Ayarlar'ın altındaki ad ve sürüm satırı; sürüm, önbelleğin adından okunur */
async function renderAbout() {
  let v = 0;
  try { v = Math.max(0, ...(await caches.keys()).map((k) => Number(/^kal-v(\d+)$/.exec(k)?.[1] ?? 0))); } catch { /* önbellek yok */ }
  $('#aboutVer').textContent = v ? `Sürüm ${v}` : '';
}
