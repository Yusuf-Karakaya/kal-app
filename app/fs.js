/* FatSecret günlüğünü aktarma (Ayarlar kartı, Bugün düğmesi, otomatik eşitleme). Aracı sunucu: worker/ */
'use strict';
const FS_DEPLOY = 'https://deploy.workers.cloudflare.com/?url=https://github.com/Yusuf-Karakaya/kal-app/tree/main/worker';
const FS_ATTR = '<a class="fs-attr" href="https://platform.fatsecret.com" target="_blank" rel="noopener noreferrer">Powered by fatsecret Platform API</a>';
const FS_EVERY = 10 * 60000;
let fsBusy = false;
let fsMsg = '';
let fsTried = 0;
// Tek dosyalık sürüm (claude.ai sayfası) dış sunucuya bağlanamaz
const fsPossible = () => !!document.querySelector('link[rel=manifest]');

async function fsSync(manual) {
  if (!K.fsConnected(data) || fsBusy || !fsPossible()) return;
  if (!manual && (Date.now() - Math.max(fsTried, data.fs.last || 0) < FS_EVERY || navigator.onLine === false)) return;
  fsBusy = true;
  fsTried = Date.now();
  fsMsg = '';
  renderFs();
  try {
    const snap = manual ? { ...data, fs: { ...data.fs, synced: {} } } : data;
    const days = await K.fsFetch(snap);
    if (!data.fs || data.fs.token !== snap.fs.token) return; // bu arada bağlantı kesildi
    const r = K.applyFsDays(data, days);
    commit(r.data, r.added ? `FatSecret'ten ${r.added} kayıt alındı` : manual ? 'FatSecret ile güncel' : undefined);
  } catch (e) {
    fsMsg = e.message;
    if (e.code === 'token' && data.fs) { const { token: _t, ...rest } = data.fs; commit({ ...data, fs: rest }); }
    if (manual) toast(e.message);
  } finally {
    fsBusy = false;
    renderFs();
  }
}

