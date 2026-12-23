'use strict';
/* Fotoğraftan tanıma penceresi.
   Sıra: 1) paketteki barkod (aynı karede besin tablosu varsa o da okunup karşılaştırılır)
   2) Claude (claude.ai sayfasında hesabınla, web sitesinde kendi API anahtarınla)
   3) besin tablosunu cihazda okuma  4) hiçbiri olmazsa elle giriş.
   Sonuç her zaman düzenlenebilir; onaylanmadan kaydedilmez.
   app.js'teki yardımcıları ($, K, data, commit, toast…) kullanır; açılışta çalıştırılmaz. */
/* global $, $$, K, esc, fmt, fmt1, commit, toast, switchTab, markDrankNow */

const VENDOR = 'vendor/';
const EMBEDDED = () => !document.querySelector('link[rel=manifest]'); // claude.ai sayfası: dış ağ ve vendor dosyaları yok
const scan = { open: false, run: 0, items: [], base: [], source: '', pending: {}, img: '', abort: null, touched: false };

/* ---------- görüntü ---------- */
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => resolve({ im, url });
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    im.src = url;
  });
}
/** Yeniden çizmek yönü düzeltir ve konum gibi üst verileri atar */
function drawTo(im, maxSide) {
  const k = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(im.naturalWidth * k));
  cv.height = Math.max(1, Math.round(im.naturalHeight * k));
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(im, 0, 0, cv.width, cv.height);
  return cv;
}
const toJpeg = (cv) => new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('image'))), 'image/jpeg', 0.86));
async function toBase64(blob) {
  const u8 = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}

/* ---------- kitaplıklar (yalnızca gerekince yüklenir) ---------- */
const scripts = {};
function loadScript(src) {
  scripts[src] ||= new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.onload = resolve;
    el.onerror = () => { delete scripts[src]; el.remove(); reject(new Error('network')); };
    document.head.append(el);
  });
  return scripts[src];
}
const vendorUrl = (f) => new URL(VENDOR + f, location.href).href;

async function readBarcode(im) {
  await loadScript(vendorUrl('scan-lib.js'));
  for (const side of [1600, 3000]) {
    const cv = drawTo(im, side);
    const codes = await window.KalScanLib.findBarcodes(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height), vendorUrl('zxing_reader.wasm'));
    const code = codes.find(K.validBarcode);
    if (code) return code;
  }
  return null;
}

async function lookupBarcode(code, signal) {
  const own = K.ownByBarcode(data, code);
  if (own) return { result: own, name: '' };
  const res = await fetch(K.offUrl(code), { signal: anySignal(signal, 12000) });
  if (res.status === 404) return { result: null, name: '' };
  if (!res.ok) throw new Error('network');
  return K.parseOffProduct(await res.json(), code);
}
function anySignal(signal, ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  signal.addEventListener('abort', () => { clearTimeout(t); c.abort(); });
  return c.signal;
}

