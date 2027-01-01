/* Tarihli hedef planı kartı (İlerleme sekmesi). app.js ile aynı genel kapsamı kullanır. */
'use strict';
const goalForm = { now: '', target: '', days: '61' };
const goalNum = (v) => Number(String(v).replace(',', '.'));
const goalDate = (k, year) => K.keyToDate(k).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}) });

/** Formdaki kilo güncel kayıttan farklıysa bugünün tartısı sayılır */
function goalDraft() {
  const now = goalNum(goalForm.now), target = goalNum(goalForm.target);
  const d = now >= 30 && now <= 300 && now !== data.profile.weight ? K.setWeight(data, K.todayKey(), now) : data;
  return { d, now, target, kg: Math.round((now - target) * 10) / 10, days: Number(goalForm.days) };
}

function goalPreviewHtml() {
  if (!goalForm.target) return '<p class="hint">Hedefini yaz; günlük kalori, protein ve beklenen hızı hemen hesaplayayım.</p>';
  const g = goalDraft();
  if (!(g.now >= 30 && g.now <= 300) || !(g.target >= 30)) return '<p class="hint">Kiloları 30–300 kg arasında yaz.</p>';
  if (g.kg < 0.5) return '<p class="hint">Hedef kilo şimdiki kilondan düşük olmalı. Kilo almak için Ayarlar → Amaç bölümünü kullan.</p>';
  // Bugünkü tek tartı, haftanın ortalamasını değiştirebilir: istenen hedefe göre farkı yeniden hesapla
  const base = K.previewPlan(g.d, g.kg, g.days);
  if (typeof base === 'string') return `<p class="gp-note warn">${esc(base)}</p>`;
  const kg = Math.round((base.from - g.target) * 10) / 10;
  const v = K.previewPlan(g.d, kg, g.days);
  if (typeof v === 'string') return `<p class="gp-note warn">${esc(v)}</p>`;
  return `<div class="stats gp-stats">
      <div class="stat"><strong>${fmt(v.avgCal)}</strong><span>kcal/gün haftalık ort.</span></div>
      <div class="stat"><strong>${fmt(v.goals.p)} g</strong><span>protein (antrenman günü daha fazla)</span></div>
      <div class="stat"><strong>−${(Math.round(v.weekly * 100) / 100).toLocaleString('tr-TR')}</strong><span>kg/hafta</span></div>
    </div>
    <p class="gp-note ${v.level === 'capped' ? 'warn' : ''}">${esc(K.planPreviewText(v))}</p>
    <p class="hint">Harcaman ${fmt(v.tdee)} kcal (${v.measured ? 'kayıtlarından ölçüldü' : 'profilinden hesaplandı'}), açık ${fmt(v.deficit)} kcal. Dinlenme günü ${fmt(v.goals.cal)} kcal, antrenman günleri daha yüksek.</p>
    <button type="button" class="btn full" id="gpStart" data-kg="${kg}">Planı başlat</button>`;
}

