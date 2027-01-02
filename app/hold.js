/* Tendon çalışması: haftanın setleri, açıklamalar ve itiş/bekleme setlerini baştan sona yürüten tam ekran sayaç.
   app.js ile aynı genel kapsamı kullanır. */
'use strict';
function tendonWeekHtml() {
  const t = K.tendonWeek(data, wkKey);
  return t.length ? `<div class="gy-ten" role="group" aria-label="Haftanın tendon setleri">${t.map((x) => `<div><span>${esc(x.label)}</span><b>${x.done}/${x.total}</b><i><u style="width:${Math.min(100, (x.done / x.total) * 100)}%"></u></i></div>`).join('')}</div>` : '';
}
function tendonWhyHtml() {
  const link = (x) => `<a href="${x.u}" target="_blank" rel="noopener">${esc(x.t)}</a>`;
  return `<details><summary>Tendon çalışması: neden böyle</summary>
    <p class="hint">${esc(K.TENDON_RULE)}</p>
    <ul class="pl-rules">${K.TENDON_WHY.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    <h3 class="pl-h">Videolardan alınanlar</h3><ul class="pl-rules">${K.TENDON_VIDEOS.map((x) => `<li>${link(x)}: ${esc(x.use)}</li>`).join('')}</ul>
    <h3 class="pl-h">Araştırmalar</h3><ul class="pl-rules">${K.TENDON_SOURCES.map((x) => `<li>${link(x)}</li>`).join('')}</ul></details>`;
}

/** Hareket kartındaki düğme: kalan setleri sayaçla baştan sona yürütür */
function holdGo(x, ek, arr) {
  const plan = K.holdPlan(x, arr);
  const last = plan[plan.length - 1];
  const all = arr.filter(Boolean).length >= x.s;
  return `<button type="button" class="btn small hold-go${all ? ' ghost' : ''}${x.s > 3 ? ' row' : ''}" data-hold="${ek}">${all ? 'Yeniden' : `▶ Başlat, ~${Math.max(1, Math.round((last.at + last.sec) / 60))} dk`}</button>`;
}

/* ---------- tam ekran sayaç ---------- */
const hold = { iv: null, lock: null };
const HOLD_GAP = 4; // sayaç bu kadar saniye çalışmadıysa (ekran kapandı, uygulama değişti) kendini duraklatır
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function startHold(ek) {
  const x = exByKey(ek);
  const bi = Number(ek.replace(/^(u|[gh][ABC]|gL)/, '').split('-')[0]);
  const effort = K.programFor(wkKey, data).blocks[bi].effort;
  const plan = K.holdPlan(x, ((data.workouts || {})[wkKey] || {})[ek]);
  if (!plan.length) return;
  wakeAudio();
  clearInterval(timer.iv);
  $('#timer').classList.remove('show');
  Object.assign(hold, { ek, x, key: wkKey, plan, t: 0, last: Date.now(), phase: null, left: -1, saved: new Set(), next: null, over: false });
  $('#hName').textContent = x.n;
  $('#hSub').textContent = effort ? `Güç ${effort}/10` : '';
  $('#hold').hidden = false;
  document.body.style.overflow = 'hidden';
  setHoldPaused(false);
  drawHold();
  clearInterval(hold.iv);
  hold.iv = setInterval(tickHold, 100);
  $('#hPause').focus();
}

/** Ekran açık kalsın; kilit gelene kadar sayaç kapandıysa hemen bırakılır */
async function holdAwake(on) {
  hold.awake = on;
  try {
    if (!on) { if (hold.lock) hold.lock.release(); hold.lock = null; return; }
    if (!navigator.wakeLock || (hold.lock && !hold.lock.released)) return;
    const l = await navigator.wakeLock.request('screen');
    if (hold.awake) hold.lock = l; else l.release();
  } catch { /* desteklenmiyor: sayaç yine çalışır */ }
}