/* Etiket okuyucu ayrı iş parçacığında çalışır; model dosyaları ilk kullanımda iner ve önbellekte kalır */
const LABEL_SIDE = 3400;
let ocr = null;
function stopOcr() {
  if (!ocr) return;
  ocr.worker.terminate();
  for (const w of ocr.waiting.values()) w.reject(new Error('stopped'));
  ocr = null;
}
function askOcr(msg, onLoad) {
  if (!ocr) {
    const worker = new Worker(vendorUrl('label/worker.js'), { type: 'module' });
    ocr = { worker, waiting: new Map(), n: 0 };
    worker.onmessage = ({ data: m }) => {
      const w = ocr && ocr.waiting.get(m.id);
      if (!w) return;
      if (m.p !== undefined) { w.onLoad(m.p); return; }
      ocr.waiting.delete(m.id);
      if (m.error) w.reject(new Error(m.error)); else w.resolve(m.ok);
    };
    worker.onerror = () => { if (ocr && ocr.worker === worker) { const all = [...ocr.waiting.values()]; stopOcr(); all.forEach((w) => w.reject(new Error('network'))); } };
  }
  return new Promise((resolve, reject) => {
    const id = ++ocr.n;
    ocr.waiting.set(id, { resolve, reject, onLoad });
    ocr.worker.postMessage({ id, base: vendorUrl('label/'), ...msg }, msg.image ? [msg.image.data.buffer] : []);
  });
}
/** Besin tablosunu cihazda okur: { result, crop } ya da null. crop: tablonun kesilmiş, düzeltilmiş görüntüsü */
async function readLabel(im, signal, onProgress = () => {}) {
  const stop = () => stopOcr();
  signal.addEventListener('abort', stop, { once: true });
  try {
    const cv = drawTo(im, LABEL_SIDE);
    let image = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
    let rot = 0;
    const read = await K.readLabelPage(async (req) => {
      const first = image ? { image } : {};
      image = null;
      const page = await askOcr({ ...req, ...first }, (p) => p < 1 && onProgress(p));
      rot = page.rot;
      return page;
    }, () => onProgress());
    if (signal.aborted) throw new Error('stopped');
    return read && { result: K.labelResult(read), crop: read.region ? await cropTable(cv, read.region, rot) : null };
  } finally {
    signal.removeEventListener('abort', stop);
  }
}
/** Tabloyu fotoğraftan keser; rot: fotoğrafın saat yönünde kaç çeyrek tur çevrildiği */
async function cropTable(cv, g, rot) {
  const W = rot % 2 ? cv.height : cv.width, H = rot % 2 ? cv.width : cv.height;
  const pad = Math.round(Math.max(g.w, g.h) * 0.02);
  const x = Math.max(0, g.x - pad), y = Math.max(0, g.y - pad);
  const w = Math.min(W - x, g.w + 2 * pad), h = Math.min(H - y, g.h + 2 * pad);
  if (w < 20 || h < 20) return null;
  const k = Math.min(1, 1400 / Math.max(w, h));
  const out = document.createElement('canvas');
  out.width = Math.round(w * k);
  out.height = Math.round(h * k);
  const cx = out.getContext('2d');
  cx.scale(k, k);
  cx.translate(W / 2 - x, H / 2 - y);
  cx.rotate((rot * Math.PI) / 2);
  cx.drawImage(cv, -cv.width / 2, -cv.height / 2);
  return toJpeg(out);
}

/* ---------- Claude ---------- */
let samplePromise = null;
/** claude.ai sayfasında açıksa kullanıcının kendi hesabıyla sorar; yoksa null */
function getSample() {
  samplePromise ||= (async () => {
    try {
      const sample = window.claude && window.claude.use ? await window.claude.use('sample') : null;
      return sample && (await sample.limits()).images ? sample : null;
    } catch { return null; }
  })();
  return samplePromise;
}
const aiReady = async () => !!data.aiKey || !!(await getSample());

function claudeClient(key) {
  const { Anthropic } = window.KalScanLib;
  // Anahtar kullanıcının kendisine ait ve yalnızca kendi cihazında durur; araya giren bir sunucu yok
  return new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 120000 });
}
let aiModel = '';
async function findModel(client, signal) {
  if (!aiModel) {
    const page = await client.models.list({ limit: 50 }, { signal });
    aiModel = K.pickVisionModel(page.data.map((m) => m.id)) || '';
  }
  if (!aiModel) throw new Error('model');
  return aiModel;
}

async function askClaude(im, signal) {
  const jpeg = await toJpeg(drawTo(im, K.VISION_SIDE));
  const sample = data.aiKey ? null : await getSample();
  if (sample) return K.parseVision(await sample.json(K.VISION_PROMPT_JSON, { images: jpeg, signal }));
  await loadScript(vendorUrl('scan-lib.js'));
  const client = claudeClient(data.aiKey);
  const model = await findModel(client, signal);
  const msg = await client.beta.messages.create({ ...K.visionRequest(model, await toBase64(jpeg)), betas: [K.VISION_BETA] }, { signal });
  const out = K.parseVisionMessage(msg);
  if (!out) throw new Error(msg.stop_reason === 'refusal' ? 'refused' : 'unusable');
  return out;
}

