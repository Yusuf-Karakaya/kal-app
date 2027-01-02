/* Günün özeti (Bugün sekmesi), ev/ofis seçimi ve salon programının ekran parçaları. app.js ile aynı genel kapsamı kullanır. */
'use strict';
let dayPick = null; // 'today' | 'tomorrow'; seçilmediyse saate göre
const PLACES = [['box', 'Evdeyim'], ['office', 'Ofis'], ['out', 'Ofis, dışarıda']];
const dayName = (k) => K.keyToDate(k).toLocaleDateString('tr-TR', { weekday: 'long' });
const isGymKey = (k) => K.focusOn(data, k) === 'gym';
const gymHeld = () => data.programFocus !== 'gym' && !data.gymHide;

/** Salon programını tanıtan satır (programa geçene ya da kapatana kadar); kendiliğinden başladıysa bunu söyler */
function gymOffer() {
  const auto = K.autoProgramNote(data);
  if (auto) return `<div class="dy-offer"><b>${esc(auto.title)}</b><p>${esc(auto.text)}</p>
    <div class="btn-row"><button type="button" class="btn" data-dy="auto-ok">Tamam</button><button type="button" class="btn ghost" data-dy="auto-undo">Eski programa dön</button></div></div>`;
  if (!gymHeld()) return '';
  return `<div class="dy-offer"><b>8 haftalık salon programın ve kolay menün hazır</b>
    <p>Haftada 3 gün salon, üst vücut ağırlıklı, bacak koruma düzeyinde. Menü haftada iki kısa pişirmeyle yürür.</p>
    <div class="btn-row"><button type="button" class="btn" data-dy="start">Programı başlat</button><button type="button" class="btn ghost" data-dy="hide">Şimdi değil</button></div></div>`;
}
async function startGymProgram() {
  if (!(await askConfirm('Salon programı ve kolay menü başlasın mı? Salon günleri Pazartesi, Perşembe ve Cumartesi; sonra değiştirebilirsin. Eski kayıtların silinmez.', 'Başlat'))) return;
  commit(K.startProgram(data), 'Program başladı');
}
async function undoAutoGym() {
  if (!(await askConfirm('Salon programı kapatılsın, önceki program ve menü geri gelsin mi? Kayıtların silinmez. Sonra Antrenman sekmesindeki "Salon" düğmesinden başlatabilirsin.', 'Geri dön'))) return;
  commit(K.undoAutoProgram(data), 'Önceki programa dönüldü');
}

/** Seçilen gün için ne değişeceği: antrenman ve öğle */
function placeEffect(k) {
  const t = K.trainingLine(data, k);
  const lunch = K.lunchModeOf(data, k);
  const meal = K.planDayMeals(data, k)[1];
  const gym = isGymKey(k) && K.gymSlotOf(data, k) !== 'off' && !K.gymSlotOf(data, k).startsWith('h');
  const short = gym && K.isGymShort(data, k);
  return `<p class="dy-eff">${k === K.todayKey() ? '' : `${t.icon} <b>${esc(t.text)}</b>${t.min ? ` · ~${t.min} dk` : ''}<br>`}🍽️ Öğle: ${lunch === 'office' ? 'yemekhane' : esc(lowerTr(meal.name)) + (lunch === 'out' ? ' (Plan sekmesinden değiştir)' : '')}</p>
    ${gym ? `<div class="dy-acts"><button type="button" class="btn ghost small" data-dy="short" data-k="${k}" data-v="${short ? '' : '1'}">${short ? 'Tam antrenman yapacağım' : 'Vaktim az, kısalt'}</button>
      <button type="button" class="btn ghost small" data-dy="move" data-k="${k}">Salonu başka güne al</button></div>` : ''}`;
}