function setHoldPaused(v) {
  hold.paused = v;
  hold.last = Date.now();
  $('#hold').classList.toggle('paused', v);
  $('#hPause').textContent = v ? 'Devam et' : 'Duraklat';
  holdAwake(!v);
}

function tickHold() {
  const dt = (Date.now() - hold.last) / 1000;
  hold.last = Date.now();
  if (hold.paused || hold.over) return;
  if (dt > HOLD_GAP || dt < 0) { setHoldPaused(true); return; }
  hold.t += dt;
  drawHold();
}

/** Biten setleri işaretler; elle işaretlenmiş olana dokunmaz */
function saveHold(finished) {
  for (const si of finished) {
    if (hold.saved.has(si)) continue;
    hold.saved.add(si);
    if (!((data.workouts || {})[hold.key]?.[hold.ek] || [])[si]) commit(K.toggleSet(data, hold.key, hold.ek, si));
  }
}

function drawHold() {
  const { plan, x } = hold;
  const now = K.holdAt(plan, hold.t);
  const p = now.phase;
  saveHold(now.finished);
  if (now.over) { endHold(); return; }
  const last = plan[plan.length - 1];
  if (p !== hold.phase) {
    hold.phase = p;
    if (p.kind === 'on') beep(880, 0.25); else if (p.kind !== 'prep') beep(440, 0.35);
    try { if (navigator.vibrate) navigator.vibrate(p.kind === 'on' ? 200 : 80); } catch { /* yok */ }
    $('#hold').dataset.kind = p.kind;
    $('#hWord').textContent = K.HOLD_WORD(p, x.hold);
    $('#hSide').textContent = K.holdSide(p, x.hold);
    $('#hSet').textContent = K.holdCount(plan, p, x.s);
    $('#hSkip').disabled = p.kind === 'on' || p.kind === 'off';
  } else if (now.left !== hold.left && now.left <= 3 && (p.kind === 'prep' || p.kind === 'rest')) beep(660, 0.08);
  hold.left = now.left;
  $('#hNum').textContent = now.left;
  $('#hLeft').textContent = `kalan ${mmss(Math.ceil(last.at + last.sec - hold.t))}`;
  $('#hBar').style.width = `${(hold.t / (last.at + last.sec)) * 100}%`;
}

function endHold() {
  hold.over = true;
  hold.next = K.nextHold(data, hold.key, hold.ek);
  beep(880, 0.2); beep(1175, 0.45, 0.22);
  try { if (navigator.vibrate) navigator.vibrate([150, 80, 300]); } catch { /* yok */ }
  holdAwake(false);
  $('#hold').dataset.kind = 'done';
  $('#hWord').textContent = 'Bitti';
  $('#hNum').textContent = '✓';
  $('#hSide').textContent = hold.next ? `Sırada ${hold.next.x.n}` : '';
  $('#hSet').textContent = `${hold.saved.size} set işaretlendi`;
  $('#hLeft').textContent = '';
  $('#hBar').style.width = '100%';
  $('#hPause').textContent = hold.next ? 'Sıradakine geç' : 'Kapat';
  $('#hSkip').disabled = true;
}

function closeHold() {
  clearInterval(hold.iv);
  holdAwake(false);
  $('#hold').hidden = true;
  document.body.style.overflow = '';
  $(`[data-hold="${hold.ek}"]`)?.focus({ preventScroll: true });
}

function bindHold() {
  $('#hClose').onclick = closeHold;
  $('#hPause').onclick = () => {
    if (hold.over) { const n = hold.next; closeHold(); if (n) startHold(n.ek); return; }
    wakeAudio();
    setHoldPaused(!hold.paused);
  };
  $('#hSkip').onclick = () => {
    wakeAudio();
    hold.t = hold.phase.at + hold.phase.sec;
    if (hold.paused) setHoldPaused(false);
    drawHold();
  };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#hold').hidden) closeHold(); });
}
