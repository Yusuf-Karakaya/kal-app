/* Tek dokunuşla öğün girişi (Bugün sekmesinin üstündeki kart). app.js ile aynı genel kapsamı kullanır. */
'use strict';
let quickSel = null; // elle seçilen öğün
let quickSize = 1;
let quickUndo = null; // { key, ids, text }

const lowerTr = (s) => s.toLocaleLowerCase('tr-TR');

function renderQuick() {
  const meal = quickSel || K.suggestMeal(data, viewKey);
  const day = data.days[viewKey];
  const eaten = day ? K.mealTotals(day, meal) : 0;
  const others = K.missingMeals(data, viewKey).filter((m) => m !== meal);
  if (quickUndo && (quickUndo.key !== viewKey || !day?.food.some((e) => quickUndo.ids.includes(e.id)))) quickUndo = null;
  const btn = (o) => `<button type="button" class="qk-btn" data-quick="${o.id}"><span><b>${esc(o.label)}</b>${o.detail ? `<small>${esc(o.detail)}</small>` : ''}</span><strong>${fmt(o.cal * quickSize)}</strong></button>`;
  const opts = eaten ? [] : K.quickMeals(data, viewKey, meal);
  $('#quickCard').innerHTML = `<div class="card-head"><h2>${eaten ? `${K.MEALS[meal]} girildi` : `${K.MEALS[meal]}: ne yedin?`}</h2>${eaten ? `<span class="muted">${fmt(eaten)} kcal</span>` : ''}</div>
    ${quickUndo ? `<div class="qk-undo"><span>${esc(quickUndo.text)}</span><button type="button" class="btn ghost small" id="qkUndo">Geri al</button></div>` : ''}
    ${eaten ? '' : `${opts.length ? `<div class="seg" role="group" aria-label="Porsiyon">${K.QUICK_SIZES.map((s) => `<button type="button" data-qsize="${s.value}" class="${s.value === quickSize ? 'on' : ''}" aria-pressed="${s.value === quickSize}">${s.label}</button>`).join('')}</div>
      ${opts.map(btn).join('')}` : ''}
      <div class="sub-head">Ayrıntı yazmadan, yaklaşık</div>
      <div class="qk-rough">${K.roughMeals(meal).map((o) => `<button type="button" class="btn ghost" data-quick="${o.id}">${o.label}<small>~${fmt(o.cal)} kcal</small></button>`).join('')}</div>`}
    ${others.length ? `<div class="qk-miss"><span class="hint">Girilmedi:</span>${others.map((m) => `<button type="button" class="btn ghost small" data-qmeal="${m}">${K.MEALS[m]}</button>`).join('')}</div>` : ''}`;
}

/** Bildirimden gelen "#ogle" bağlantısı */
function openQuickMeal(meal) {
  quickSel = meal;
  renderQuick();
  $('#quickCard').scrollIntoView({ block: 'center' });
}

/**
 * iPhone'da bağlantılar Safari'de açılır ve Safari'nin kayıtları ana ekrandaki uygulamadan ayrıdır.
 * Burada hiç kayıt yoksa kişi asıl olarak ana ekrandaki uygulamayı kullanıyordur: uyar.
 */
function safariNote(text) {
  if (navigator.standalone !== false || Object.values(data.days).some((d) => d.food.length)) return;
  const el = document.createElement('div');
  el.className = 'card qk-note';
  el.innerHTML = `<b>Ana ekrandaki Pazı'yı aç</b><p>Burası Safari; buraya yazdıkların ana ekrandaki Pazı'ya geçmez.${text ? ' Metni kopyala, Pazı\'da <b>Yapıştır</b>\'a dokun.' : ''}</p>
    <div class="btn-row">${text ? '<button type="button" class="btn" data-n="copy">Kopyala</button>' : ''}<button type="button" class="btn ghost" data-n="x">Safari'de devam et</button></div>`;
  el.onclick = async (e) => {
    const n = e.target.closest('button')?.dataset.n;
    if (n === 'copy') { try { await navigator.clipboard.writeText(text); toast('Kopyalandı, şimdi ana ekrandan Pazı\'yı aç'); } catch { toast('Kopyalanamadı, metni elle seç'); } }
    if (n === 'x') el.remove();
  };
  $('#view-today').prepend(el);
}

function bindQuick() {
  $('#quickCard').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.qsize) { quickSize = Number(b.dataset.qsize); renderQuick(); return; }
    if (b.dataset.qmeal) { quickSel = b.dataset.qmeal; renderQuick(); return; }
    if (b.id === 'qkUndo' && quickUndo) {
      const u = quickUndo;
      quickUndo = null;
      commit(K.undoQuickMeal(data, u.key, u.ids), 'Geri alındı');
      return;
    }
    if (!b.dataset.quick) return;
    const meal = quickSel || K.suggestMeal(data, viewKey);
    const r = K.applyQuickMeal(data, viewKey, meal, b.dataset.quick, quickSize);
    if (!r.ids.length) return;
    quickUndo = { key: viewKey, ids: r.ids, text: `${K.MEALS[meal]} eklendi: ${fmt(r.cal)} kcal` };
    quickSel = null;
    quickSize = 1;
    commit(r.data, quickUndo.text);
  });
  const paste = $('#pasteMeal');
  paste.hidden = !navigator.clipboard?.readText;
  paste.onclick = async () => {
    try {
      const t = (await navigator.clipboard.readText()).trim().slice(0, 500);
      if (!t) { toast('Panoda metin yok'); return; }
      $('#mealText').value = t;
      runParse();
    } catch { $('#mealText').focus(); toast('İzin verilmedi; kutuya basılı tutup yapıştır'); }
  };
}