function renderDay() {
  const tk = K.todayKey();
  const el = $('#dayCard');
  el.hidden = viewKey !== tk;
  if (el.hidden) return;
  const t = K.trainingLine(data, tk);
  const pr = K.dayProgress(data, tk);
  const acts = K.activitiesOn(data, tk).filter((a) => a.type !== 'walking' && !K.activitySkipped(data, tk, a.id));
  const actDone = acts.length > 0 && acts.every((a) => K.activityDone(data, tk, a.id));
  const done = acts.length ? actDone : pr.total > 0 && pr.ratio >= 1;
  const tmr = K.addDays(tk, 1);
  const wd = K.weekdayOf(tk);
  const rows = [];
  const m = K.missedGym(data, tk);
  if (m) {
    rows.push(`<div class="dy-row"><span><b>${esc(dayName(m.key))} salonu işaretli değil</b></span><div class="dy-acts">
      <button type="button" class="btn ghost small" data-dy="did" data-k="${m.key}">Yapmıştım</button>
      ${m.canToday ? `<button type="button" class="btn ghost small" data-dy="today" data-k="${m.key}">Bugüne al</button>` : ''}
      <button type="button" class="btn ghost small" data-dy="skip" data-k="${m.key}">Atla</button></div></div>`);
  }
  if (K.isEasyMenu(data)) {
    const cook = K.EASY_COOK.find((c) => c.day === wd);
    if (cook) rows.push(`<button type="button" class="dy-link" data-dy="prep">🍳 Bugün pişirme günü, ~${cook.min} dk <span>Adımlar ›</span></button>`);
  }
  const sup = K.suppNow(data, tk, new Date().getHours());
  if (sup) rows.push(`<div class="dy-sup"><span>💊 <b>${sup.title}:</b> ${esc(K.suppNames(sup))}</span><button type="button" class="btn ghost small" data-dy="supp" data-v="${sup.items.map((s) => s.id).join(',')}">Aldım</button></div>`);
  if (wd >= 5) rows.push('<button type="button" class="dy-link" data-dy="shop">🛒 Gelecek haftanın alışveriş listesi <span>Aç ›</span></button>');
  const late = new Date().getHours() >= 15;
  for (const x of late ? K.tonightTodo(data, tmr) : []) rows.push(`<p class="dy-todo">🌙 ${esc(x)}.</p>`);
  const pick = dayPick || (late ? 'tomorrow' : 'today');
  const pk = pick === 'today' ? tk : tmr;
  const mode = K.lunchModeOf(data, pk);
  el.innerHTML = `${gymOffer()}
    <div class="dy-main"><span class="dy-ico" aria-hidden="true">${done ? '✅' : t.icon}</span>
      <div><b>${esc(t.text)}</b><small>${done ? 'Tamamlandı' : pr.done && !acts.length ? `${pr.done}/${pr.total} set yapıldı` : t.min ? `Bugün, ~${t.min} dk` : 'Bugün toparlan'}</small></div>
      ${t.kind === 'rest' && !t.min ? '' : `<button type="button" class="btn${done ? ' ghost' : ''} small" data-dy="open">${done ? 'Aç' : pr.done ? 'Devam et' : 'Başla'}</button>`}</div>
    ${rows.join('')}
    <div class="dy-place"><div class="sub-head dy-when"><button type="button" data-dy="when" data-v="today" class="${pick === 'today' ? 'on' : ''}" aria-pressed="${pick === 'today'}">Bugün</button><button type="button" data-dy="when" data-v="tomorrow" class="${pick === 'tomorrow' ? 'on' : ''}" aria-pressed="${pick === 'tomorrow'}">Yarın (${esc(dayName(tmr))})</button></div>
      <div class="seg" role="group" aria-label="Nerede olacaksın">${PLACES.map(([v, l]) => `<button type="button" data-dy="place" data-k="${pk}" data-v="${v}" class="${v === mode ? 'on' : ''}" aria-pressed="${v === mode}">${l}</button>`).join('')}</div>
      ${placeEffect(pk)}</div>`;
}