function renderGoalPlan() {
  const box = $('#goalPlan');
  const t = data.target;
  if (!t) {
    if (!goalForm.now) goalForm.now = fmt1(data.profile.weight);
    box.innerHTML = `<h2>Hedef planı</h2>
      <p class="hint">Ulaşmak istediğin kiloyu ve süreyi seç. Kalori ve protein hedefin, diyet planındaki porsiyonlar, alışveriş listesi ve pazar hazırlığı buna göre ayarlanır.</p>
      <form class="grid-form" id="gpForm">
        <label>Şu anki kilon (kg) <input type="text" inputmode="decimal" id="gpNow" value="${esc(goalForm.now)}" autocomplete="off" /></label>
        <label>Hedef kilo (kg) <input type="text" inputmode="decimal" id="gpTarget" value="${esc(goalForm.target)}" autocomplete="off" /></label>
        <label class="full">Süre <select id="gpDays">${K.PLAN_LENGTHS.map((x) => `<option value="${x.days}" ${String(x.days) === goalForm.days ? 'selected' : ''}>${x.label}</option>`).join('')}</select></label>
      </form>
      <div id="gpPreview">${goalPreviewHtml()}</div>`;
    return;
  }
  const s = K.planStatus(data);
  const [tone, msg] = K.PLAN_STATE_TEXT[s.state];
  const cur = s.now ?? s.expected;
  const done = Math.max(0, Math.min(100, ((t.from - cur) / (t.from - t.to)) * 100));
  const next = K.addDays(K.todayKey(), 7) > t.end ? t.end : K.addDays(K.todayKey(), 7);
  const fin = s.state === 'finished';
  box.innerHTML = `<div class="card-head"><h2>Hedef planı</h2><span class="muted">${fin ? 'bitti' : `${Math.min(s.day + 1, s.total)}. gün / ${s.total}`}</span></div>
    <div class="gp-ends"><span>${fmt1(t.from)} kg</span><b>${s.now == null ? '' : `şimdi ~${fmt1(s.now)} kg`}</b><span>${fmt1(t.to)} kg</span></div>
    <div class="pl-bar"><i style="width:${done}%"></i></div>
    <p class="gp-note ${tone}">${esc(msg)}</p>
    ${fin ? '' : `<div class="stats gp-stats">
      <div class="stat"><strong>${fmt(s.low)}–${fmt(s.high)}</strong><span>kcal: dinlenme – yoğun gün</span></div>
      <div class="stat"><strong>${fmt(data.goals.p)} g</strong><span>protein (antrenmanda +)</span></div>
      <div class="stat"><strong>${fmt1(K.plannedWeight(t, next))}</strong><span>kg, ${goalDate(next)} beklenen</span></div>
    </div>`}
    ${t.wish < t.to - 0.1 && !fin ? `<p class="hint">Güvenli tempoyla bu sürede ${fmt1(t.to)} kg; ${fmt1(t.wish)} kg için bitince yeni plan kur.</p>` : ''}
    ${s.suggest ? `<button type="button" class="btn full" id="gpUpdate">Hedefi ${fmt(s.suggest.cal)} kcal yap (şu an ${fmt(data.goals.cal)})</button>
      <p class="hint">${s.measured ? 'Gerçek harcaman ve tartıların' : 'Profilin ve tartıların'} bunu gösteriyor. Dinlenme günü değeridir; antrenman günü artışı ayrıca eklenir.</p>` : ''}
    ${fin ? '<button type="button" class="btn full" id="gpKeep">Kilo koruma kalorisine geç</button>'
    : !K.hasWalks(data) ? `<button type="button" class="btn ghost full" id="gpWalk">Haftada 4 gün 40 dk yürüyüş ekle (~${fmt(K.walkKcal(data.profile.weight))} kcal/gün)</button>
      <p class="hint">Bacağı kalınlaştırmaz, toparlanmayı bozmaz. Basketbol günü konmaz; yaktığı, hedefe eklenmez, doğrudan açığa yazılır.</p>` : ''}
    <details class="gp-more"><summary>Fit ve kaslı kalmak için</summary><ul class="pl-rules">${K.PLAN_RULES.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></details>
    <button type="button" class="btn ghost small" id="gpEnd">${fin ? 'Yeni plan kur' : 'Planı bitir'}</button>`;
}

function bindGoalPlan() {
  const box = $('#goalPlan');
  const onInput = (e) => {
    const key = { gpNow: 'now', gpTarget: 'target', gpDays: 'days' }[e.target.id];
    if (!key) return;
    goalForm[key] = e.target.value;
    $('#gpPreview').innerHTML = goalPreviewHtml();
  };
  box.addEventListener('input', onInput);
  box.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); });
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'gpStart') {
      const g = goalDraft();
      commit(K.startPlan(g.d, Number(b.dataset.kg), g.days), 'Plan başladı; hedeflerin ve diyet planın ayarlandı');
      goalForm.now = goalForm.target = '';
      box.scrollIntoView({ block: 'start' });
    } else if (b.id === 'gpUpdate') commit(K.updatePlanGoals(data), 'Hedefler güncellendi');
    else if (b.id === 'gpWalk') commit(K.addWalks(data), 'Yürüyüşler eklendi; günlerini Ayarlar → Düzenli aktiviteler bölümünden değiştirebilirsin');
    else if (b.id === 'gpKeep') commit(K.endPlan(data, true), 'Kilo koruma kalorisine geçildi');
    else if (b.id === 'gpEnd') {
      if (data.target && K.planStatus(data).state !== 'finished' && !(await askConfirm('Plan bitsin mi? Kalori hedefin kilo koruma değerine döner.', 'Planı bitir'))) return;
      commit(K.endPlan(data, true), 'Plan bitti');
    }
  });
}
