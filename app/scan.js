'use strict';
/* Fotoğraftan tanıma penceresi.
   Sıra: 1) paketteki barkod  2) Claude (claude.ai sayfasında hesabınla, web sitesinde kendi API anahtarınla)
   3) anahtar yoksa besin tablosunu cihazda okuma  4) hiçbiri olmazsa elle giriş.
   Sonuç her zaman düzenlenebilir; onaylanmadan kaydedilmez.
   app.js'teki yardımcıları ($, K, data, commit, toast…) kullanır; açılışta çalıştırılmaz. */
/* global $, $$, K, esc, fmt, fmt1, commit, toast, switchTab, markDrankNow */

const VENDOR = 'vendor/';
const EMBEDDED = () => !document.querySelector('link[rel=manifest]'); // claude.ai sayfası: dış ağ ve vendor dosyaları yok
const scan = { open: false, run: 0, items: [], base: [], source: '', pending: {}, img: '', abort: null };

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
/** Yazı okuma için gri ton, biraz karşıtlık (Safari canvas filtresini desteklemez) */
function drawForOcr(im) {
  const cv = drawTo(im, 2000);
  const cx = cv.getContext('2d');
  const px = cx.getImageData(0, 0, cv.width, cv.height);
  const d = px.data;
  for (let i = 0; i < d.length; i += 4) {
    let g = ((d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) / 256 - 128) * 1.35 + 128;
    g = g < 0 ? 0 : g > 255 ? 255 : g;
    d[i] = d[i + 1] = d[i + 2] = g;
  }
  cx.putImageData(px, 0, 0);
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

let ocrWorker = null;
async function readLabel(im, onProgress) {
  await loadScript(vendorUrl('ocr/tesseract.min.js'));
  if (!ocrWorker) {
    const dir = vendorUrl('ocr');
    ocrWorker = await window.Tesseract.createWorker('tur', 1, {
      workerPath: `${dir}/worker.min.js`, corePath: dir, langPath: dir, workerBlobURL: false,
      logger: (m) => ocrProgress(m),
    });
    await ocrWorker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
  }
  ocrProgress = (m) => { if (m.status === 'recognizing text') onProgress(m.progress); };
  const cv = drawForOcr(im);
  let best = null;
  // Önce yerel eşikleme (gölgeli ve koyu zeminli etiketler), olmazsa genel eşikleme
  for (const method of ['2', '0']) {
    await ocrWorker.setParameters({ thresholding_method: method });
    const { data: out } = await ocrWorker.recognize(cv);
    const r = K.parseNutritionLabel(out.text);
    if (r && !r.check) return r;
    best ||= r;
  }
  return best;
}
let ocrProgress = () => {};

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
  const jpeg = await toJpeg(drawTo(im, 1568));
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
  scan.items = [];
  showScanImage('');
  $('#scanBox').hidden = true;
}
function showScanImage(url) {
  if (scan.img) URL.revokeObjectURL(scan.img);
  scan.img = url;
  $('#scanImg').hidden = !url;
  if (url) $('#scanImg').src = url; else $('#scanImg').removeAttribute('src');
}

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
        if (result) return done(result, result.source === 'own' ? 'Bu ürünü daha önce kaydetmiştin.' : 'Barkoddan bulundu (Open Food Facts).');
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
      if (r.items.length) return done(r, r.note ? `Claude'un tahmini. ${r.note}` : 'Claude\'un tahmini.');
      why = 'Claude fotoğrafta yiyecek göremedi. ';
    } catch (e) {
      if (!alive()) return;
      why = aiErrorText(e) + ' ';
    }
  }

  // 3) Besin tablosunu cihazda oku
  if (!EMBEDDED()) {
    setStatus('Besin tablosu aranıyor. İlk seferde yaklaşık 6 MB iner…', true);
    try {
      const r = await readLabel(im, (p) => alive() && setStatus(`Yazılar okunuyor… %${Math.round(p * 100)}`, true));
      if (!alive()) return;
      if (r) return done(r, 'Etiketten okundu. Rakamları paketle karşılaştır.');
    } catch {
      if (!alive()) return;
      why ||= 'Yazı okuyucu yüklenemedi. ';
    }
  }

  // 4) Elle
  scan.needAi = !ai;
  const tip = pend.code && !ai
    ? 'Paketin arkasındaki besin tablosunu yakından çek ya da değerleri aşağıya yaz.'
    : ai ? 'Başka bir fotoğraf çek ya da değerleri aşağıya yaz.'
      : 'Barkod ya da besin tablosu bulamadım. Paketse tabloyu yakından çek; tabaktaki yemekse Claude\'u açman gerekiyor. Değerleri aşağıya da yazabilirsin.';
  done({ source: 'manual', items: [K.emptyScanItem()] }, why + tip);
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
  if (r.source !== 'manual') scan.needAi = false;
  $('#scanLearn').checked = true;
  setStatus(msg + (r.check ? ' Kalori ile makrolar birbirini tam tutmuyor, kontrol et.' : ''));
  renderScan();
}