function dayAction(b) {
  const { k, v } = b.dataset;
  const tk = K.todayKey();
  switch (b.dataset.dy) {
    case 'start': startGymProgram(); break;
    case 'auto-ok': commit(K.okAutoProgram(data)); break;
    case 'auto-undo': undoAutoGym(); break;
    case 'hide': commit({ ...data, gymHide: true }, 'Antrenman sekmesindeki "Salon" düğmesinden istediğin zaman başlatabilirsin'); break;
    case 'open': switchTab('workout'); break;
    case 'prep': switchTab('plan'); plTab = 'hazirlik'; renderPlan(); break;
    case 'shop': switchTab('plan'); plTab = 'liste'; plKey = K.addDays(K.weekStart(tk), 7); renderPlan(); break;
    case 'supp': commit(K.takeSupps(data, tk, v.split(',')), 'Takviyeler işaretlendi'); break;
    case 'when': dayPick = v; renderDay(); break;
    case 'place': commit(K.setLunchMode(data, k, v), v === 'box' ? 'Evdesin: öğle evden' : v === 'office' ? 'Ofis günü: öğle yemekhanede' : 'Ofis günü: öğle dışarıda'); break;
    case 'short': commit(K.setGymShort(data, k, !!v), v ? 'Kısa sürüm: ana hareketler kaldı' : 'Tam antrenman'); break;
    case 'move': {
      const r = K.moveGym(data, k);
      if (r) commit(r.data, `Salon ${dayName(r.to)} gününe alındı`); else toast('Bu hafta uygun boş gün yok');
      break;
    }
    case 'did': commit(K.completeDay(data, k), `${dayName(k)} tamamlandı olarak işaretlendi`); break;
    case 'today': commit(K.moveGym(data, k, tk).data, 'Salon bugüne alındı'); break;
    case 'skip': commit(K.setGymSlot(data, k, 'off'), 'Atlandı; haftanın kalanı düzenlendi'); break;
  }
}

/* ---------- Antrenman sekmesi: salon programı ---------- */
const DAY_SHORT = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
function gymHeadHtml() {
  if (gymHeld()) return `<div class="card">${gymOffer()}</div>`;
  if (!isGymKey(wkKey)) return '';
  const ph = K.gymPhase(data, wkKey);
  const days = K.gymDaysOf(data);
  const before = data.gymStart > wkKey;
  const top = K.liftProgress(data).slice(0, 5);
  return `<div class="card gy-phase"><div class="card-head"><h2>${before ? 'Isınma günleri' : `${ph.week}. hafta: ${esc(lowerTr(ph.name))}`}</h2><span class="muted">${before ? `1. hafta ${K.keyToDate(data.gymStart).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}` : ph.week <= K.GYM_WEEKS ? `${ph.week}/${K.GYM_WEEKS}` : ''}</span></div>
    ${before ? '' : `<div class="gy-weeks" aria-hidden="true">${Array.from({ length: K.GYM_WEEKS }, (_, i) => `<i class="${i + 1 < ph.week ? 'past' : i + 1 === ph.week ? 'now' : ''}"></i>`).join('')}</div>`}
    <p>${esc(ph.text)} <b>${esc(ph.rir)}.</b></p>
    ${tendonWeekHtml()}
    <details><summary>Salon günleri ve program</summary>
      <div class="gy-days" role="group" aria-label="Salon günleri">${DAY_SHORT.map((n, i) => `<button type="button" data-gday="${i}" class="${days.includes(i) ? 'on' : ''}" aria-pressed="${days.includes(i)}">${n}</button>`).join('')}</div>
      <p class="hint">Haftada 2–4 gün seç. Arada en az bir gün boşluk bırak; basketbolun ertesi günü yerine bir sonraki gün daha iyi.</p>
      <h3 class="pl-h">Neden böyle</h3><ul class="pl-rules">${K.GYM_WHY.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <button type="button" class="btn ghost small" id="gyRestart">Programı 1. haftadan başlat</button></details>
    ${tendonWhyHtml()}
    ${top.length ? `<details><summary>Kuvvetin nasıl gidiyor</summary><ul class="pl-items">${top.map((x) => `<li><span>${esc(x.n)}</span><b>${fmt2(x.from.kg)}×${x.from.r} → ${fmt2(x.to.kg)}×${x.to.r} (${x.pct > 0 ? '+' : ''}${x.pct}%)</b></li>`).join('')}</ul></details>` : ''}</div>`;
}
const fmt2 = (x) => (Math.round(x * 100) / 100).toLocaleString('tr-TR');