function fsCardHtml() {
  const f = data.fs;
  const msg = fsMsg ? `<p class="gp-note warn" role="alert">${esc(fsMsg)}</p>` : '';
  if (!fsPossible()) return '<h2>FatSecret</h2><p class="hint">Bu sayfa dış sunuculara bağlanamıyor. FatSecret bağlantısı ana ekrana eklediğin GitHub sürümünde çalışır: <b>yusuf-karakaya.github.io/kal-app</b></p>';
  if (K.fsConnected(data)) {
    const last = f.last ? new Date(f.last).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'henüz yok';
    return `<div class="card-head"><h2>FatSecret</h2><span class="fs-on">Bağlı</span></div>
      <p class="hint">FatSecret'e yazdıkların uygulama açıldıkça buraya gelir. Aynı yemeği iki uygulamaya da yazma, iki kez sayılır. Son eşitleme: ${esc(last)} · ${fmt(K.fsCount(data))} kayıt.</p>${msg}
      <button type="button" class="btn full" id="fsNow" ${fsBusy ? 'disabled' : ''}>${fsBusy ? 'Alınıyor…' : 'Şimdi eşitle'}</button>
      <button type="button" class="btn ghost small" id="fsOff">Bağlantıyı kes</button>
      <p class="hint">${FS_ATTR}</p>`;
  }
  if (f && f.state) return `<h2>FatSecret</h2>
      <p class="hint">Son adım: FatSecret'te kendi hesabınla giriş yapıp izin ver. Sayfada çıkan kodu buraya yaz.</p>${msg}
      ${K.fsStale(f) ? '<p class="gp-note">İzin bağlantısının süresi dolmuş. Önce yenisini al, sonra bekletmeden onayla.</p>'
    : `<a class="btn full fs-btn" id="fsAuth" href="${esc(f.authUrl)}" target="_blank" rel="noopener noreferrer">FatSecret'te izin ver</a>`}
      <button type="button" class="btn ${K.fsStale(f) ? 'full' : 'ghost small'}" id="fsRenew" ${fsBusy ? 'disabled' : ''}>${fsBusy ? 'Alınıyor…' : 'Yeni izin bağlantısı al'}</button>
      <form class="inline-form" id="fsCodeForm"><input type="text" id="fsCode" inputmode="numeric" autocomplete="off" placeholder="Onay kodu" aria-label="Onay kodu" /><button type="submit" class="btn" ${fsBusy ? 'disabled' : ''}>Bağla</button></form>
      <button type="button" class="btn ghost small" id="fsReset">Baştan başla</button>`;
  const code = f?.code || '';
  return `<h2>FatSecret</h2>
    <p class="hint">FatSecret uygulamasına yazdığın yemekler, kalori ve makrolarıyla günlüğüne aktarılır. Bir kez kurulur, ücretsizdir.</p>${msg}
    <ol class="pl-steps fs-steps">
      <li><b>1</b><span><a href="https://platform.fatsecret.com/register" target="_blank" rel="noopener noreferrer">platform.fatsecret.com</a> adresinde ücretsiz (Basic) hesap aç. API Keys sayfasında <b>OAuth 1.0</b> bölümündeki Consumer Key ve Consumer Secret değerlerini al.</span></li>
      <li><b>2</b><span>Uygulama kodu (başka cihazda kurduysan oradakini yapıştır):<span class="inline-form"><input type="text" id="fsAppCode" value="${esc(code)}" autocapitalize="none" autocomplete="off" spellcheck="false" aria-label="Uygulama kodu" /><button type="button" class="btn ghost small" id="fsCopy">${code ? 'Kopyala' : 'Kod üret'}</button></span></span></li>
      <li><b>3</b><span><a href="${FS_DEPLOY}" target="_blank" rel="noopener noreferrer">Aracıyı Cloudflare'e kur</a>. Sorulan alanlara FS_KEY (Consumer Key), FS_SECRET (Consumer Secret) ve APP_CODE (yukarıdaki kod) yaz.</span></li>
      <li><b>4</b><span>Cloudflare'in verdiği adresi buraya yapıştır:</span></li>
    </ol>
    <form class="inline-form" id="fsUrlForm" novalidate><input type="text" id="fsUrl" inputmode="url" autocapitalize="none" autocomplete="off" placeholder="kal-fatsecret.….workers.dev" aria-label="Aracı adresi" value="${esc(f?.url || '')}" /><button type="submit" class="btn" ${fsBusy ? 'disabled' : ''}>${fsBusy ? '…' : 'Devam'}</button></form>
    <p class="hint">Anahtarlar yalnızca senin Cloudflare hesabında durur; bu uygulamaya ya da koda yazılmaz. Aracı hiçbir kaydı saklamaz.</p>`;
}

function renderFs() {
  const card = $('#fsCard');
  const keep = ['#fsUrl', '#fsCode'].map((id) => [id, $(id)?.value, document.activeElement === $(id)]);
  card.innerHTML = fsCardHtml();
  for (const [id, v, focus] of keep) if (v && $(id)) { $(id).value = v; if (focus) $(id).focus(); }
  const t = $('#fsToday');
  t.hidden = !K.fsConnected(data) || !fsPossible();
  t.innerHTML = t.hidden ? '' : `<button type="button" class="btn ghost small" id="fsTodayBtn" ${fsBusy ? 'disabled' : ''}>${fsBusy ? 'FatSecret okunuyor…' : 'FatSecret\'ten al'}</button>${FS_ATTR}`;
}

async function fsStep(fn) {
  if (fsBusy) return;
  fsBusy = true; fsMsg = ''; renderFs();
  try { await fn(); } catch (e) { fsMsg = e.message; }
  fsBusy = false; renderFs();
}

function bindFs() {
  const card = $('#fsCard');
  card.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id === 'fsUrlForm') {
      const url = K.fsUrl($('#fsUrl').value);
      if (!data.fs || data.fs.code.length < 12) { fsMsg = 'Önce 2. adımdaki uygulama kodunu üret.'; renderFs(); return; }
      if (!url) { fsMsg = 'Adres eksik ya da hatalı. Cloudflare\'deki …workers.dev ile biten adresi yapıştır.'; renderFs(); return; }
      fsStep(async () => {
        const link = await K.fsStart({ ...data.fs, url });
        commit({ ...data, fs: link });
      });
    } else if (e.target.id === 'fsCodeForm') {
      const code = $('#fsCode').value.trim();
      if (!code) { $('#fsCode').focus(); return; }
      fsStep(async () => {
        const link = await K.fsFinish(data.fs, code);
        commit({ ...data, fs: link }, 'FatSecret bağlandı');
      }).then(() => fsSync(true));
    }
  });
  card.addEventListener('change', (e) => {
    if (e.target.id === 'fsAppCode') commit({ ...data, fs: { url: '', ...data.fs, code: e.target.value.trim() } });
  });
  card.addEventListener('click', async (e) => {
    if (e.target.closest('#fsAuth') && K.fsStale(data.fs)) { e.preventDefault(); renderFs(); return; }
    const id = e.target.closest('button')?.id;
    if (id === 'fsCopy') {
      if (!data.fs?.code) { commit({ ...data, fs: { url: '', code: K.fsNewCode() } }); renderFs(); return; }
      try { await navigator.clipboard.writeText(data.fs.code); toast('Kod kopyalandı'); } catch {
        $('#fsAppCode').select();
        toast('Kod seçildi, kopyala');
      }
    } else if (id === 'fsRenew') {
      $('#fsCode').value = '';
      fsStep(async () => { const link = await K.fsStart(data.fs); commit({ ...data, fs: link }, 'Yeni bağlantı hazır, şimdi izin ver'); });
    } else if (id === 'fsNow') fsSync(true);
    else if (id === 'fsReset') { const { state: _s, authUrl: _a, askedAt: _t, ...rest } = data.fs; fsMsg = ''; commit({ ...data, fs: rest }); renderFs(); }
    else if (id === 'fsOff') {
      if (!(await askConfirm('FatSecret bağlantısı kesilsin mi? Aktarılmış kayıtlar günlüğünde kalır.', 'Bağlantıyı kes'))) return;
      const { token: _t, last: _l, synced: _y, ...rest } = data.fs;
      fsMsg = '';
      commit({ ...data, fs: rest }, 'Bağlantı kesildi');
      renderFs();
    }
  });
  $('#fsToday').addEventListener('click', (e) => { if (e.target.closest('#fsTodayBtn')) fsSync(true); });
  renderFs();
  setInterval(() => { if (document.visibilityState === 'visible') fsSync(); }, FS_EVERY);
}