function aiErrorText(e) {
  if (e && e.status === 401) return 'Claude API anahtarın kabul edilmedi. Ayarlar\'dan kontrol et.';
  if (e && e.status === 403) return 'Claude API anahtarının bu işlem için izni yok.';
  if (e && e.status === 400 && /credit|billing/i.test(e.message)) return 'Claude API hesabında kredi kalmamış.';
  if (e && (e.status === 429 || e.code === 'rate_limited')) return 'Claude kullanım sınırına ulaşıldı. Biraz sonra yeniden dene.';
  if (e && (e.code === 'not_granted' || e.code === 'sampling_disabled')) return 'Bu sayfanın Claude\'u kullanmasına izin verilmedi.';
  if (e && (e.code === 'refused' || e.message === 'refused')) return 'Claude bu fotoğrafı yanıtlamadı. Başka bir açıdan dene.';
  if (e && e.code === 'image_rejected') return 'Fotoğraf açılamadı. Başka bir fotoğraf dene.';
  return 'Claude\'a ulaşılamadı. İnternetini kontrol edip yeniden dene.';
}

/* ---------- akış ---------- */
const setStatus = (msg, busy = false) => {
  $('#scanStatus').textContent = msg;
  $('#scanBox').classList.toggle('busy', busy);
};

function openScan() {
  scan.open = true;
  scan.pending = {};
  scan.items = [];
  $('#scanBox').hidden = false;
  setStatus('Yemeğin, paketin, barkodun ya da besin tablosunun fotoğrafını çek.');
  showScanImage('');
  renderScan();
  $('#scanClose').focus();
}
/** FatSecret'ten kopyalanıp yemek kutusuna yapıştırılan satır */
function openPasted(r) {
  openScan();
  showResult(r, r.note);
}
function closeScan() {
  scan.run++;
  if (scan.abort) scan.abort.abort();
  scan.open = false;
  stopOcr(); // belleği bırak
  scan.items = [];
  showScanImage('');
  $('#scanBox').hidden = true;
}
function showScanImage(url, table = false) {
  if (scan.img) URL.revokeObjectURL(scan.img);
  scan.img = url;
  $('#scanImgBtn').hidden = !url;
  $('#scanImgBtn').classList.toggle('table', table);
  setImgBig(false);
  $('#scanImg').alt = table ? 'Fotoğraftaki besin tablosu' : 'Seçtiğin fotoğraf';
  if (url) $('#scanImg').src = url; else $('#scanImg').removeAttribute('src');
}

function setImgBig(on) {
  $('#scanImgBtn').classList.toggle('big', on);
  $('#scanImgBtn').setAttribute('aria-label', on ? 'Fotoğrafı küçült' : 'Fotoğrafı büyüt');
}

const CHECK_LABEL = 'Tabloyu tam emin okuyamadım. Rakamları yukarıdaki tabloyla karşılaştırıp düzelt ya da daha yakından, düz ve ışıklı bir fotoğraf çek.';
const OK_LABEL = 'Besin tablosundan okundu; kalori ile makrolar birbirini tutuyor.';