/** Günün seansı: A/B/C, evde ya da salon yok; kısa/tam */
function gymSlotHtml() {
  if (!isGymKey(wkKey)) return '';
  const slot = K.gymSlotOf(data, wkKey);
  const home = slot.startsWith('h');
  const cur = slot === 'off' ? 'off' : home ? 'home' : slot;
  const opts = [['A', 'A'], ['B', 'B'], ['C', 'C'], ['home', 'Evde'], ['off', 'Yok']];
  const short = cur !== 'off' && !home && K.isGymShort(data, wkKey);
  const mins = (v) => K.dayMinutes(K.programFor(wkKey, K.setGymShort(data, wkKey, v)));
  return `<div class="seg" role="group" aria-label="Bugünün salon seansı">${opts.map(([v, l]) => `<button type="button" data-gslot="${v}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>
    ${cur === 'off' || home ? '' : `<div class="seg" role="group" aria-label="Antrenman süresi">${[['', `Tam, ~${mins(false)} dk`], ['1', `Kısa, ~${mins(true)} dk`]].map(([v, l]) => `<button type="button" data-gshort="${v}" class="${short === !!v ? 'on' : ''}" aria-pressed="${short === !!v}">${l}</button>`).join('')}</div>
    ${short && data.gymShort?.[wkKey] == null ? '<p class="hint">Ofis günü olduğu için kısa sürüm seçildi.</p>' : ''}`}`;
}

/** Kilo ve tekrar satırı */
function liftHtml(x, ek) {
  const g = K.suggestLift(data, x.n, x.lift, wkKey);
  const e = data.lifts?.[wkKey]?.[ek];
  const kg = e ? e.kg : g.kg, r = e ? e.r : g.r;
  return `<div class="gy-lift"><label>${x.lift.bw ? 'Ek kg' : 'Kilo'}<input type="text" inputmode="decimal" data-lkg="${ek}" value="${kg == null ? '' : fmt2(kg)}" placeholder="kg" /></label>
    <label>Tekrar<input type="text" inputmode="numeric" data-lr="${ek}" value="${r}" /></label>
    <p>${esc(g.text)}</p></div>`;
}
function altHtml(x) {
  if (!x.alt || !x.alt.length) return '';
  const base = x.base || x.n;
  const list = [base, ...x.alt.map((a) => a.n)];
  return `<div class="gy-alt"><span>Makine doluysa ya da rahat değilse:</span>${list.map((n) => `<button type="button" class="${n === x.n ? 'on' : ''}" aria-pressed="${n === x.n}" data-alt="${esc(n)}" data-base="${esc(base)}">${esc(n)}</button>`).join('')}</div>`;
}
/** Yazılan kilo kaydedilir; ekran yeniden çizilmez ki klavye ve odak bozulmasın */
function saveLift(ek) {
  const num = (s) => Number(String($(s).value).trim().replace(',', '.'));
  const raw = $(`[data-lkg="${ek}"]`).value.trim();
  const x = exByKey(ek);
  const e = raw === '' ? null : { n: x.n, kg: num(`[data-lkg="${ek}"]`), r: num(`[data-lr="${ek}"]`) };
  if (e && (!(e.kg >= 0 && e.kg <= 500) || !(e.r >= 1 && e.r <= 60))) { toast('Kilo 0–500, tekrar 1–60 arasında olmalı'); return; }
  data = K.logLift(data, wkKey, ek, e);
  save();
}
function exByKey(ek) {
  const [bi, ei] = ek.replace(/^(u|[gh][ABC]|gL)/, '').split('-').map(Number);
  return K.programFor(wkKey, data).blocks[bi].ex[ei];
}

function bindDay() {
  $('#dayCard').addEventListener('click', (e) => { const b = e.target.closest('[data-dy]'); if (b) dayAction(b); });
  const wk = $('#view-workout');
  wk.addEventListener('change', (e) => { const ek = e.target.dataset.lkg || e.target.dataset.lr; if (ek) saveLift(ek); });
  wk.addEventListener('focusin', (e) => { if (e.target.dataset.lkg || e.target.dataset.lr) e.target.select(); });
  wk.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.dy) { dayAction(b); return; }
    if (d.gday) {
      const next = K.toggleGymDay(data, Number(d.gday));
      if (next === data) toast('Haftada 2–4 gün seçebilirsin'); else commit(next, 'Salon günleri güncellendi');
    } else if (d.gslot) {
      const cur = K.gymSlotOf(data, wkKey);
      const slot = d.gslot === 'home' ? 'h' + (cur === 'off' ? K.nextGymSession(data, wkKey) : cur.slice(-1)) : d.gslot;
      if (slot !== cur) commit(K.setGymSlot(data, wkKey, slot), d.gslot === 'off' ? 'Salon yok; haftanın kalanı düzenlendi' : d.gslot === 'home' ? 'Evde kettlebell sürümü' : `Salon ${slot} seçildi`);
    } else if (d.gshort != null) commit(K.setGymShort(data, wkKey, !!d.gshort));
    else if (d.alt) commit(K.swapExercise(data, d.base, d.alt), d.alt === d.base ? 'Asıl harekete dönüldü' : `Artık ${d.alt} yapacaksın`);
    else if (b.id === 'gyAll') commit(K.completeDay(data, wkKey), 'Antrenman tamamlandı 💪');
    else if (b.id === 'gyRestart' && (await askConfirm('Program bu haftadan 1. hafta olarak başlasın mı? Kayıtların silinmez.', 'Başlat'))) commit(K.startGym(data, K.todayKey(), true), 'Program yeniden başladı');
  });
}

/* ---------- Plan sekmesi: kolay menü ---------- */
const menuSeg = () => `<div class="seg pl-menu" role="group" aria-label="Menü">${['easy', 'classic'].map((v) => { const on = K.isEasyMenu(data) === (v === 'easy'); return `<button type="button" data-menu="${v}" class="${on ? 'on' : ''}" aria-pressed="${on}">${v === 'easy' ? 'Kolay menü' : 'Çeşitli menü'}</button>`; }).join('')}</div>`;
const stepsHtml = (steps) => `<ol class="gy-steps">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`;

function easyPrepHtml() {
  const p = K.easyPrep(data);
  return p.sessions.map((s) => `<div class="card"><div class="card-head"><h2>${esc(s.title)} pişirmesi</h2><span class="muted">~${s.min} dk</span></div>
      ${s.dishes.map((d) => `<h3 class="pl-h">${esc(d.name)}, ${d.portions} porsiyon</h3>
        <ul class="pl-items">${d.amounts.map((a) => `<li><span>${esc(a.name)}</span><b>${esc(a.amount)}</b></li>`).join('')}</ul>${stepsHtml(d.steps)}`).join('')}
      <p class="hint">${esc(s.tip)}</p></div>`).join('')
    + `<div class="card"><h2>Yerken hazırlananlar</h2>${p.quick.map((q) => `<details class="gy-q"><summary><b>${esc(q.name)}</b><span>${esc(q.days.join(', '))} · ${q.min} dk</span></summary>${stepsHtml(q.steps)}</details>`).join('')}</div>
    <div class="card"><h2>İşi kolaylaştıranlar</h2><ul class="pl-rules">${K.EASY_RULES.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>`;
}
async function shareShop() {
  const text = K.shoppingText(data, plKey);
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text);
    toast('Liste kopyalandı');
  } catch (e) { if (e.name !== 'AbortError') toast('Paylaşılamadı'); }
}