/* ---------- düzenleme ---------- */
const FIELDS = [['kcal', 'kcal'], ['p', 'Protein'], ['c', 'Karb.'], ['f', 'Yağ']];
const show = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const readNum = (s) => { const n = Number(String(s).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : 0; };

function renderScan() {
  const box = $('#scanItems');
  const has = scan.items.length > 0;
  box.innerHTML = scan.items.map((it, i) => `
    <div class="sc-item" data-i="${i}">
      <div class="sc-row">
        <input type="text" data-f="name" value="${esc(it.name)}" placeholder="Yemeğin adı" aria-label="Yemeğin adı" maxlength="80" />
        ${scan.items.length > 1 ? '<button type="button" class="del" data-del aria-label="Çıkar">✕</button>' : ''}
      </div>
      <div class="sc-row">
        <label class="sc-amt">Miktar (${it.unit}) <input type="text" inputmode="decimal" data-f="grams" value="${show(it.grams)}" /></label>
        ${[['0.5', '½'], ['1', '1×'], ['2', '2×']].map(([v, l]) => `<button type="button" class="chip-btn" data-mul="${v}" aria-label="Porsiyon ${l}">${l}</button>`).join('')}
      </div>
      <div class="sc-grid">${FIELDS.map(([f, l]) => `<label>${l}<input type="text" inputmode="decimal" data-f="${f}" value="${show(it[f])}" /></label>`).join('')}</div>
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
  const ok = scan.items.filter((i) => i.name.trim() && i.grams > 0);
  const btn = $('#scanAdd');
  btn.disabled = !ok.length || ok.length < scan.items.length;
  btn.textContent = btn.disabled ? (scan.items.some((i) => !i.name.trim()) ? 'Önce yemeğin adını yaz' : 'Ekle') : `${fmt(ok.reduce((s, i) => s + i.kcal, 0))} kcal ekle`;
}

function bindScan() {
  const pick = (e) => { const f = e.target.files[0]; e.target.value = ''; scanFile(f); };
  $$('[data-scan-file]').forEach((inp) => (inp.onchange = pick));
  $('#scanClose').onclick = closeScan;
  $('#scanItems').addEventListener('input', (e) => {
    const row = e.target.closest('[data-i]'), f = e.target.dataset.f;
    if (!row || !f) return;
    const i = Number(row.dataset.i);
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
    }
    renderScanFoot();
  });
  $('#scanItems').addEventListener('click', (e) => {
    const row = e.target.closest('[data-i]');
    if (!row) return;
    const i = Number(row.dataset.i);
    const mul = e.target.closest('[data-mul]');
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
      next = K.addScanItems(next, viewKey, [it], mealSel, learn && !(scan.source === 'claude' && knownFood(it.name)));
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
    : on ? 'Claude açık: barkodu olmayan paketleri ve tabaktaki yemekleri de tanır.' : 'Claude kapalı: şu an barkod ve besin tablosu tanınıyor.';
}