async function scanFile(file) {
  if (!file) return;
  if (!scan.open) openScan();
  const run = ++scan.run;
  if (scan.abort) scan.abort.abort();
  const { signal } = (scan.abort = new AbortController());
  const alive = () => run === scan.run && scan.open;
  scan.items = [];
  setStatus('Fotoğraf hazırlanıyor…', true);
  renderScan();

  let im;
  try {
    const l = await loadImage(file);
    if (!alive()) { URL.revokeObjectURL(l.url); return; }
    im = l.im;
    showScanImage(l.url);
  } catch {
    if (alive()) setStatus('Bu dosya açılamadı. JPEG ya da PNG bir fotoğraf seç.');
    return;
  }

  const pend = scan.pending; // önceki fotoğrafta okunan barkod ya da ad
  let why = '';
  const done = (r, msg) => {
    if (!alive()) return;
    if (r.items.length === 1) {
      r.items[0] = { ...r.items[0], name: r.items[0].name || pend.name || '', ...(pend.code ? { barcode: r.items[0].barcode || pend.code } : {}) };
    }
    showResult(r, msg);
  };

  // 1) Barkod
  if (!EMBEDDED()) {
    setStatus('Barkod aranıyor…', true);
    let code = null;
    try { code = await readBarcode(im); } catch { why = 'Barkod okuyucu yüklenemedi. '; }
    if (!alive()) return;
    if (code) {
      pend.code = code;
      setStatus(`Barkod ${code} aranıyor…`, true);
      try {
        const { result, name } = await lookupBarcode(code, signal);
        if (!alive()) return;
        if (name) pend.name = name;
        if (result) {
          done(result, result.source === 'own' ? 'Bu ürünü daha önce kaydetmiştin.' : 'Barkoddan bulundu (Open Food Facts).');
          await compareLabel(im, result, signal, alive);
          return;
        }
        why = `Barkodu okudum (${code}) ama ürün veritabanında ${name ? `“${name}” için besin değeri` : 'bu ürün'} yok. `;
      } catch {
        if (!alive()) return;
        why = `Barkodu okudum (${code}) ama ürün veritabanına ulaşamadım. `;
      }
    }
  }

  // 2) Claude
  const ai = await aiReady();
  if (!alive()) return;
  if (ai) {
    setStatus('Claude fotoğrafa bakıyor. Bir dakika kadar sürebilir…', true);
    try {
      const r = await askClaude(im, signal);
      if (!alive()) return;
      if (r.items.length) {
        // Tablodan aktardığı rakamlar birbirini tutmuyorsa cihazdaki okuyucu da bakar
        if (r.read && r.check && r.items.length === 1 && !EMBEDDED()) {
          setStatus('Tablo bir kez daha okunuyor…', true);
          const l = await readLabel(im, signal).catch(() => null);
          if (!alive()) return;
          const m = K.mergeLabel(l && l.result, r);
          if (m.used !== 'other') {
            if (l.crop) showScanImage(URL.createObjectURL(l.crop), true);
            return done(m.result, OK_LABEL);
          }
        }
        const from = r.read ? 'Claude tablodan okudu.' : 'Claude\'un tahmini.';
        return done(r, r.note ? `${from} ${r.note}` : from);
      }
      why = 'Claude fotoğrafta yiyecek göremedi. ';
    } catch (e) {
      if (!alive()) return;
      why = aiErrorText(e) + ' ';
    }
  }

  // 3) Besin tablosunu cihazda oku
  if (!EMBEDDED()) {
    setStatus('Besin tablosu aranıyor…', true);
    try {
      const l = await readLabel(im, signal, (p) => alive() && setStatus(p === undefined ? 'Besin tablosu okunuyor…' : `Etiket okuyucu hazırlanıyor (yalnızca ilk seferde, yaklaşık 11 MB)… %${Math.round(p * 100)}`, true));
      if (!alive()) return;
      if (l) {
        if (l.crop) showScanImage(URL.createObjectURL(l.crop), true);
        return done(l.result, l.result.check ? CHECK_LABEL : OK_LABEL);
      }
    } catch {
      if (!alive()) return;
      why ||= 'Etiket okuyucu yüklenemedi. ';
    }
  }

  // 4) Elle
  scan.needAi = !ai;
  const tip = pend.code && !ai
    ? 'Paketin arkasındaki besin tablosunu yakından çek: tablo kareyi doldursun, düz ve net olsun. Değerleri aşağıya da yazabilirsin.'
    : ai ? 'Başka bir fotoğraf çek ya da değerleri aşağıya yaz.'
      : 'Barkod ya da okunur bir besin tablosu bulamadım. Paketse tabloyu yakından çek: kareyi doldursun, düz ve net olsun. Tabaktaki yemekse Claude\'u açman gerekiyor. Değerleri aşağıya da yazabilirsin.';
  done({ source: 'manual', items: [K.emptyScanItem()] }, why + tip);
}

/** Barkoddan gelen değerleri, aynı karede besin tablosu varsa onunla karşılaştırır; paketin kendisi esastır */
async function compareLabel(im, found, signal, alive) {
  let l = null;
  try { l = await readLabel(im, signal); } catch { return; }
  // Bu arada rakamlara dokunulduysa ya da eklendiyse karışma
  if (!l || !alive() || scan.touched) return;
  const { result, used } = K.mergeLabel(l.result, found);
  if (used === 'other') return;
  if (l.crop) showScanImage(URL.createObjectURL(l.crop), true);
  const name = scan.items[0].name;
  const own = found.source === 'own';
  if (used === 'same') { setStatus(`${own ? 'Bu ürünü daha önce kaydetmiştin' : 'Barkoddan bulundu'}; paketteki tablo da aynı değerleri gösteriyor.`); return; }
  result.items[0].name = name || result.items[0].name;
  showResult(result, own
    ? 'Kayıtlı değerin paketteki tabloyla uyuşmuyor. Paketteki değerleri yazdım; eklersen kaydın da düzelir.'
    : 'Ürün barkoddan bulundu, ama paketteki tablo farklı. Paketteki değerleri yazdım.');
}

/** Yemek listede tam karşılığıyla varsa kişisel listeye yeniden yazmaya gerek yok */
function knownFood(name) {
  const r = K.parseMealText(name);
  return r.items.length === 1 && !r.items[0].estimate && !r.unknown.length;
}

function showResult(r, msg) {
  scan.items = r.items;
  scan.base = r.items.map((i) => i.grams);
  scan.source = r.source;
  scan.touched = false;
  if (r.source !== 'manual') scan.needAi = false;
  $('#scanLearn').checked = true;
  setStatus(msg + (r.check && r.source !== 'label' ? ' Kalori ile makrolar birbirini tam tutmuyor, kontrol et.' : ''));
  renderScan();
}

/* ---------- düzenleme ---------- */
const FIELDS = [['kcal', 'kcal'], ['p', 'Protein'], ['c', 'Karb.'], ['f', 'Yağ']];
const show = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const readNum = (s) => { const n = Number(String(s).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : 0; };

/** Tablodan okunan üründe ad zorunlu değil; adsız eklenen, kişisel listeye yazılmaz */
const nameless = () => scan.items.length === 1 && scan.items[0].per100.kcal > 0 && (scan.source === 'label' || scan.source === 'claude');
/** Etiketle karşılaştırmak için 100 g karşılığı */
const perText = (it) => (['label', 'barcode', 'claude'].includes(scan.source) && it.grams !== 100 && it.per100.kcal > 0
  ? `100 ${it.unit}: ${fmt(Math.round(it.per100.kcal))} kcal · P ${show(it.per100.p)} · K ${show(it.per100.c)} · Y ${show(it.per100.f)}` : '');

function renderScan() {
  const box = $('#scanItems');
  const has = scan.items.length > 0;
  box.innerHTML = scan.items.map((it, i) => `
    <div class="sc-item" data-i="${i}">
      <div class="sc-row">
        <input type="text" data-f="name" value="${esc(it.name)}" placeholder="${nameless() ? 'Ürünün adı (boş kalabilir)' : 'Yemeğin adı'}" aria-label="Yemeğin adı" maxlength="80" />
        ${scan.items.length > 1 ? '<button type="button" class="del" data-del aria-label="Çıkar">✕</button>' : ''}
      </div>
      <div class="sc-row">
        <label class="sc-amt">Miktar (${it.unit}) <input type="text" inputmode="decimal" data-f="grams" value="${show(it.grams)}" /></label>
        ${[['0.5', '½'], ['1', '1×'], ['2', '2×']].map(([v, l]) => `<button type="button" class="chip-btn" data-mul="${v}" aria-label="Porsiyon ${l}">${l}</button>`).join('')}
      </div>
      <div class="sc-grid">${FIELDS.map(([f, l]) => `<label>${l}<input type="text" inputmode="decimal" data-f="${f}" value="${show(it[f])}" /></label>`).join('')}</div>
      <p class="sc-per" data-per>${perText(it)}</p>
    </div>`).join('');
  $('#scanForm').hidden = !has;
  $('#scanAi').hidden = !(scan.needAi && has && !EMBEDDED());
  $('#scanFs').hidden = scan.source !== 'manual';
  $('#scanFs').href = K.fatsecretUrl((scan.items[0] || {}).name || scan.pending.name || '');
  $('#scanLearnWrap').hidden = scan.source === 'own';
  renderScanFoot();
}
function renderScanFoot() {
  $('#scanMeal').innerHTML = K.MEAL_ORDER.map((m) => `<button type="button" data-meal="${m}" class="${m === mealSel ? 'on' : ''}" aria-pressed="${m === mealSel}">${K.MEALS[m]}</button>`).join('');
  const ok = scan.items.filter((i) => (i.name.trim() || nameless()) && i.grams > 0);
  const btn = $('#scanAdd');
  btn.disabled = !ok.length || ok.length < scan.items.length;
  btn.textContent = btn.disabled ? (scan.items.some((i) => !i.name.trim() && !nameless()) ? 'Önce yemeğin adını yaz' : 'Ekle') : `${fmt(ok.reduce((s, i) => s + i.kcal, 0))} kcal ekle`;
}

function bindScan() {
  const pick = (e) => { const f = e.target.files[0]; e.target.value = ''; scanFile(f); };
  $$('[data-scan-file]').forEach((inp) => (inp.onchange = pick));
  $('#scanClose').onclick = closeScan;
  $('#scanImgBtn').onclick = () => setImgBig(!$('#scanImgBtn').classList.contains('big'));
  $('#scanItems').addEventListener('input', (e) => {
    const row = e.target.closest('[data-i]'), f = e.target.dataset.f;
    if (!row || !f) return;
    const i = Number(row.dataset.i);
    scan.touched ||= f !== 'name';
    if (f === 'name') {
      const pasted = K.parseFatsecret(e.target.value);
      if (pasted) { showResult(pasted, pasted.note); return; }
      scan.items[i] = { ...scan.items[i], name: e.target.value };
      $('#scanFs').href = K.fatsecretUrl(e.target.value);
    }
    else {
      const v = readNum(e.target.value);
      scan.items[i] = f === 'grams' ? K.setScanGrams(scan.items[i], v) : K.setScanValue(scan.items[i], f, v);
      // Yazılan kutuya dokunmadan ötekileri tazele
      row.querySelectorAll('[data-f]').forEach((el) => { if (el !== e.target && el.dataset.f !== 'name') el.value = show(scan.items[i][el.dataset.f]); });
      row.querySelector('[data-per]').textContent = perText(scan.items[i]);
    }
    renderScanFoot();
  });
  $('#scanItems').addEventListener('click', (e) => {
    const row = e.target.closest('[data-i]');
    if (!row) return;
    const i = Number(row.dataset.i);
    const mul = e.target.closest('[data-mul]');
    scan.touched = true;
    if (mul) scan.items[i] = K.setScanGrams(scan.items[i], scan.base[i] * Number(mul.dataset.mul));
    else if (e.target.closest('[data-del]')) { scan.items.splice(i, 1); scan.base.splice(i, 1); } else return;
    renderScan();
  });
  $('#scanMeal').onclick = (e) => {
    const b = e.target.closest('[data-meal]');
    if (!b) return;
    mealSel = b.dataset.meal;
    mealPinned = true;
    renderMealSeg();
    renderScanFoot();
  };
  $('#scanForm').onsubmit = (e) => {
    e.preventDefault();
    if ($('#scanAdd').disabled) return;
    const learn = $('#scanLearn').checked && scan.source !== 'own';
    let next = data;
    for (const it of scan.items) {
      const named = !!it.name.trim();
      next = K.addScanItems(next, viewKey, [named ? it : { ...it, name: 'Paketli ürün' }], mealSel, named && learn && !(scan.source === 'claude' && knownFood(it.name)));
    }
    const kcal = scan.items.reduce((s, i) => s + i.kcal, 0);
    if (scan.items.some((i) => i.unit === 'ml')) markDrankNow(viewKey);
    closeScan();
    switchTab('today');
    commit(next, `Eklendi: ${fmt(kcal)} kcal`);
  };
  $('#scanAi').onclick = () => { closeScan(); switchTab('settings'); $('#aiCard').scrollIntoView({ block: 'start' }); };

  // Ayarlar
  $('#aiForm').onsubmit = async (e) => {
    e.preventDefault();
    const key = $('#aiKey').value.trim();
    if (!key) { toast('Anahtarı yapıştır'); return; }
    $('#aiSave').disabled = true;
    $('#aiMsg').textContent = 'Anahtar deneniyor…';
    try {
      await loadScript(vendorUrl('scan-lib.js'));
      aiModel = '';
      await findModel(claudeClient(key));
      $('#aiKey').value = '';
      commit({ ...data, aiKey: key }, 'Anahtar kaydedildi');
      renderAiSettings();
    } catch (err) {
      $('#aiMsg').textContent = aiErrorText(err) + ' Anahtar kaydedilmedi.';
    }
    $('#aiSave').disabled = false;
  };
  $('#aiRemove').onclick = () => {
    const { aiKey: _drop, ...rest } = data;
    commit(rest, 'Anahtar silindi');
    renderAiSettings();
  };
}

async function renderAiSettings() {
  const on = !!data.aiKey;
  const emb = EMBEDDED();
  $('#aiForm').hidden = emb;
  $('#aiRemove').hidden = !on;
  $('#aiSave').textContent = on ? 'Anahtarı değiştir' : 'Kaydet ve dene';
  $('#aiMsg').textContent = emb
    ? 'Bu sayfada fotoğraflar Claude hesabınla tanınır; anahtar gerekmez, kendi kullanım hakkından düşer. İlk kullanımda Claude izin sorar.'
    : on ? 'Claude açık: tabaktaki yemekleri ve barkodu olmayan paketleri de tanır.' : 'Claude kapalı: şu an barkod ve besin tablosu tanınıyor.';
}

/* ---------- kaydedilen yemekler (Ayarlar) ---------- */
function renderMyFoods() {
  const all = K.customFoodList(data);
  $('#foodsCard').hidden = !all.length;
  $('#foodsFind').hidden = all.length < 9;
  const q = K.foldText($('#foodsFind').value.trim());
  const list = all.filter(([n]) => K.foldText(n).includes(q));
  $('#foodsList').innerHTML = list.map(([name, v]) => {
    const o = typeof v === 'object' ? v : { kcal: v, p: 0, c: 0, f: 0, grams: 0 };
    const unit = o.unit || 'g';
    const f = (k, l, val) => `<label>${l}<input type="text" inputmode="decimal" name="${k}" value="${val}" /></label>`;
    return `<details class="mf" data-name="${esc(name)}">
      <summary><b>${esc(name)}</b><span>${o.grams ? `${show(o.grams)} ${unit}` : '1 porsiyon'} · ${fmt(o.kcal)} kcal</span></summary>
      <form novalidate>
        ${f('grams', `Miktar (${unit})`, o.grams ? show(o.grams) : '')}
        <div class="sc-grid">${FIELDS.map(([k, l]) => f(k, l, show(o[k]))).join('')}</div>
        <p class="err" role="alert"></p>
        <div class="btn-row"><button type="submit" class="btn">Kaydet</button><button type="button" class="btn danger" data-drop>Sil</button></div>
      </form>
    </details>`;
  }).join('') || '<p class="hint">Bu adda kayıtlı yemek yok.</p>';
}
function bindMyFoods() {
  $('#foodsFind').oninput = renderMyFoods;
  $('#foodsList').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = e.target.closest('[data-name]').dataset.name;
    const v = Object.fromEntries(['grams', 'kcal', 'p', 'c', 'f'].map((k) => [k, readNum(e.target.elements[k].value)]));
    const next = K.editCustomFood(data, name, v);
    if (!next) { e.target.querySelector('.err').textContent = v.grams ? 'Değerler tutmuyor: makroların toplamı miktarı geçemez.' : 'Makro yazmak için miktarı da yaz.'; return; }
    commit(next, 'Kayıt düzeltildi');
    renderMyFoods();
  });
  $('#foodsList').addEventListener('click', async (e) => {
    if (!e.target.closest('[data-drop]')) return;
    const name = e.target.closest('[data-name]').dataset.name;
    if (!(await askConfirm(`“${name}” kaydı silinsin mi? Günlüğündeki kayıtlar kalır.`))) return;
    commit(K.removeCustomFood(data, name), 'Kayıt silindi');
    renderMyFoods();
  });
}
