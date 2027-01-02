// Çekirdek testleri: `npm run test:core`
import assert from 'node:assert/strict';
import { parseMealText } from './parse';

let passed = 0;
const pending: Promise<void>[] = [];
function test(name: string, fn: () => void | Promise<void>) {
  const fail = (e: unknown) => {
    console.error(`✗ ${name}`);
    throw e;
  };
  try {
    const r = fn();
    if (r) pending.push(r.then(() => { passed++; }, fail));
    else passed++;
  } catch (e) { fail(e); }
}

function ids(text: string) {
  return parseMealText(text).items.map((i) => i.food?.id);
}
function first(text: string) {
  const r = parseMealText(text);
  assert.ok(r.items[0], `"${text}" için yemek bulunamadı`);
  return r.items[0];
}

test('virgül ve "ve" ile ayrılmış liste', () => {
  assert.deepEqual(ids('2 yumurta, 1 dilim beyaz peynir ve 5 zeytin'), ['yumurta', 'beyaz-peynir', 'siyah-zeytin']);
});

test('ayraçsız sayı dizisi', () => {
  assert.deepEqual(ids('2 yumurta 1 dilim ekmek 1 bardak çay'), ['yumurta', 'ekmek', 'cay']);
});

test('yazıyla sayı ve buçuk', () => {
  const i = first('iki buçuk dilim ekmek');
  assert.equal(i.qty, 2.5);
  assert.equal(i.grams, 75);
});

test('yarım ekmek = yarım somun', () => {
  const i = first('yarım ekmek');
  assert.equal(i.food?.id, 'ekmek');
  assert.equal(i.grams, 125);
});

test('gram ile', () => {
  const i = first('150 gr tavuk göğüs');
  assert.equal(i.food?.id, 'tavuk-gogus');
  assert.equal(i.grams, 150);
  assert.equal(i.kcal, 248);
});

test('bitişik gram', () => {
  assert.equal(first('200g yoğurt').grams, 200);
});

test('ekli kelimeler ve öğün tespiti', () => {
  const r = parseMealText('kahvaltıda ekmeği ve çayı içtim');
  assert.equal(r.meal, 'kahvalti');
  assert.deepEqual(r.items.map((i) => i.food?.id), ['ekmek', 'cay']);
});

test('Türkçe karakter olmadan', () => {
  assert.deepEqual(ids('1 kase mercimek corbasi, 1 porsiyon tavuk sis, cacik'), ['mercimek-corbasi', 'tavuk-sis', 'cacik']);
});

test('uzun ad kısa addan önce gelir', () => {
  assert.equal(first('1 bardak portakal suyu').food?.id, 'portakal-suyu');
  assert.equal(first('türk kahvesi').food?.id, 'turk-kahvesi');
  assert.equal(first('şekerli türk kahvesi').food?.id, 'sekerli-turk-kahvesi');
  assert.equal(first('patates kızartması').food?.id, 'patates-kizartmasi');
  assert.equal(first('tavuk döner').food?.id, 'doner-tavuk');
});

test('-li eki niteleyicidir', () => {
  assert.equal(first('zeytinli tost').food?.id, 'tost');
  assert.equal(first('peynirli tost').food?.id, 'g-peynirli-tost');
  assert.equal(first('yumurtalı menemen').food?.id, 'menemen');
});

test('su ve içecekler sıvıya sayılır', () => {
  const su = first('2 bardak su');
  assert.equal(su.hydrationMl, 400);
  assert.equal(su.kcal, 0);
  const ayran = first('1 ayran');
  assert.equal(ayran.hydrationMl, 180);
  assert.equal(first('1 şişe su').hydrationMl, 500);
  assert.equal(first('500 ml su').hydrationMl, 500);
  assert.equal(first('bira').hydrationMl, 0);
});

test('su bardağı birimi su sanılmaz', () => {
  const i = first('1 su bardağı süt');
  assert.equal(i.food?.id, 'sut');
  assert.equal(i.grams, 200);
});

test('yemek kaşığı', () => {
  const i = first('2 yemek kaşığı bal');
  assert.equal(i.food?.id, 'bal');
  assert.equal(i.grams, 40);
});

test('tanınmayan parça raporlanır', () => {
  const r = parseMealText('1 lahmacun ve 1 tabak xyzabc');
  assert.deepEqual(r.items.map((i) => i.food?.id), ['lahmacun']);
  assert.equal(r.unknown.length, 1);
});

test('tanınmayan parçanın adı ve miktarı çıkarılır', () => {
  const r = parseMealText('2 kase zorbiko');
  assert.deepEqual(r.unknownItems, [{ text: '2 kase zorbiko', name: 'zorbiko', qty: 2, guess: 500, sure: true }]);
  assert.equal(parseMealText('1 yemek kaşığı ceviche').unknownItems[0].name, 'ceviche');
  assert.equal(parseMealText('bulgogi yedim').unknownItems[0].name, 'bulgogi');
});

test('genişletilmiş veritabanı: yöresel ve dünya yemekleri', () => {
  const id = (t: string) => parseMealText(t).items.map((i) => i.food?.id);
  assert.deepEqual(id('1 tabak körili tavuk'), ['korili-tavuk']);
  assert.deepEqual(id('kremalı mantarlı tavuk'), ['kremali-tavuk']);
  assert.deepEqual(id('fıstık ezmeli tost'), ['fistik-ezmeli-tost']);
  assert.deepEqual(id('etli ekmek'), ['etli-ekmek']);
  assert.deepEqual(id('kuzu tandır ve beyti'), ['kuzu-tandir', 'beyti']);
  assert.deepEqual(id('1 tabak pirinç pilavı üstü kuru fasulye'), ['kurufasulye-pilav']);
  assert.ok(FOODS.length >= 500, `yalnızca ${FOODS.length} yemek`);
});

test('sos/niteleyici yemeğin değerine eklenir', () => {
  const base = parseMealText('1 adet lahmacun').items[0];
  const mod = parseMealText('1 adet kaşarlı lahmacun').items[0];
  assert.equal(mod.food?.id, 'lahmacun');
  assert.ok(mod.kcal > base.kcal, `${mod.kcal} > ${base.kcal}`);
  assert.deepEqual(mod.mods, ['kaşarlı']);
  // Adında zaten olan niteleyici ikinci kez eklenmez
  assert.equal(parseMealText('kremalı makarna').items[0].mods, undefined);
  // "-sız" yokluk bildirir, ayrı yemek sayılmaz
  assert.deepEqual(parseMealText('1 kase misosuz ramen').items.map((i) => i.food?.id), ['ramen']);
});

test('yazım hatası toleransı', () => {
  const id = (t: string) => parseMealText(t).items[0]?.food?.id;
  assert.equal(id('tavkk sote'), 'tavuk-sote');
  assert.equal(id('1 tabak tavuk sotte'), 'tavuk-sote');
  assert.equal(id('mercimel çorbası'), 'mercimek-corbasi');
  assert.equal(id('lahmacum'), 'lahmacun');
  assert.equal(id('salam'), 'salam'); // doğru yazılmış kısa ad bozulmaz
  assert.equal(id('şekersiz kahve'), 'filtre-kahve'); // zıt ek hatalı yazım sayılmaz
});

test('tanınmayan yemek türüne göre tahmin edilir', () => {
  const t = parseMealText('1 kase zorbiko tatlısı');
  assert.equal(t.items[0].estimate, true);
  assert.ok(t.items[0].kcal > 300 && t.items[0].kcal < 700, String(t.items[0].kcal));
  assert.match(t.items[0].label, /Zorbiko tatlısı \(tahmini tatlı\)/);
  // Hiçbir türe uymuyorsa ortalama porsiyon önerilir; miktar yazılmadıysa kendiliğinden eklenmez
  assert.equal(parseMealText('1 kase bulgogi').unknownItems[0].sure, true);
  assert.equal(parseMealText('çok yoruldum').unknownItems[0].sure, false);
});

test('kişisel yemekte ölçü 1 porsiyon sayılır', () => {
  const r = parseMealText('2 kase zorbiko', { zorbiko: 220 });
  assert.equal(r.items[0].kcal, 440);
});

test('kendi eklenen yemekler tanınır', () => {
  const r = parseMealText('2 annemin böreği', { 'annemin böreği': 300 });
  assert.equal(r.items[0].food?.name, 'annemin böreği');
  assert.equal(r.items[0].kcal, 600);
});

test('miktar sonda da yazılabilir, niteleyici ayrı yemek olmaz', () => {
  const r = parseMealText('ananaslı pizza 2 dilim');
  assert.deepEqual(r.items.map((i) => [i.food?.id, i.qty]), [['pizza', 2]]);
  assert.deepEqual(r.unknown, []);
});

test('ölçü sanılan kelimeler yemek adında kullanılabilir', () => {
  assert.equal(first('2 şiş tavuk şiş').food?.id, 'tavuk-sis');
  assert.equal(first('2 şiş tavuk şiş').grams, 120);
  assert.equal(first('patates yemeği').food?.id, 'patates-yemegi');
  assert.equal(first('1 somun ekmek').grams, 250);
});

test('yarım ekmek döner', () => {
  assert.equal(first('yarım ekmek döner').food?.id, 'yarim-ekmek-doner');
});

test('3ü 1 arada', () => {
  assert.equal(first('2 tane 3ü 1 arada').food?.id, '3u1-arada');
});

test('gerçekçi gün', () => {
  const r = parseMealText(
    'Sabah 2 haşlanmış yumurta, 2 dilim tam buğday ekmeği, 1 dilim beyaz peynir, 6 zeytin, domates salatalık ve 2 bardak çay',
  );
  assert.equal(r.items.length, 7);
  assert.equal(r.meal, 'kahvalti');
  const kcal = r.items.reduce((s, i) => s + i.kcal, 0);
  assert.ok(kcal > 400 && kcal < 550, `toplam ${kcal}`);
});


/* ---------- model ve analizler ---------- */
import {
  DEFAULT_DATA, addDays, addDrink, addParsedItems, copyMeal, estimateTdee, macroGoals, migrate, recentFoods,
  setWeight, totals, waterStreak, weightTrend, weeklyRate,
} from './index';

test('v1 verisi taşınır ve makro hedefi üretilir', () => {
  const v1 = { profile: { weight: 80, goal: -500 }, goals: { cal: 1800, water: 2800 }, days: {} };
  const d = migrate(v1);
  assert.equal(d.version, 2);
  assert.ok(d.goals.p >= 140 && d.goals.p <= 150, `protein ${d.goals.p}`);
  assert.deepEqual(d.weights, {});
});

test('makro hedefleri kaloriyle tutarlı', () => {
  const m = macroGoals(2000, 70, 0);
  const kcal = m.p * 4 + m.c * 4 + m.f * 9;
  assert.ok(Math.abs(kcal - 2000) < 20, `toplam ${kcal}`);
});

test('ayrıştırılan kalemler eklenir, içecekler suya sayılır', () => {
  const r = parseMealText('2 yumurta ve 2 bardak su ve 1 ayran');
  const d = addParsedItems(structuredClone(DEFAULT_DATA), '2026-01-01', r.items, 'kahvalti');
  const t = totals(d, '2026-01-01');
  assert.equal(t.water, 580);
  assert.equal(t.cal, 155 + 72);
  assert.equal(d.days['2026-01-01'].food.length, 2); // su yemek listesine girmez
});

test('içecek ekleme: kahve sıvıya %80 sayılır', () => {
  const d = addDrink(structuredClone(DEFAULT_DATA), '2026-01-01', 'filtre-kahve', 250);
  assert.equal(totals(d, '2026-01-01').water, 200);
  assert.equal(d.days['2026-01-01'].food.length, 1);
});

test('öğün kopyalama', () => {
  let d = addParsedItems(structuredClone(DEFAULT_DATA), '2026-01-01', parseMealText('menemen, 2 dilim ekmek').items, 'kahvalti');
  d = copyMeal(d, '2026-01-01', '2026-01-02', 'kahvalti');
  assert.equal(totals(d, '2026-01-02').cal, totals(d, '2026-01-01').cal);
});

test('kilo trendi dalgalanmayı yumuşatır', () => {
  let d = structuredClone(DEFAULT_DATA);
  const start = '2026-01-01';
  for (let i = 0; i < 28; i++) d = setWeight(d, addDays(start, i), 80 - i * 0.07 + (i % 2 ? 0.6 : -0.6));
  const tr = weightTrend(d.weights, addDays(start, 27));
  const rate = weeklyRate(tr)!;
  assert.ok(rate < -0.2 && rate > -0.8, `hız ${rate}`);
  assert.equal(d.profile.weight, d.weights[addDays(start, 27)]);
});

test('uyarlanır harcama tahmini', () => {
  // Günde 2000 kcal yiyip haftada 0,5 kg veren biri: harcama ≈ 2000 + 550
  let d = structuredClone(DEFAULT_DATA);
  const today = '2026-02-01';
  for (let i = 1; i <= 35; i++) {
    const k = addDays(today, -i);
    d = setWeight(d, k, 80 + (i * 0.5) / 7);
    d.days[k] = { food: [{ id: 'x' + i, name: 'gün', cal: 2000, meal: 'ogle', t: 0 }], water: [] };
  }
  const est = estimateTdee(d, today)!;
  assert.ok(est, 'tahmin üretilmedi');
  assert.ok(est.tdee > 2350 && est.tdee < 2750, `harcama ${est.tdee}`);
});

test('yetersiz veride tahmin yok', () => {
  assert.equal(estimateTdee(structuredClone(DEFAULT_DATA)), null);
});

test('su serisi', () => {
  const d = structuredClone(DEFAULT_DATA);
  const today = '2026-03-10';
  for (let i = 1; i <= 4; i++) d.days[addDays(today, -i)] = { food: [], water: [{ id: 'w' + i, ml: 3000, t: 0 }] };
  assert.equal(waterStreak(d, today), 4); // bugün henüz tamamlanmadı, dünden geriye sayar
});

test('son yenenler sıklığa göre', () => {
  let d = structuredClone(DEFAULT_DATA);
  const today = '2026-03-10';
  for (let i = 0; i < 3; i++) d = addParsedItems(d, addDays(today, -i), parseMealText('simit').items, 'kahvalti');
  d = addParsedItems(d, today, parseMealText('elma').items, 'ara');
  const r = recentFoods(d, 5, today);
  assert.equal(r[0].name, '1 adet Simit');
  assert.equal(r[0].count, 3);
});


test('porsiyon değiştirme ve öğün taşıma', () => {
  const k = '2026-01-01';
  let d = addParsedItems(structuredClone(DEFAULT_DATA), k, parseMealText('1 porsiyon mantı').items, 'ogle');
  const id = d.days[k].food[0].id;
  d = scaleEntry(d, k, id, 1.5);
  const e = d.days[k].food[0];
  assert.equal(e.name, '1,5 porsiyon Mantı');
  assert.equal(e.cal, 675);
  d = scaleEntry(d, k, id, 1 / 3);
  assert.equal(d.days[k].food[0].name, 'yarım porsiyon Mantı');
  d = moveEntry(d, k, id, 'aksam');
  assert.equal(d.days[k].food[0].meal, 'aksam');
});

/* ---------- veritabanı tutarlılığı ---------- */
import { FOODS, fold, moveEntry, scaleEntry } from './index';

test('kimlikler benzersiz ve değerler mantıklı', () => {
  const ids = new Set<string>();
  for (const f of FOODS) {
    assert.ok(!ids.has(f.id), `yinelenen kimlik ${f.id}`);
    ids.add(f.id);
    // 4/4/9 kuralıyla makrolardan çıkan kalori, etikettekine yakın olmalı (alkol hariç)
    const fromMacros = f.p * 4 + f.c * 4 + f.f * 9;
    const alcohol = f.group === 'icecek' && /bira|sarap|sarabi|raki|viski|votka|\bcin\b|\brom\b|tekila|konyak|likor|vermut|kokteyl|sampanya/.test(fold(f.name));
    // Lif ve organik asit de enerji verir ya da karbonhidrattan düşer: sebze, kepek ve baharatta sapma olağandır
    const fibre = f.id.startsWith('b-') || f.id.startsWith('g-') ? ['sebze', 'meyve', 'diger', 'salata'].includes(f.group) || /haslanmis|firinda|kepeg/.test(fold(f.name)) : false;
    if (!alcohol && !fibre && f.kcal > 20) {
      assert.ok(Math.abs(fromMacros - f.kcal) / f.kcal < 0.3, `${f.id}: ${f.kcal} kcal ama makrolar ${Math.round(fromMacros)}`);
    }
    assert.ok(f.grams > 0, `${f.id} porsiyon gramı yok`);
  }
});

test('her ad kendi yemeğine eşleşir', () => {
  const bad: string[] = [];
  const ownersOf = new Map<string, string[]>();
  for (const x of FOODS) for (const y of x.aliases) ownersOf.set(fold(y), [...(ownersOf.get(fold(y)) ?? []), x.id]);
  for (const f of FOODS) {
    for (const a of f.aliases) {
      const r = parseMealText(a);
      const id = r.items[0]?.food?.id;
      // Aynı adı paylaşan başka yemek varsa kabul et
      const owners = ownersOf.get(fold(a)) ?? [];
      if (!owners.includes(id ?? '')) bad.push(`${a} → ${id ?? 'yok'} (beklenen ${f.id})`);
    }
  }
  assert.deepEqual(bad, []);
});

console.log(`✓ veritabanı: ${FOODS.length} yemek/içecek`);

/* ---------- antrenman ---------- */
import { PROGRAM, burnedKcal, dayProgress, programFor, toggleSet, waterGoalOn, weekProgress } from './index';

test('antrenman: set işaretleme, ilerleme ve su bonusu', () => {
  const monday = '2026-11-09'; // Pazartesi
  assert.equal(programFor(monday).k, 'PZT');
  let d = { ...structuredClone(DEFAULT_DATA), activities: [] }; // aktivitesiz temel program
  assert.equal(waterGoalOn(d, monday), d.goals.water);
  d = toggleSet(d, monday, '0-0', 0);
  d = toggleSet(d, monday, '0-0', 1);
  const p = dayProgress(d, monday);
  assert.equal(p.done, 2);
  assert.equal(p.total, 22);
  assert.equal(waterGoalOn(d, monday), d.goals.water + 500);
  assert.ok(burnedKcal(d, monday) > 10 && burnedKcal(d, monday) < 40, `kcal ${burnedKcal(d, monday)}`);
  d = toggleSet(d, monday, '0-0', 1); // geri al
  assert.equal(dayProgress(d, monday).done, 1);
  const w = weekProgress(d, '2026-11-12');
  assert.equal(w.monday, monday);
  assert.equal(w.planned, 5);
  assert.equal(PROGRAM.length, 7);
});

/* ---------- vücut ---------- */
import {
  MUSCLE_ORDER, bodySvg, composition, dayVolume, development, figureScale, muscleAdvice, navyBodyFat, plannedVolume, setMeasure, weekVolume,
} from './index';

test('kas hacmi: yapılan setler kaslara dağıtılır', () => {
  const mon = '2026-11-09';
  let d = structuredClone(DEFAULT_DATA);
  for (let si = 0; si < 4; si++) d = toggleSet(d, mon, '0-0', si); // 4 set goblet squat
  const v = dayVolume(d, mon);
  assert.equal(v.quads, 4);
  assert.equal(v.glutes, 4);
  assert.equal(v.adductors, 2);
  assert.equal(v.chest, 0);
  assert.equal(weekVolume(d, '2026-11-15').quads, 4); // aynı hafta (Pazar)
  assert.equal(weekVolume(d, '2026-11-16').quads, 0); // sonraki hafta
  assert.ok(development(d, '2026-11-12').quads > 0);
});

test('program kasları çalıştırıyor; eksik kalanlar için öneri var', () => {
  const p = plannedVolume();
  for (const m of MUSCLE_ORDER) if (m !== 'calves') assert.ok(p[m] >= 3, `${m}: ${p[m]}`);
  assert.ok(p.calves < 1); // programda baldır hareketi yok
  const advice = muscleAdvice(structuredClone(DEFAULT_DATA));
  assert.ok(advice.some((a) => a.muscle === 'calves'));
});

test('ABD Donanması yağ oranı', () => {
  const m = navyBodyFat('m', 178, { waist: 85, neck: 38 })!;
  assert.ok(m > 15 && m < 19, `erkek ${m}`);
  const f = navyBodyFat('f', 165, { waist: 72, neck: 32, hip: 98 })!;
  assert.ok(f > 24 && f < 30, `kadın ${f}`);
  assert.equal(navyBodyFat('f', 165, { waist: 72, neck: 32 }), null); // kalça olmadan hesaplanmaz
});

test('kompozisyon ve ölçü kaydı', () => {
  let d = structuredClone(DEFAULT_DATA);
  d.profile = { ...d.profile, sex: 'm', height: 178, weight: 80, age: 30 };
  assert.equal(composition(d).source, 'bmi');
  d = setMeasure(d, '2026-11-01', { waist: 85, neck: 38 });
  d = setMeasure(d, '2026-11-10', { arm: 34 });
  const c = composition(d);
  assert.equal(c.source, 'navy');
  assert.ok(Math.abs(c.leanKg + c.fatKg - 80) < 0.01);
  assert.ok(c.ffmi > 18 && c.ffmi < 24, `ffmi ${c.ffmi}`);
  assert.ok(c.whtr! > 0.47 && c.whtr! < 0.48);
});

test('vücut prototipi geçerli SVG üretir ve yağ oranıyla genişler', () => {
  const colors = { skin: '#eee', outline: '#999', none: '#ddd', low: '#cfe', building: '#9d9', ideal: '#383', high: '#a33', text: '#000' };
  const dev = Object.fromEntries(MUSCLE_ORDER.map((m) => [m, 0])) as never;
  const thin = bodySvg({ sex: 'm', bodyFat: 12, dev, heat: dev, view: 'front', colors });
  const wide = bodySvg({ sex: 'm', bodyFat: 30, dev, heat: dev, view: 'back', colors });
  assert.ok(thin.startsWith('<svg') && thin.endsWith('</svg>'));
  assert.ok(!/NaN|undefined/.test(thin + wide));
  for (const m of ['chest', 'abs', 'quads']) assert.ok(thin.includes(`data-muscle="${m}"`));
  for (const m of ['upperback', 'glutes', 'hamstrings']) assert.ok(wide.includes(`data-muscle="${m}"`));
});

/* ---------- üst vücut odaklı program ---------- */
import { PROGRAM_UPPER, programOf, resolveExercise } from './index';

test('üst vücut programı: bacak koruma düzeyinde, üst vücut hedef aralıkta', () => {
  const up = plannedVolume('upper');
  const bal = plannedVolume('balanced');
  assert.ok(up.quads <= 6, `ön bacak ${up.quads}`);
  assert.ok(up.quads < bal.quads / 3 && up.hamstrings < bal.hamstrings / 2 && up.glutes < bal.glutes / 2);
  for (const m of ['chest', 'upperback', 'biceps', 'triceps', 'shoulders'] as const) assert.ok(up[m] >= 10, `${m} ${up[m]}`);
  assert.ok(up.chest > bal.chest && up.upperback > bal.upperback && up.biceps > bal.biceps);
  assert.equal(PROGRAM_UPPER.length, 7);
});

test('program değişince eski kayıtlar karışmaz', () => {
  const mon = '2026-11-09';
  let d = structuredClone(DEFAULT_DATA);
  d = toggleSet(d, mon, '0-0', 0); // dengeli programda goblet squat
  d = { ...d, programFocus: 'upper' };
  assert.equal(programOf(d)[0].name, 'Göğüs & Omuz (İtiş)');
  assert.equal(dayProgress(d, mon).done, 0); // yeni programın setleri ayrı
  d = toggleSet(d, mon, 'u0-0', 0); // üst vücut: floor press
  assert.equal(resolveExercise(mon, 'u0-0')?.n, 'Tek Kol Floor Press');
  assert.equal(resolveExercise(mon, '0-0')?.n, 'Tempolu Goblet Squat');
  const v = dayVolume(d, mon);
  assert.equal(v.quads, 1); // eski squat seti hâlâ sayılır
  assert.equal(v.chest, 1);
  assert.equal(dayProgress(d, mon).done, 1);
  assert.ok(muscleAdvice(d).some((a) => a.text.includes('bölgesel')));
});

test('ölçüden sonraki kilo değişimi yağ oranına ve çizime yansır', () => {
  let d = structuredClone(DEFAULT_DATA);
  d.profile = { ...d.profile, sex: 'm', height: 178, age: 30 };
  d = setWeight(d, '2026-10-01', 86);
  d = setMeasure(d, '2026-10-01', { waist: 92, neck: 39 });
  const c0 = composition(d);
  assert.equal(c0.source, 'navy');
  d = setWeight(d, '2026-11-01', 82); // 4 kg verdi, yeni ölçü yok
  const c1 = composition(d);
  assert.equal(c1.source, 'navy-weight');
  assert.ok(Math.abs(c1.leanKg - c0.leanKg) < 0.01, 'yağsız kütle korunur');
  assert.ok(c1.bodyFat < c0.bodyFat - 3, `${c0.bodyFat} → ${c1.bodyFat}`);
  // yeni bel ölçüsü girilince yine ölçüye döner
  d = setMeasure(d, '2026-11-01', { waist: 88 });
  assert.equal(composition(d).source, 'navy');
  // çizim genişliği yağ oranıyla değişir
  assert.ok(figureScale(c1.bodyFat).body < figureScale(c0.bodyFat).body);
});

/* ---------- dış aktiviteler (basketbol) ---------- */
import { activityKcal, toggleActivity, toggleActivitySkip } from './index';

test('basketbol: önceki gün ve o gün plana göre, sonraki gün tike göre; gitmedim seçilirse normal', () => {
  const mon = '2026-11-09', tue = '2026-11-10', wed = '2026-11-11', sat = '2026-11-14';
  let d = structuredClone(DEFAULT_DATA); // varsayılan: Salı basketbol 90 dk
  d.profile = { ...d.profile, weight: 80 };
  const names = (k: string, dd = d) => programFor(k, dd).blocks!.flatMap((b) => b.ex.filter((x) => !x.skip).map((x) => x.n));

  // Pazartesi (dengeli program): bacak yarıya, swing yok, tükenişe gitme notu
  const monP = programFor(mon, d);
  assert.ok(monP.notes![0].includes('Ertesi gün') && monP.notes![0].includes('tükenişe gitme'));
  assert.ok(!names(mon).includes('Tek Kol Swing'));
  assert.equal(monP.blocks![0].ex[0].s, 2);

  // Salı, işaretlenmeden de (plana göre): kettlebell sonra/isteğe bağlı, ısınma var, kavrama/triseps yok
  const tueP = programFor(tue, d);
  assert.equal(tueP.optional, true);
  assert.ok(tueP.notes![0].includes('SONRA'));
  assert.ok(tueP.blocks!.some((b) => b.pre && b.t.includes('ısınma')));
  for (const n of ['Tek Kol Floor Press', 'Ayak Yüksek Push-up']) assert.ok(!names(tue).includes(n), n); // dengeli Salı: itiş
  // Çarşamba henüz işaretlenmediği için normal
  assert.ok(!(programFor(wed, d).notes?.length));
  assert.equal(activityKcal(d, tue), 0);

  // Gittim: kalori, su, Çarşamba toparlanma
  d = toggleActivity(d, tue, 'basketbol');
  assert.ok(programFor(wed, d).blocks!.some((b) => b.t.includes('toparlanma')));
  assert.ok(activityKcal(d, tue) > 500 && activityKcal(d, tue) < 900);
  assert.equal(waterGoalOn(d, tue), d.goals.water + 550);
  assert.ok(dayVolume(d, tue).calves >= 2);

  // Üst vücut programı: Pazartesi triseps/kavrama -1 set, Salı çekiş günü kavrama hareketleri yok
  const up = { ...d, programFocus: 'upper' as const };
  const upMon = programFor(mon, up);
  assert.equal(upMon.blocks![2].ex[0].n, 'Overhead Triceps Extension');
  assert.equal(upMon.blocks![2].ex[0].s, 2); // 3 → 2
  for (const n of ['Kettlebell Curl', 'Hammer Curl', 'Suitcase Carry']) assert.ok(!names(tue, up).includes(n), n);
  assert.ok(names(tue, up).includes('Tek Kol Row'));
  assert.ok(!names(sat, up).includes('Goblet Squat (hafif)'));

  // Gitmedim: Pazartesi, Salı, Çarşamba normal; kalori yok
  let skip = toggleActivity(d, tue, 'basketbol'); // tik kaldır
  skip = toggleActivitySkip(skip, tue, 'basketbol');
  assert.equal(programFor(mon, skip).notes, undefined);
  assert.equal(programFor(tue, skip).optional, undefined);
  assert.ok(!(programFor(wed, skip).notes?.length));
  assert.equal(activityKcal(skip, tue), 0);
  // tekrar basınca plana döner
  assert.equal(programFor(tue, toggleActivitySkip(skip, tue, 'basketbol')).optional, true);
});

/* ---------- haftalık diyet planı ---------- */
import {
  planDayMeals, planDayKind, togglePlanMeal, planEaten, toggleOffice, shoppingList, toggleShopItem, prepSummary,
  planWeekSummary, toggleSupp, suppTaken, weekdayOf, weekStart, removeEntry as removeEntryP,
} from './index';

test('plan: gün öğünleri, ofis günü ve gün türü', () => {
  const d = structuredClone(DEFAULT_DATA);
  const tue = '2026-11-10'; // Salı: basketbol
  assert.equal(weekdayOf(tue), 1);
  assert.equal(weekStart(tue), '2026-11-09');
  assert.equal(planDayKind(d, tue), 'basket');
  const meals = planDayMeals(d, tue);
  assert.deepEqual(meals.map((m) => m.meal), ['kahvalti', 'ogle', 'ara', 'ara', 'ara', 'aksam']);
  assert.ok(meals[1].box, 'ofis değilse öğle kutudan');
  const off = toggleOffice(d, 1);
  assert.equal(planDayMeals(off, tue)[1].office, true);
  assert.equal(planDayKind(d, '2026-11-15'), 'rest'); // Pazar
});

test('plan: yedim kutusu günlüğe ekler ve geri alır', () => {
  let d = structuredClone(DEFAULT_DATA);
  const k = '2026-11-12';
  d = togglePlanMeal(d, k, 0);
  assert.equal(planEaten(d, k, 0), true);
  const e = d.days[k].food[0];
  assert.equal(e.meal, 'kahvalti');
  assert.ok(e.cal > 300 && e.cal < 700, String(e.cal));
  d = togglePlanMeal(d, k, 0);
  assert.equal(planEaten(d, k, 0), false);
  assert.equal(d.days[k].food.length, 0);
  // Günlükten elle silinirse yenmemiş sayılır
  d = togglePlanMeal(d, k, 2);
  d = removeEntryP(d, k, 'food', d.days[k].food[0].id);
  assert.equal(planEaten(d, k, 2), false);
});

test('plan: alışveriş listesi, hazırlık ve haftalık özet', () => {
  let d = structuredClone(DEFAULT_DATA);
  const k = '2026-11-11';
  const list = shoppingList(d, k);
  const protein = list.find((g) => g.title === 'Protein')!;
  const tavuk = protein.items.find((i) => i.id === 'tavuk')!;
  assert.match(tavuk.amount, /kg$/);
  d = toggleShopItem(d, k, 'tavuk');
  assert.equal(shoppingList(d, '2026-11-15').find((g) => g.title === 'Protein')!.items.find((i) => i.id === 'tavuk')!.checked, true);
  assert.equal(shoppingList(d, '2026-11-16').find((g) => g.title === 'Protein')!.items.find((i) => i.id === 'tavuk')!.checked, false);
  const prep = prepSummary(d);
  assert.equal(prep.boxes.length, 14);
  assert.equal(prep.oats, 3);
  const off = toggleOffice(toggleOffice(d, 0), 2);
  assert.equal(prepSummary(off).boxes.length, 12);
  const w = planWeekSummary(d, k);
  assert.equal(w.days.length, 7);
  assert.ok(w.avg > 1800 && w.avg < 2600, String(w.avg));
  assert.ok(w.days.every((x) => x.l > 25), 'lif günlük 25 g üstü');
  d = toggleSupp(d, k, 'd3');
  assert.equal(suppTaken(d, k, 'd3'), true);
});


/* ---------- salon ve güne özel aktiviteler ---------- */
import { addDayActivity, removeDayActivity, activitiesOn as actsOn, activityDone as actDone, gymProgramOf, setGymProgram, isDayActivity, planDayKind as pdk, programFor as pf } from './index';

test('güne özel salon aktivitesi: ekle, tik, program, sil', () => {
  let d = { ...structuredClone(DEFAULT_DATA), activities: [] };
  const thu = '2026-11-12';
  d = addDayActivity(d, thu, 'gym', 75, '', 'B');
  const a = actsOn(d, thu)[0];
  assert.equal(a.type, 'gym');
  assert.equal(a.name, 'Salon antrenmanı');
  assert.equal(isDayActivity(d, thu, a.id), true);
  assert.equal(actDone(d, thu, a.id), true, 'geçmiş gün eklenince gittim sayılır');
  assert.equal(gymProgramOf(d, thu, a.id), 'B');
  assert.equal(actsOn(d, '2026-11-19').length, 0, 'haftaya tekrar etmez');
  // Aynı gün kettlebell isteğe bağlı, bacaklar çıkar; plan ek öğünü whey
  const p = pf(thu, d);
  assert.equal(p.optional, true);
  assert.equal(pdk(d, thu), 'kb');
  d = setGymProgram(d, thu, a.id, 'free');
  assert.equal(gymProgramOf(d, thu, a.id), 'free');
  d = removeDayActivity(d, thu, a.id);
  assert.equal(actsOn(d, thu).length, 0);
  assert.equal(actDone(d, thu, a.id), false);
});

test('haftalık salon: program sırayla A/B', () => {
  const d = { ...structuredClone(DEFAULT_DATA), activities: [
    { id: 's1', name: 'Salon', type: 'gym' as const, day: 2, minutes: 70 },
    { id: 's2', name: 'Salon', type: 'gym' as const, day: 4, minutes: 70 },
  ] };
  assert.equal(gymProgramOf(d, '2026-11-11', 's1'), 'A');
  assert.equal(gymProgramOf(d, '2026-11-13', 's2'), 'B');
});


/* ---------- öğle yemeği: kutu / yemekhane / dışarıda ---------- */
import { setLunchMode, setOutPick, lunchModeOf, OUT_MENUS, planDayMeals as pdm, togglePlanMeal as tpm, planEaten as pe, toggleOffice as tof, shoppingList as shl } from './index';

test('öğle yemeği gün gün değişir; dışarıda menü seçilir', () => {
  let d = tof(structuredClone(DEFAULT_DATA), 1); // Salı ofis günü
  const tue = '2026-11-10';
  assert.equal(lunchModeOf(d, tue), 'office');
  d = tpm(d, tue, 1); // yemekhane öğlesi yendi
  assert.equal(d.days[tue].food.length, 1);
  d = setLunchMode(d, tue, 'out');
  assert.equal(d.days[tue].food.length, 0, 'öğle değişince eski kayıt çıkar');
  assert.equal(pe(d, tue, 1), false);
  let l = pdm(d, tue)[1];
  assert.equal(l.out, true);
  assert.equal(l.name, OUT_MENUS[0].name);
  d = setOutPick(d, tue, 2);
  l = pdm(d, tue)[1];
  assert.equal(l.name, OUT_MENUS[2].name);
  assert.equal(lunchModeOf(d, '2026-11-17'), 'office', 'sonraki salı yine haftalık düzen');
  // Ev gününde dışarıda yenince alışverişten o kutunun malzemesi düşer
  const before = shl(d, tue).flatMap((g) => g.items).find((i) => i.id === 'tavuk')!.amount;
  const d2 = setLunchMode(d, '2026-11-11', 'out');
  const after = shl(d2, tue).flatMap((g) => g.items).find((i) => i.id === 'tavuk')!.amount;
  assert.notEqual(before, after);
  // Haftalık düzene geri dönünce gün seçimi silinir
  assert.equal(lunchModeOf(setLunchMode(d, tue, 'office'), tue), 'office');
  assert.ok(OUT_MENUS.every((m) => { const k = m.items.length; return k > 0; }));
});


/* ---------- haftalık denge ve kendi alışveriş ürünleri ---------- */
import { weekPlan, isFishMeal, addFoodEntry as afe, setLunchMode as slm, setOutPick as sop, customShop, addShopCustom, toggleShopCustom, removeShopCustom, copyShopCustomFromLastWeek, OUT_MENUS as OM } from './index';

test('haftalık denge: planın kendi balıkları değişmez', () => {
  const d = structuredClone(DEFAULT_DATA);
  const wp = weekPlan(d, '2026-11-09', '2026-11-08');
  assert.equal(wp.fish, wp.fishCap);
  assert.ok(wp.days.every((x) => x.meals.every((m) => !/Haftalık denge|yer değiştirdi|tavuğa döndü/.test(m.note ?? ''))));
});

test('haftalık denge: öğlen balık → akşam balığı başka günle yer değiştirir, fazlası tavuğa döner', () => {
  const mon = '2026-11-09';
  const fishMenu = OM.findIndex((m) => isFishMeal(m));
  let d = sop(slm(structuredClone(DEFAULT_DATA), mon, 'out'), mon, fishMenu);
  const base = weekPlan(structuredClone(DEFAULT_DATA), mon, '2026-11-08');
  const wp = weekPlan(d, mon, '2026-11-08');
  const monDays = wp.days[0].meals;
  assert.equal(isFishMeal(monDays[1]), true, 'öğle dışarıda balık');
  assert.equal(isFishMeal(monDays[monDays.length - 1]), false, 'akşam artık balık değil');
  assert.match(monDays[monDays.length - 1].note ?? '', /yer değiştirdi/);
  assert.equal(wp.fish, base.fish, 'haftalık balık sayısı sınırda kalır');
  // Günlüğe yazılan balık da sayılır: Perşembe öğlen levrek → akşam ton balıklı kutu cumaya kayar
  d = afe(structuredClone(DEFAULT_DATA), '2026-11-12', { name: 'Levrek ızgara', cal: 400, meal: 'ogle' });
  const w2 = weekPlan(d, '2026-11-12', '2026-11-12');
  const thu = w2.days[3].meals;
  assert.equal(isFishMeal(thu[thu.length - 1]), false);
  assert.ok(w2.days.slice(4).some((x) => x.meals.some((m) => /Perşembe akşamından kaydırıldı/.test(m.note ?? ''))));
});

test('haftalık denge: önceki günlerin fazlası kalan günlerden düşülür', () => {
  let d = structuredClone(DEFAULT_DATA);
  d = afe(d, '2026-11-09', { name: 'Doğum günü yemeği', cal: 3300, meal: 'aksam' });
  const before = weekPlan(structuredClone(DEFAULT_DATA), '2026-11-09', '2026-11-11');
  const wp = weekPlan(d, '2026-11-09', '2026-11-11');
  assert.ok(wp.surplus > 800, String(wp.surplus));
  assert.ok(wp.perDayCut > 0 && wp.perDayCut <= 300);
  const k = (w: typeof wp, i: number) => w.days[i].meals.reduce((a, m) => a + m.items.reduce((s, [id, g]) => s + g, 0), 0);
  assert.ok(k(wp, 4) < k(before, 4), 'cuma porsiyonu küçüldü');
  assert.equal(k(wp, 2), k(before, 2), 'bugün (çarşamba) değişmez');
  assert.ok(wp.messages.some((m) => /fazla yendi/.test(m)));
});

test('alışveriş listesine kendi ürünleri', () => {
  let d = structuredClone(DEFAULT_DATA);
  const k = '2026-11-11';
  d = addShopCustom(d, k, '  Deterjan ', '1 adet');
  d = addShopCustom(d, k, '');
  assert.equal(customShop(d, '2026-11-15').length, 1);
  const id = customShop(d, k)[0].id;
  d = toggleShopCustom(d, k, id);
  assert.equal(customShop(d, k)[0].done, true);
  const next = copyShopCustomFromLastWeek(d, '2026-11-18');
  assert.deepEqual(customShop(next, '2026-11-18').map((x) => [x.name, x.qty, !!x.done]), [['Deterjan', '1 adet', false]]);
  d = removeShopCustom(d, k, id);
  assert.equal(customShop(d, k).length, 0);
});


/* ---------- antrenman günü hedef artışı ---------- */
import { goalsOn, trainingBoost, toggleSet as tset, toggleActivitySkip as tskip, addDayActivity as ada, todayKey as tdk, weekStart as wst, addDays as adk } from './index';

test('antrenman günü kalori ve protein hedefi artar', () => {
  const base = { ...structuredClone(DEFAULT_DATA), activities: [] as any[] };
  base.profile.weight = 90;
  const futureMon = adk(wst(tdk()), 7); // gelecek pazartesi: kettlebell günü
  const futureSun = adk(futureMon, 6); // pazar: dinlenme
  const g = goalsOn(base, futureMon);
  assert.ok(g.cal - base.goals.cal >= 150 && g.cal - base.goals.cal <= 450, String(g.cal - base.goals.cal));
  assert.equal(g.p - base.goals.p, 25);
  assert.equal(Math.round((g.cal - base.goals.cal - 25 * 4) / 4), g.c - base.goals.c);
  assert.equal(goalsOn(base, futureSun).cal, base.goals.cal, 'dinlenme günü değişmez');
  // Geçmiş gün: yalnızca yapılan sayılır
  const pastMon = '2026-11-09';
  assert.equal(trainingBoost(base, pastMon).kcal, 0);
  let d = base;
  for (let i = 0; i < 4; i++) d = tset(d, pastMon, '0-0', i);
  assert.ok(trainingBoost(d, pastMon).kcal >= 150);
  // Salon eklenince dinlenme günü de antrenman günü olur
  const s2 = ada(base, futureSun, 'gym', 75);
  assert.ok(goalsOn(s2, futureSun).cal > base.goals.cal);
  // "Gitmedim" artışı kaldırır
  const id = s2.extraActivities![futureSun][0].id;
  assert.equal(goalsOn(tskip(s2, futureSun, id), futureSun).cal, base.goals.cal);
  // Ayardan kapatılabilir
  assert.equal(goalsOn({ ...base, trainingBoost: false }, futureMon).cal, base.goals.cal);
});

/* ---------- fotoğraftan tanıma, etiket, barkod, widget ---------- */
import {
  addScanItems, applyWidgetLog, energyMatches, offUrl, ownByBarcode, parseOffProduct, parseQuantity, parseQuickLink,
  parseFatsecret, fatsecretUrl, parseVision, parseVisionMessage, pickVisionModel, setScanGrams, setScanValue, validBarcode, visionRequest,
  customFoodList, editCustomFood, removeCustomFood, labelResult, mergeLabel, OcrLine, parseLabelLines, readLabelPage, sameValues,
} from './index';

test('barkod denetimi', () => {
  assert.ok(validBarcode('8690526063508') && validBarcode('5449000000996') && validBarcode('96385074'));
  assert.ok(!validBarcode('8690526063507') && !validBarcode('123') && !validBarcode('abc'));
  assert.ok(offUrl('8690526063508').includes('/v3.4/product/8690526063508.json'));
});

const OFF = { status: 'success', product: { product_name: 'Burçak Milk Chocolate Biscuits 114 g', brands: 'Eti', quantity: '114 g', product_quantity: 114,
  nutriments: { 'energy-kcal_100g': 489, 'energy-kj_100g': 2048, proteins_100g: 7, carbohydrates_100g: 59.8, fat_100g: 23.8 } } };
test('Open Food Facts ürünü', () => {
  const { result, name } = parseOffProduct(OFF, '8690526063508');
  assert.equal(name, 'Eti Burçak Milk Chocolate Biscuits');
  const it = result!.items[0];
  assert.deepEqual([it.grams, it.kcal, it.unit, it.barcode], [114, 557, 'g', '8690526063508']);
  assert.equal(result!.check, false);
  assert.equal(setScanGrams(it, 50).kcal, 245);
  assert.equal(parseOffProduct({ product: { product_name: 'X' } }, '1').result, null);
  assert.equal(parseOffProduct({ status: 'failure' }, '1').result, null);
  // Yalnızca kJ girilmiş içecek
  const d = parseOffProduct({ product: { product_name: 'Ayran', quantity: '20 cl', nutriments: { 'energy-kj_100g': '150', proteins_100g: 1.7, carbohydrates_100g: 2.4, fat_100g: 1.8 } } }, '2').result!.items[0];
  assert.deepEqual([d.unit, d.grams, d.per100.kcal], ['ml', 200, 36]);
  assert.deepEqual(parseQuantity('6 x 30 g'), { amount: 180, unit: 'g' });
  assert.deepEqual(parseQuantity('1,5 L'), { amount: 1500, unit: 'ml' });
});

/** "Yağ (g)|23,8|7,1" satırlarını okuyucunun verdiği biçime çevirir; sütunlar x = 0,1 / 0,55 / 0,8 */
const labelLines = (text: string, cols = [100, 550, 800]): OcrLine[] => text.split('\n').flatMap((row, i) =>
  row.split('|').map((t, j) => ({ t: t.trim(), x: cols[j], y: 100 + i * 40, dx: t.trim().length * 12, dy: 0, h: 24, words: words(t.trim()) }))).filter((l) => l.t);
const words = (t: string) => { const out = []; for (const m of t.matchAll(/\S+/g)) out.push({ t: m[0], a: m.index / t.length, b: (m.index + m[0].length) / t.length }); return out; };
const LABEL = `Besin Değerleri|100 g|30 g
Enerji (kJ/kcal)|2048 / 489|614 / 147
Yağ (g)|23,8|7,1
- Doymuş Yağ (g)|13,9|4,2
Karbonhidrat (g)|59,8|17,9
- Şekerler (g)|26,4|7,9
Lif (g)|4,3|1,3
Protein (g)|7,0|2,1
Tuz (g)|0,80|0,24`;
const vals = (r: ReturnType<typeof parseLabelLines>) => r && [r.kcal, r.p, r.c, r.f];

test('besin tablosu', () => {
  const r = parseLabelLines(labelLines(LABEL))!;
  assert.deepEqual([vals(r), r.check, r.unit], [[489, 7, 59.8, 23.8], false, 'g']);
  // Porsiyon sütunu önce
  const swap = parseLabelLines(labelLines(LABEL.split('\n').map((l) => { const [a, b, c] = l.split('|'); return [a, c, b].join('|'); }).join('\n')))!;
  assert.deepEqual([vals(swap), swap.check], [[489, 7, 59.8, 23.8], false]);
  // Kaçan ondalık virgülü enerjiden anlaşılır, yanlış değer sessizce geçmez
  const dot = parseLabelLines(labelLines(LABEL.replace('59,8', '598')))!;
  assert.ok(dot.check || dot.c === 59.8);
  // Tutmayan rakamlar uyarı verir
  const off = parseLabelLines(labelLines('|100 g\nEnerji (kcal)|489\nYağ (g)|2,8\nKarbonhidrat (g)|19,8\nProtein (g)|7,0'));
  assert.ok(!off || off.check);
  assert.equal(parseLabelLines(labelLines('Afiyet olsun\nSoğuk içiniz\nNet 330 ml')), null);
  assert.equal(parseLabelLines([]), null);
});

test('etiket okuma akışı ve karşılaştırma', async () => {
  const ask: string[] = [];
  const run = (first: string, zoomed: string) => async (q: any) => {
    ask.push(q.strips ? 'şerit' : q.region ? 'yakın' : 'sayfa');
    return { lines: q.strips ? [] : labelLines(q.region ? zoomed : first), width: 1000, height: 1400 };
  };
  const good = (await readLabelPage(run(LABEL, LABEL)))!;
  assert.deepEqual([vals(good), good.check, ask.includes('yakın')], [[489, 7, 59.8, 23.8], false, false]);
  // İlk bakışta okunamayan sayı yakından bakınca bulunur
  const second = (await readLabelPage(run(LABEL.replace('23,8|7,1', '|').replace('7,0|2,1', '|'), LABEL)))!;
  assert.deepEqual([vals(second), second.check], [[489, 7, 59.8, 23.8], false]);
  assert.equal(await readLabelPage(run('Afiyet olsun', 'Afiyet olsun')), null);

  const label = labelResult(good);
  const off = parseOffProduct(OFF, '8690526063508').result!;
  assert.deepEqual([mergeLabel(label, off).used, mergeLabel(label, off).result.items[0].name], ['same', 'Eti Burçak Milk Chocolate Biscuits']);
  // Veritabanı yanlışsa paketteki tablo geçer; ad, barkod ve miktar kalır
  const wrong = { ...off, items: [{ ...off.items[0], per100: { kcal: 420, p: 7, c: 70, f: 12 } }] };
  const m = mergeLabel(label, wrong);
  assert.deepEqual([m.used, m.result.items[0].barcode, m.result.items[0].grams === (good.portion ?? 114), m.result.items[0].per100.kcal], ['label', '8690526063508', true, 489]);
  // Emin olunmayan okuma barkodun önüne geçmez
  assert.equal(mergeLabel({ ...label, check: true }, wrong).used, 'other');
  assert.equal(mergeLabel(null, wrong).used, 'other');
  assert.ok(energyMatches({ kcal: 489, p: 7, c: 59.8, f: 23.8 }) && !energyMatches({ kcal: 489, p: 7, c: 5.9, f: 2.3 }));
  assert.ok(sameValues({ kcal: 489, p: 7, c: 59.8, f: 23.8 }, { kcal: 490, p: 7, c: 60, f: 24 }));
});

test('FatSecret satırı', () => {
  const a = parseFatsecret('Mantı\nher 100 g - Kaloriler: 179kcal | Yağ: 4,76g | Karb: 25,93g | Prot: 8,07g')!.items[0];
  assert.deepEqual([a.name, a.grams, a.kcal, a.p, a.c, a.f], ['Mantı', 100, 179, 8.1, 25.9, 4.8]);
  const b = parseFatsecret('Etli Mantı\nher 1 kase - Kaloriler: 306kcal | Yağ: 11,89g | Karb: 27,78g | Prot: 20,13g\nDiğer Boyutlar:\n1 porsiyon - 306kcal, 1 adet - 29kcal, 100 g - 191kcal')!;
  assert.deepEqual([b.items[0].grams, b.items[0].kcal, b.items[0].per100.kcal.toFixed(0)], [160, 306, '191']);
  const c = parseFatsecret('her 2 çorba kaşığı - Kaloriler: 90kcal | Yağ: 5g | Karb: 9g | Prot: 1g')!;
  assert.deepEqual([c.items[0].grams, c.items[0].kcal], [30, 90]);
  assert.equal(parseFatsecret('2 yumurta ve 1 kase çorba'), null);
  assert.ok(fatsecretUrl('etli mantı').endsWith('q=etli%20mant%C4%B1'));
});

test('Claude yanıtı denetlenir', () => {
  const body = JSON.stringify({ items: [{ name: 'Mantı', grams: 300, unit: 'g', kcal: 540, p: 21, c: 66, f: 21 }, { name: 'Bozuk', grams: 0, unit: 'g', kcal: 5, p: 0, c: 0, f: 0 }], note: 'Tahmin' });
  const ok = parseVisionMessage({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: body }] })!;
  assert.deepEqual(ok.items.map((i) => [i.name, i.grams, i.kcal, i.p]), [['Mantı', 300, 540, 21]]);
  for (const stop of ['refusal', 'max_tokens', 'schema_enforcement_failed']) assert.equal(parseVisionMessage({ stop_reason: stop, content: [{ type: 'text', text: body }] }), null);
  assert.equal(parseVision(null).items.length, 0);
  // Tablodan 100 g sütunu aktarılır, porsiyon burada hesaplanır; tutmayan rakamlar uyarı verir
  const t = { name: 'Bisküvi', grams: 30, unit: 'g', read: true, per: 100, kj: 2048, kcal: 489, p: 7, c: 59.8, f: 23.8 };
  const tr = parseVision({ items: [t] });
  assert.deepEqual([tr.items[0].kcal, tr.items[0].per100.f, tr.read, tr.check], [147, 23.8, true, undefined]);
  assert.equal(parseVision({ items: [{ ...t, c: 5.98 }] }).check, true);
  assert.equal(parseVision({ items: [{ ...t, kj: 1048 }] }).check, true);
  assert.equal(parseVision({ items: [{ ...t, read: false, per: 30, kj: 0, kcal: 120, p: 2, c: 14, f: 5 }] }).check, undefined);
  assert.equal(setScanValue(ok.items[0], 'kcal', 600).per100.kcal, 200);
  assert.equal(pickVisionModel(['claude-sonnet-x', 'claude-opus-y', 'claude-opus-x']), 'claude-opus-y');
  assert.equal(pickVisionModel([]), undefined);
  const req = visionRequest('m', 'AAA');
  assert.equal((req.messages[0].content[0] as any).source.data, 'AAA');
});

test('kaydedilen yemek düzeltilir ve silinir', () => {
  let d: Data = { ...structuredClone(DEFAULT_DATA), customFoods: { börek: 300, bisküvi: { kcal: 999, p: 1, c: 2, f: 3, grams: 100, barcode: '8690526063508' } } };
  assert.deepEqual(customFoodList(d).map(([n]) => n), ['bisküvi', 'börek']);
  d = editCustomFood(d, 'bisküvi', { kcal: 489, p: 7, c: 59.8, f: 23.8, grams: 100 })!;
  assert.deepEqual(ownByBarcode(d, '8690526063508')!.items[0].per100.kcal, 489);
  d = editCustomFood(d, 'börek', { kcal: 280, p: 0, c: 0, f: 0, grams: 0 })!;
  assert.equal(d.customFoods['börek'], 280);
  assert.equal(editCustomFood(d, 'börek', { kcal: 280, p: 9, c: 0, f: 0, grams: 0 }), null);
  assert.equal(editCustomFood(d, 'bisküvi', { kcal: 489, p: 70, c: 59.8, f: 23.8, grams: 100 }), null);
  assert.equal(editCustomFood(d, 'yok', { kcal: 1, p: 0, c: 0, f: 0, grams: 1 }), null);
  assert.deepEqual(Object.keys(removeCustomFood(d, 'börek').customFoods), ['bisküvi']);
});

test('fotoğraftan öğrenilen yemek sonra yazıyla ve barkodla tanınır', () => {
  const k = '2026-12-23';
  const it = parseOffProduct(OFF, '8690526063508').result!.items[0];
  const d = addScanItems(structuredClone(DEFAULT_DATA), k, [it], 'ara', true);
  assert.equal(d.days[k].food[0].cal, 557);
  assert.equal(d.days[k].food[0].name, '114 g Eti Burçak Milk Chocolate Biscuits');
  const own = ownByBarcode(d, '8690526063508')!;
  assert.deepEqual([own.source, own.items[0].kcal, own.items[0].grams], ['own', 557, 114]);
  assert.equal(ownByBarcode(d, '96385074'), null);
  const r = parseMealText('50 g eti burçak milk chocolate biscuits', d.customFoods).items[0];
  assert.deepEqual([r.kcal, r.food!.id.startsWith('custom:')], [244, true]);
  assert.ok(r.p > 3);
  // İçecek su hedefine de sayılır, öğrenme kapalıysa listeye girmez
  const e = addScanItems(structuredClone(DEFAULT_DATA), k, [{ ...it, name: 'Limonata', unit: 'ml', grams: 200 }], 'ara', false);
  assert.equal(e.days[k].water[0].ml, 180);
  assert.deepEqual(e.customFoods, {});
  // Eski, yalnızca kalorili kayıtlar bozulmaz
  assert.equal(parseMealText('2 porsiyon zart zurt', { 'zart zurt': 150 }).items[0].kcal, 300);
});

test('hızlı bağlantı ve widget aktarımı', () => {
  assert.deepEqual(parseQuickLink('#foto'), { action: { type: 'photo' } });
  assert.deepEqual(parseQuickLink('#su-250'), { action: { type: 'water', ml: 250 } });
  assert.deepEqual(parseQuickLink('#yaz&w=abc.def-200'), { action: { type: 'text' }, log: 'abc.def-200' });
  assert.deepEqual(parseQuickLink('#<script>'), {});
  const now = new Date(2026, 11, 23, 13, 0).getTime();
  const b = (n: number) => (now - n * 60000).toString(36);
  const since = b(600);
  const egg = `${b(30)}~yumurta~100`, wat = `${b(20)}-250`, tea = `${b(10)}~cay~100`;
  const one = applyWidgetLog(structuredClone(DEFAULT_DATA), [since, egg, wat, tea].join('.'), now);
  const k = '2026-12-23';
  assert.equal(one.added, 3);
  assert.equal(one.data.days[k].food[0].name, '2 adet Haşlanmış yumurta');
  assert.equal(one.data.days[k].food[0].meal, 'ogle');
  assert.equal(one.data.days[k].water[0].ml, 250);
  assert.equal(one.data.days[k].water[1].drink, 'cay');
  // Widget'ta seçilen öğün saatten önce gelir
  assert.equal(applyWidgetLog(structuredClone(DEFAULT_DATA), `${since}.${egg}~2`, now).data.days[k].food[0].meal, 'aksam');
  // Aynı bağlantı tekrar açılınca çift yazılmaz
  assert.equal(applyWidgetLog(one.data, [since, egg, wat, tea].join('.'), now).added, 0);
  // Widget'ta geri alınan silinir
  const undo = applyWidgetLog(one.data, [since, wat].join('.'), now).data;
  assert.deepEqual([undo.days[k].food.length, undo.days[k].water.length], [0, 1]);
  // Uygulamada silinen geri gelmez
  const del = { ...one.data, days: { [k]: { food: [], water: [] } } };
  assert.equal(applyWidgetLog(del, [since, egg].join('.'), now).data.days[k].food.length, 0);
  // Bozuk ya da gelecekteki kayıtlar yok sayılır
  assert.equal(applyWidgetLog(structuredClone(DEFAULT_DATA), `${since}.${(now + 9e8).toString(36)}-250.${b(5)}~olmayan~50.x`, now).added, 0);
});

const one = (t: string) => { const [i] = parseMealText(t).items; return [i?.food?.name, i?.grams]; };

test('haşlanmış tavuk ve temel besinler kendi adıyla bulunur', () => {
  for (const t of ['haşlanmış tavuk', 'tavuk haşlama', 'suda haşlanmış tavuk', 'haşlanmıs tavuk']) assert.equal(one(t)[0], 'Haşlanmış tavuk', t);
  assert.deepEqual(one('200 gr haşlanmış tavuk göğsü'), ['Haşlanmış tavuk göğsü', 200]);
  assert.deepEqual(one('2 tane haşlanmış tavuk but'), ['Haşlanmış tavuk but', 220]);
  for (const [t, name] of [['viski', 'Viski'], ['puding', 'Puding'], ['yulaf ekmeği', 'Yulaf ekmeği'], ['haşlanmış brokoli', 'Haşlanmış brokoli'],
    ['izmir köfte', 'İzmir köfte'], ['tavuklu salata', 'Tavuklu salata'], ['çiğ pirinç', 'Çiğ pirinç']]) assert.equal(one(t)[0], name, t);
});

test('tane ve adet parça ağırlığıyla hesaplanır', () => {
  assert.deepEqual(one('5 tane kanat'), ['Izgara tavuk kanat', 175]);
  assert.deepEqual(one('10 adet zeytin'), ['Siyah zeytin', 40]);
  assert.deepEqual(one('haşlanmış yumurta 3 tane'), ['Haşlanmış yumurta', 150]);
  assert.deepEqual(one('iki tane yumurta'), ['Haşlanmış yumurta', 100]);
  assert.deepEqual(one('5 tane çiğ köfte'), ['Çiğ köfte (sade)', 100]);
  assert.deepEqual(one('3 yaprak marul'), ['Marul', 30]);
  assert.deepEqual(one('yaprak sarma 6 tane'), ['Yaprak sarma', 90]);
  assert.deepEqual(one('2 tane kuru incir'), ['Kuru incir', 40]);
});

test('sayı yanındaki yemeğe aittir', () => {
  const g = (t: string) => Object.fromEntries(parseMealText(t).items.map((i) => [i.food!.name, i.grams]));
  assert.deepEqual(g('5 zeytin domates salatalık'), { 'Siyah zeytin': 20, Domates: 120, 'Salatalık': 150 });
  assert.deepEqual(g('yulaf 40 gr süt 200 ml'), { 'Yulaf ezmesi': 40, 'Süt': 200 });
  assert.deepEqual(g('yumurta 2 peynir 50 gr zeytin 5'), { 'Haşlanmış yumurta': 100, 'Beyaz peynir': 50, 'Siyah zeytin': 20 });
  assert.deepEqual(g('kahve 2 dilim ekmek'), { 'Filtre kahve / americano': 250, 'Beyaz ekmek': 60 });
  assert.deepEqual(g('un 1 su bardağı'), { 'Buğday unu': 120 });
  assert.deepEqual(g('ızgara köfte 5 adet pilav cacık'), { 'Izgara köfte': 125, 'Pirinç pilavı': 180, 'Cacık': 200 });
});

test('yarım yağlı süt yarım bardak değildir', () => {
  assert.deepEqual(one('1 bardak yarım yağlı süt'), ['Süt', 200]);
  assert.deepEqual(one('yarım bardak süt'), ['Süt', 100]);
});

test('besin tablosu tutarlı: kimlikler tek, değerler akla yatkın', () => {
  const ids = new Set<string>();
  for (const f of FOODS) {
    assert.ok(!ids.has(f.id), 'yinelenen ' + f.id);
    ids.add(f.id);
    assert.ok(f.kcal >= 0 && f.kcal <= 902 && f.p + f.c + f.f <= 101 && f.grams > 0, f.id);
  }
});

/* ---------- tarihli hedef planı ---------- */
import { addWalks, endPlan, planDayTotal, planStatus, planTdee, plannedWeight, previewPlan, startPlan, updatePlanGoals, PlanPreview, prepSummary as prepS, estimateTdee as estT, planWeekSummary as pws, goalsOn as gOn } from './index';

const heavy = () => { const d = structuredClone(DEFAULT_DATA); d.profile = { sex: 'm', age: 35, height: 180, weight: 100, activity: 1.5, goal: 0 }; return d; };

test('hedef planı: rahat, hızlı ve sınırlanan tempo', () => {
  const d = heavy();
  const ok = previewPlan(d, 5, 91) as PlanPreview;
  assert.equal(ok.level, 'ok');
  assert.equal(ok.deficit, Math.round(5 * 7700 / 91));
  const fast = previewPlan(d, 7, 61) as PlanPreview;
  assert.equal(fast.level, 'fast');
  assert.equal(fast.expected, 7);
  const cap = previewPlan(d, 15, 61) as PlanPreview;
  assert.equal(cap.level, 'capped');
  assert.equal(cap.deficit, 1000);
  assert.ok(cap.expected < 8 && cap.fullDate > cap.end);
  assert.ok(cap.goals.cal >= 1500);
  assert.match(previewPlan(d, 45, 366) as string, /sağlıklı aralığın altında/);
  d.profile.age = 16;
  assert.match(previewPlan(d, 3, 61) as string, /18 yaş/);
  // Küçük yapılı biri: dinlenme günü bazalın %90'ının altına inmez
  const s = structuredClone(DEFAULT_DATA);
  const v = previewPlan(s, 6, 61) as PlanPreview;
  assert.ok(v.goals.cal >= 1200 && v.level === 'capped', JSON.stringify(v));
});

test('hedef planı: haftalık ortalama açık tutar, diyet planı hedefe uyar', () => {
  const d = startPlan(heavy(), 7, 61);
  const mon = adk(wst(tdk()), 7);
  const week = Array.from({ length: 7 }, (_, i) => adk(mon, i));
  const avg = week.reduce((s, k) => s + gOn(d, k).cal, 0) / 7;
  const v = planStatus(d)!;
  assert.ok(Math.abs(planTdee(d).tdee - avg - v.deficit) < 20, `ort ${avg}`);
  for (const k of week) assert.ok(Math.abs(planDayTotal(d, k).k - gOn(d, k).cal) < 60, `${k} ${planDayTotal(d, k).k} / ${gOn(d, k).cal}`);
  assert.ok(Math.abs(pws(d, mon).weeklyLoss - 7 * 7 / 61) < 0.08);
  assert.equal(prepS(d).boxes.length, 14);
  // Plan yokken porsiyonlar değişmez
  assert.equal(planDayTotal(heavy(), mon).k, planDayTotal({ ...heavy(), goals: d.goals }, mon).k);
});

test('hedef planı: ilerleme, güncelleme önerisi ve bitiş', () => {
  const start = '2026-03-02';
  let d = startPlan(heavy(), 7, 61, start);
  assert.equal(d.profile.targetWeight, 93);
  assert.equal(planStatus(d, start)!.state, 'noweigh');
  // Yavaş gidiyor: 30 günde plan ~3,4 kg, gerçek 1,5 kg
  for (let i = 0; i <= 30; i++) d = setWeight(d, adk(start, i), 100 - i * 0.05);
  const s = planStatus(d, adk(start, 30))!;
  assert.equal(s.state, 'behind');
  assert.ok(s.diff! > 1.5 && s.diff! < 2.3, String(s.diff));
  assert.ok(s.suggest && s.suggest.cal < d.goals.cal);
  const u = updatePlanGoals(d, adk(start, 30));
  assert.equal(u.goals.cal, s.suggest!.cal);
  assert.ok(u.goals.cal >= 1500);
  assert.equal(planStatus(u, adk(start, 30))!.suggest, null);
  // İlk iki haftanın hızlı düşüşü (su) öneri doğurmaz
  let e = startPlan(heavy(), 7, 61, start);
  for (let i = 0; i <= 8; i++) e = setWeight(e, adk(start, i), 100 - Math.min(2.5, i * 0.5));
  assert.equal(planStatus(e, adk(start, 8))!.state, 'settling');
  assert.equal(planStatus(e, adk(start, 8))!.suggest, null);
  assert.equal(planStatus(d, adk(start, 61))!.state, 'finished');
  assert.equal(plannedWeight(d.target!, adk(start, 61)), 93);
  const k = endPlan(d, true, adk(start, 61));
  assert.equal(k.target, undefined);
  assert.equal(k.profile.goal, 0);
  assert.ok(k.goals.cal > d.goals.cal + 500);
});

test('hızlı kilo verirken harcama düşük tahmin edilmez', () => {
  let d = heavy();
  const today = '2026-02-01';
  for (let i = 1; i <= 24; i++) {
    const k = adk(today, -i);
    d = setWeight(d, k, 90 + (i * 0.9) / 7);
    d.days[k] = { food: [{ id: 'x' + i, name: 'gün', cal: 1900, meal: 'ogle', t: 0 }], water: [] };
  }
  const t = estT(d, today)!.tdee;
  assert.ok(Math.abs(t - 2890) < 60, String(t));
});

test('yürüyüş: bacağı yoran güne konmaz, hedefi artırmaz, programı değiştirmez', () => {
  const d = heavy();
  const w = addWalks(d);
  const days = w.activities!.filter((a) => a.type === 'walking').map((a) => a.day);
  assert.equal(days.length, 4);
  assert.ok(!days.includes(1));
  const mon = adk(wst(tdk()), 7);
  for (let i = 0; i < 7; i++) {
    assert.equal(gOn(w, adk(mon, i)).cal, gOn(d, adk(mon, i)).cal);
    assert.equal(pdk(w, adk(mon, i)), pdk(d, adk(mon, i)));
  }
  assert.equal(addWalks(w), w);
});

/* ---------- FatSecret eşitleme ---------- */
import { applyFsDays, fsDayInt, fsDueDays, fsFetch, fsFinish, fsKeyOf, fsNewCode, fsStale, fsStart, fsUrl, keepSecrets, withoutSecrets, removeEntry as rmE, scaleEntry as scE, moveEntry as mvE, totals as totE } from './index';

test('FatSecret: ekle, güncelle, sil, yerel değişikliği koru', () => {
  const k = '2026-12-20';
  let d: any = { ...structuredClone(DEFAULT_DATA), fs: { url: 'https://a.workers.dev', code: 'x', token: 't', skip: [] } };
  d = rmE(d, k, 'food', 'yok');
  const A = { id: '1', name: 'Mantı', desc: '200 g Mantı', meal: 'Lunch', kcal: 358, p: 16.14, c: 51.9, f: 9.5 };
  const B = { id: '2', name: 'Mercimek Çorbası', desc: '1 kase', meal: 'Other', kcal: 140 };
  let r = applyFsDays(d, { [k]: [A, B] }, 1000);
  assert.equal(r.added, 2);
  assert.deepEqual(r.data.days[k].food.map((e) => [e.name, e.cal, e.meal, e.grams]), [['200 g Mantı', 358, 'ogle', 200], ['Mercimek Çorbası (1 kase)', 140, 'ara', undefined]]);
  r = applyFsDays(r.data, { [k]: [{ ...A, kcal: 300 }, B] }, 2000);
  assert.equal(r.added, 0);
  assert.equal(totE(r.data, k).cal, 440);
  let e = mvE(scE(r.data, k, 'fs-1', 0.5), k, 'fs-2', 'aksam');
  e = applyFsDays(e, { [k]: [A, B] }).data;
  assert.equal(e.days[k].food[0].cal, 150, 'burada değiştirilen porsiyon korunur');
  assert.equal(e.days[k].food[1].meal, 'aksam');
  e = rmE(e, k, 'food', 'fs-2');
  assert.equal(applyFsDays(e, { [k]: [A, B] }).data.days[k].food.length, 1, 'burada silinen geri gelmez');
  assert.equal(applyFsDays(e, { [k]: [] }).data.days[k].food.length, 0, 'FatSecret\'te silinen çıkar');
  // Bozuk değerler
  const bad = applyFsDays(d, { [k]: [{ id: '9', kcal: NaN, p: -4 } as any], hatali: [A] }).data;
  assert.equal(bad.days[k].food[0].cal, 0);
  assert.equal(bad.days.hatali, undefined);
});

test('FatSecret: adres, gün, yenilenecek günler ve gizli alanlar', () => {
  assert.equal(fsUrl(' kal-fatsecret.ali.workers.dev/ '), 'https://kal-fatsecret.ali.workers.dev');
  assert.equal(fsUrl('http://kotu.com'), '');
  assert.equal(fsKeyOf(fsDayInt('2027-03-28')), '2027-03-28');
  assert.match(fsNewCode(), /^[a-z2-9]{20}$/);
  const now = Date.now();
  let d: any = { ...structuredClone(DEFAULT_DATA), aiKey: 'gizli', fs: { url: 'u', code: 'c', token: 't', synced: {} } };
  assert.equal(fsDueDays(d, now).length, 14);
  const old = adk(tdk(), -40);
  d = applyFsDays(d, Object.fromEntries([...fsDueDays(d, now), old].map((k) => [k, [{ id: k, kcal: 5 }]])), now).data;
  assert.equal(fsDueDays(d, now + 3600000).length, 2);
  assert.ok(fsDueDays(d, now + 21 * 3600000).includes(old), '24 saat dolmadan yenilenir');
  const s = withoutSecrets(d) as any;
  assert.ok(!('fs' in s) && !('aiKey' in s));
  const kept = keepSecrets({ ...s, aiKey: 'baska' }, d);
  assert.equal(kept.aiKey, 'gizli');
  assert.equal(kept.fs!.token, 't');
});

test('FatSecret: bağlanma akışı ve hata metinleri', async () => {
  const reply = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
  const link = { url: 'https://a.workers.dev', code: 'kod' };
  const w = await fsStart(link, reply(200, { url: 'https://authentication.fatsecret.com/oauth/authorize?oauth_token=a', state: 's' }));
  assert.equal(w.state, 's');
  await assert.rejects(fsStart(link, reply(200, { url: 'https://kotu.com', state: 's' })));
  const f = await fsFinish(w, '123', reply(200, { token: 'T' }));
  assert.deepEqual([f.token, f.state, f.authUrl], ['T', undefined, undefined]);
  await assert.rejects(fsStart(link, reply(403, { error: 'code' })), /APP_CODE/);
  const d: any = { ...structuredClone(DEFAULT_DATA), fs: f };
  const days = await fsFetch(d, reply(200, { days: { [fsDayInt(tdk())]: [{ id: '1', kcal: 10 }] } }));
  assert.deepEqual(Object.keys(days), [tdk()]);
});

import { fsDay, fsEmpty, fsNote, fsSyncer } from './index';

/** Sahte aracı: günlük değiştirilebilir, saat elle ilerler */
function fsBench(extra: Record<string, unknown> = {}) {
  const b = {
    data: { ...structuredClone(DEFAULT_DATA), fs: { url: 'https://a.workers.dev', code: 'kod', token: 't', synced: {}, ...extra } } as any,
    diary: {} as Record<string, { id: string; kcal: number }[]>, asked: [] as number[][], clock: Date.now(), reply: null as null | (() => Promise<Response>),
    renders: 0, added: [] as number[], up: true,
  };
  const s = fsSyncer({
    get: () => b.data, set: (d, changed) => { b.data = d; if (changed) b.renders++; }, state: () => {}, done: (n) => b.added.push(n), online: () => b.up, now: () => b.clock,
    fetch: (async (_u: string, init: any) => {
      if (init.method !== 'POST') return new Response('{"app":"kal-fatsecret","ready":true,"missing":[]}');
      if (b.reply) return b.reply();
      const { days } = JSON.parse(init.body);
      b.asked.push(days);
      return new Response(JSON.stringify({ days: Object.fromEntries(days.map((x: number) => [x, b.diary[fsKeyOf(x)] ?? []])) }));
    }) as unknown as typeof fetch,
  });
  return { b, s, kcal: () => totE(b.data, tdk()).cal };
}

test('FatSecret: yeni kayıt dönüşte ve açık kaldıkça kendiliğinden gelir', async () => {
  const { b, s, kcal } = fsBench();
  const t = tdk();
  b.diary[t] = [{ id: '1', kcal: 150 }];
  await s.sync('wake');
  assert.equal(kcal(), 150);
  assert.deepEqual(b.asked.map((x) => x.length), [1, 13], 'önce bugün, sonra eski günler');
  // İki dakika sonra dönünce: yalnızca bugün okunur, yeni kayıt gelir (eskiden 10 dakika bekliyordu)
  b.diary[t].push({ id: '2', kcal: 520 });
  b.clock += 120000;
  await s.sync('wake');
  assert.equal(kcal(), 670);
  assert.deepEqual(b.asked.slice(2).map((x) => x.length), [1]);
  // Değişiklik yoksa ekran yeniden çizilmez
  const r = b.renders;
  b.clock += 60000;
  await s.sync('tick');
  assert.equal(b.renders, r);
  assert.equal(b.data.fs.last, b.clock);
  // Art arda gelen olaylar tek bakışa iner, düğme beklemez
  const n = b.asked.length;
  await s.sync('wake'); await s.sync('tick');
  assert.equal(b.asked.length, n);
  await s.sync('hand');
  assert.ok(b.asked.length > n);
  // Dün on dakikada bir
  b.clock += 11 * 60000;
  const m = b.asked.length;
  await s.sync('tick');
  assert.deepEqual(b.asked.slice(m).flat(), [fsDayInt(t), fsDayInt(adk(t, -1))]);
  // Çevrimdışıyken istek atılmaz
  b.up = false; b.clock += 60000;
  await s.sync('wake');
  assert.equal(b.asked.length, m + 2);
});

test('FatSecret: yarım kalan istek dönüşteki bakışı engellemez, geç gelen eski yanıt yok sayılır', async () => {
  const { b, s, kcal } = fsBench();
  let release: (r: Response) => void = () => {};
  b.reply = () => new Promise<Response>((ok) => { release = ok; });
  const old = s.sync('wake');
  b.reply = null;
  b.diary[tdk()] = [{ id: '1', kcal: 300 }];
  b.clock += 60000;
  await s.sync('wake');
  assert.equal(kcal(), 300);
  release(new Response(JSON.stringify({ days: { [fsDayInt(tdk())]: [] } })));
  await old;
  assert.equal(kcal(), 300, 'eski boş yanıt yeni kaydı silmez');
  assert.equal(s.busy, false);
});

test('FatSecret: hatalarda ne olduğu söylenir ve kendiliğinden toparlanır', async () => {
  const { b, s, kcal } = fsBench();
  const bad = (code: string, status = 502) => async () => new Response(JSON.stringify({ error: code }), { status });
  b.diary[tdk()] = [{ id: '1', kcal: 300 }];
  b.reply = bad('fatsecret');
  await s.sync('wake');
  assert.match(fsNote(b.data, s.error)!.text, /kendiliğinden yeniden dener/);
  b.reply = null; b.clock += 60000;
  await s.sync('tick');
  assert.equal(kcal(), 300);
  assert.equal(s.error, null);
  assert.equal(fsNote(b.data, s.error)!.text, 'FatSecret: 1 kayıt, 300 kcal');
  assert.match(fsNote(b.data, s.error)!.at!, /^Son bakış \d\d:\d\d$/);
  assert.match(fsNote({ ...b.data, fs: { ...b.data.fs, last: b.clock - 3 * 86400000 } }, null)!.at!, /^Son bakış \d+ \S+ \d\d:\d\d$/);
  // Çok sık istek: ara verilir, düğme yine dener
  b.reply = bad('limit', 429); b.clock += 60000;
  await s.sync('tick');
  b.reply = null; b.clock += 60000;
  const n = b.asked.length;
  await s.sync('tick'); await s.sync('wake');
  assert.equal(b.asked.length, n);
  b.clock += 31 * 60000;
  await s.sync('tick');
  assert.ok(b.asked.length > n && s.error === null);
  // İzin geçersiz: kayıtlar kalır, bağlantının koptuğu söylenir; yeniden bağlanınca düzelir
  b.reply = bad('token', 401); b.clock += 60000;
  await s.sync('tick');
  assert.equal(kcal(), 300);
  assert.equal(b.data.fs.token, undefined);
  assert.deepEqual([fsNote(b.data, s.error)!.go, fsNote(b.data, s.error)!.warn], ['card', true]);
  const link = await fsFinish({ ...b.data.fs, state: 's' }, '1', (async () => new Response('{"token":"yeni"}')) as unknown as typeof fetch);
  assert.equal(link.lost, undefined);
});

test('FatSecret: hiç kayıt gelmiyorsa başka hesap olasılığı söylenir', async () => {
  const { b, s } = fsBench();
  assert.equal(fsNote(structuredClone(DEFAULT_DATA), null), null);
  assert.equal(fsEmpty(b.data), false, 'henüz bakılmadı');
  await s.sync('wake');
  assert.equal(fsEmpty(b.data), true);
  assert.match(fsNote(b.data, s.error)!.text, /başka bir hesap/);
  b.diary[adk(tdk(), -3)] = [{ id: '5', kcal: 90 }];
  await s.sync('hand');
  assert.equal(fsEmpty(b.data), false);
  assert.match(fsNote(b.data, null)!.text, /bugün kayıt yok/);
  assert.deepEqual(fsDay(b.data, adk(tdk(), -3)), { n: 1, kcal: 90 });
  s.wake(); s.stop(); // zamanlayıcı açık kalmaz
});

/* ---------- tek dokunuşla öğün ---------- */
import { applyQuickMeal, missingMeals, quickMeals, roughMeals, suggestMeal, undoQuickMeal, addFoodEntry as addFE, planEaten as plE, parseQuickLink as pql } from './index';

test('tek dokunuş: plan, dünkü, her zamanki, yaklaşık ve geri alma', () => {
  const k = tdk();
  let d = structuredClone(DEFAULT_DATA);
  const put = (off: number, name: string, cal: number) => { d = addFE(d, adk(k, off), { name, cal, meal: 'ogle' }); };
  put(-1, '1 porsiyon mantı', 400); put(-1, '1 bardak ayran', 70);
  put(-2, '1 kase çorba', 150); put(-4, '1 kase çorba', 150); put(-3, 'tek sefer', 999);
  d.days[adk(k, -1)].food.push({ id: 'fs-1', fs: 90, name: 'FatSecret kaydı', cal: 90, meal: 'ogle', t: 1 });
  const q = quickMeals(d, k, 'ogle');
  assert.deepEqual(q.map((x) => x.id), ['plan-' + q[0].id.slice(5), 'dun', 'sik-0']);
  assert.equal(q[1].cal, 470);
  assert.equal(q[2].cal, 150);
  const j = Number(q[0].id.slice(5));
  const a = applyQuickMeal(d, k, 'ogle', q[0].id, 0.7);
  assert.ok(plE(a.data, k, j) && Math.abs(a.cal - q[0].cal * 0.7) < 3);
  const back = undoQuickMeal(a.data, k, a.ids);
  assert.equal(back.days[k].food.length, 0);
  assert.ok(!plE(back, k, j) && quickMeals(back, k, 'ogle')[0].id === q[0].id);
  const b = applyQuickMeal(d, k, 'ogle', 'dun', 1);
  assert.equal(b.ids.length, 2);
  assert.ok(b.data.days[k].food.every((e) => e.fs == null));
  for (const o of roughMeals('aksam')) {
    const r = applyQuickMeal(d, k, 'aksam', o.id, 1.35), e = r.data.days[k].food[0];
    assert.equal(r.cal, o.cal);
    assert.ok(Math.abs(e.p! * 4 + e.c! * 4 + e.f! * 9 - e.cal) < 5);
  }
  assert.equal(applyQuickMeal(d, k, 'ogle', 'sik-9').ids.length, 0);
});

test('tek dokunuş: atlanan öğünler ve bağlantılar', () => {
  const at = (h: number) => new Date(2027, 0, 5, h);
  let d = structuredClone(DEFAULT_DATA);
  const k = '2027-01-05';
  assert.deepEqual(missingMeals(d, k, at(8)), []);
  assert.deepEqual(missingMeals(d, k, at(14)), ['kahvalti', 'ogle']);
  assert.equal(suggestMeal(d, k, at(14)), 'ogle');
  d = addFE(d, k, { name: 'x', cal: 1, meal: 'ogle' });
  assert.equal(suggestMeal(d, k, at(14)), 'kahvalti');
  assert.equal(suggestMeal(d, k, at(20)), 'aksam');
  assert.deepEqual(pql('#ogle').action, { type: 'meal', meal: 'ogle' });
  assert.deepEqual(pql('#yaz=2%20yumurta%2C+1%20%C3%A7ay').action, { type: 'text', text: '2 yumurta, 1 çay' });
  assert.deepEqual(pql('#yaz=%E0%A4%A').action, { type: 'text' });
  assert.deepEqual(pql('#yaz').action, { type: 'text' });
});

test('eksiz yazılan tamlamalar tek yemektir', () => {
  const one = (t: string) => { const r = parseMealText(t).items; return r.map((x) => x.food!.name).join(' | '); };
  for (const [t, want] of [
    ['2 dilim tam buğday ekmek', 'Tam buğday ekmeği'], ['1 kase mercimek çorba', 'Mercimek çorbası'], ['1 dilim kaşar peynir', 'Kaşar peyniri'],
    ['1 porsiyon bulgur pilav', 'Bulgur pilavı'], ['1 porsiyon patates kızartma', 'Patates kızartması'], ['1 bardak portakal su', 'Portakal suyu'],
  ]) assert.ok(one(t).startsWith(want) && !one(t).includes('|'), `${t} -> ${one(t)}`);
  assert.equal(parseMealText('1 elma 1 bardak su').items.length, 2);
  assert.equal(parseMealText('zeytin peynir domates salatalık ekmek').items.length, 5);
  assert.equal(parseMealText('kahve süt').items.length, 2);
  assert.match(one('ton balık salata'), /^Ton balıklı salata$/);
});

test('FatSecret aracısı: bağlantı hatasının nedeni söylenir', async () => {
  const link = { url: 'https://kal-fatsecret.ornek.workers.dev', code: 'abcdefghijklmnop' };
  const fake = (get: () => Response) => (async (_u: string, i?: { method?: string }) => { if (i?.method === 'POST') throw new TypeError('Load failed'); return get(); }) as unknown as typeof fetch;
  const js = (o: unknown) => () => new Response(JSON.stringify(o));
  await assert.rejects(fsStart(link, fake(() => { throw new TypeError('x'); })), /kal-fatsecret\.ornek\.workers\.dev adresine ulaşılamadı/);
  await assert.rejects(fsStart(link, fake(() => new Response('<h1>', { status: 404 }))), /aracı yok \(yanıt: 404\)/);
  await assert.rejects(fsStart(link, fake(js({ app: 'kal-fatsecret', ready: false, missing: ['FS_KEY', 'APP_CODE'] }))), /eksik ayar var: FS_KEY, APP_CODE/);
  await assert.rejects(fsStart(link, fake(js({ app: 'kal-fatsecret', ready: true, missing: [] }))), /Aracı çalışıyor ama istek/);
  await assert.rejects(fsStart({ ...link, code: 'abcşdefghijkl' }, fake(js({}))), /Türkçe harf/);
});

test('FatSecret aracısı: adres nasıl yazılırsa yazılsın düzeltilir', () => {
  const want = 'https://kal-fatsecret.ornek.workers.dev';
  for (const t of ['kal-fatsecret.ornek.workers.dev', want + '/', ' HTTPS://Kal-Fatsecret.ornek.workers.dev/?x=1 ', want + '/start']) assert.equal(fsUrl(t), want, t);
  for (const t of ['', 'merhaba', 'https://dash.cloudflare.com/abc/workers']) assert.equal(fsUrl(t), '', t);
});

test('FatSecret: izin bağlantısı 10 dakika sonra eskir', () => {
  const l = { url: 'https://a.workers.dev', code: 'abcdefghijklmnop' }, now = 1e12;
  assert.equal(fsStale(l, now), false);
  assert.equal(fsStale({ ...l, state: 's', askedAt: now - 5 * 60000 }, now), false);
  assert.equal(fsStale({ ...l, state: 's', askedAt: now - 11 * 60000 }, now), true);
  assert.equal(fsStale({ ...l, state: 's' }, now), true); // eski sürümden kalan
});

/* ---------- salon programı ve kolay menü ---------- */
import { GYM_SESSIONS, GYM_MUSCLES, EASY_DISHES, EASY_FIXED, PLAN_FOODS as PF2, PROGRAM_GYM, completeDay, dayBrief, dayMinutes, easyPrep, focusOn, gymDaysOf, gymPhase, gymSlotOf, gymWeekSlots, isGymShort, liftProgress, logLift, missedGym, moveGym, programWeek, setGymShort, setGymSlot, setMenu, shoppingText, startGym, suggestLift, swapExercise, toggleGymDay, toggleLiftSet, tonightTodo, trainingBoost, videoUrl as vurl, planDayTotal as pdt, goalsOn as gOn, setLunchMode as slm, activitiesOn as aOn2, addDayActivity as add2, type Data as GData } from './index';
{
  const mon = '2027-01-04', day = (i: number) => addDays(mon, i);
  const base = (): GData => ({ ...structuredClone(DEFAULT_DATA), profile: { ...DEFAULT_DATA.profile, sex: 'm', age: 30, height: 180, weight: 90 } });
  const gym = (): GData => startGym(base(), mon);

  test('salon: her hareketin kas eşlemesi, ipucu ve videosu var; adlar günler arasında tek', () => {
    const names = Object.values(GYM_SESSIONS).flatMap((d) => d.blocks!.flatMap((b) => b.ex)).filter((x) => x.lift);
    assert.equal(new Set(names.map((x) => x.n)).size, names.length);
    for (const x of names) {
      assert.ok(GYM_MUSCLES[x.n], x.n);
      assert.ok(x.tip.length > 20 && vurl(x.n), x.n);
      for (const a of x.alt ?? []) assert.ok(vurl(a.n), a.n);
    }
  });
  test('salon: hacim üst vücutta 10–20 set, bacak koruma düzeyinde', () => {
    const v = plannedVolume('gym');
    for (const m of ['chest', 'upperback', 'shoulders', 'biceps', 'triceps'] as const) assert.ok(v[m] >= 10 && v[m] <= 20, `${m} ${v[m]}`);
    assert.ok(v.quads <= 4 && v.hamstrings <= 4);
    assert.equal(PROGRAM_GYM.length, 7);
  });
  test('salon: hafta düzeni, basketbol öncesi bacaksız, geçmiş günler eski programda', () => {
    const d = gym();
    assert.deepEqual(gymWeekSlots(d, mon), ['A', 'off', 'off', 'B', 'off', 'C', 'off']);
    assert.equal(d.gymStart, mon);
    assert.equal(focusOn(d, addDays(mon, -1)), 'balanced');
    assert.ok(!programFor(mon, d).blocks!.some((b) => b.ex.some((x) => ['Leg Press', 'Romanian Deadlift'].includes(x.n))));
    assert.equal(weekProgress(d, mon).planned, 3);
    assert.equal(programFor(day(1), d).name, 'Basketbol antrenmanı');
    assert.equal(startGym(base(), '2027-01-07').gymStart, '2027-01-11'); // Perşembe başlayan gelecek Pazartesiden sayar
  });
  test('salon: seans kayınca kalan günler yeniden dağılır', () => {
    let d = setGymSlot(gym(), day(2), 'A');
    const s = gymWeekSlots(d, mon);
    assert.equal(s.filter((x) => x !== 'off').length, 3);
    assert.equal(s[2], 'A');
    assert.equal(s[0], 'off');
    d = moveGym(gym(), mon)!.data;
    assert.deepEqual(gymWeekSlots(d, mon).filter((x) => x !== 'off').sort(), ['A', 'B', 'C']);
    assert.equal(gymSlotOf(d, mon), 'off');
    assert.notEqual(gymSlotOf(d, day(1)), 'A'); // basketbol gününe taşınmaz
    assert.equal(moveGym(gym(), day(1)), null);
  });
  test('salon: kaçan gün bulunur, işaretlenince kaybolur', () => {
    const m = missedGym(gym(), day(2));
    assert.deepEqual([m?.key, m?.session, m?.canToday], [mon, 'A', true]);
    assert.equal(missedGym(completeDay(gym(), mon), day(2)), null);
    assert.equal(missedGym(gym(), mon), null);
  });
  test('salon: gün sayısı 2–4 arasında kalır, 4 günde seanslar döner', () => {
    let d = toggleGymDay(gym(), 2);
    assert.deepEqual(gymDaysOf(d), [0, 2, 3, 5]);
    assert.equal(toggleGymDay(d, 6), d);
    assert.notDeepEqual(gymWeekSlots(d, mon), gymWeekSlots(d, day(7)));
    d = toggleGymDay(toggleGymDay(gym(), 0), 3);
    assert.equal(gymDaysOf(d).length, 2);
  });
  test('salon: dönemler ve hafif hafta', () => {
    const d = gym();
    assert.deepEqual([1, 2, 5, 6, 9, 13].map((w) => gymPhase(d, addDays(mon, (w - 1) * 7)).light), [false, false, true, false, true, true]);
    const sets = (k: string) => dayProgress(d, k).total;
    assert.ok(sets(mon) < sets(day(7)) && sets(day(28)) < sets(day(7)));
  });
  test('salon: ağırlık önerisi önce tekrar, sonra kilo, takılınca azalt', () => {
    let d = gym();
    const x = programFor(mon, d).blocks![1].ex[0];
    const log = (i: number, kg: number, r: number) => { d = logLift(d, day(i), 'gA1-0', { n: x.n, kg, r }); };
    assert.equal(suggestLift(d, x.n, x.lift!, mon).kind, 'first');
    d = toggleLiftSet(d, mon, 'gA1-0', 0, x);
    assert.equal(d.lifts, undefined); // ilk seferde kilo bilinmeden kayıt açılmaz
    log(0, 60, 7);
    assert.deepEqual([suggestLift(d, x.n, x.lift!, day(7)).kg, suggestLift(d, x.n, x.lift!, day(7)).r], [60, 8]);
    log(7, 60, 8);
    assert.deepEqual([suggestLift(d, x.n, x.lift!, day(14)).kg, suggestLift(d, x.n, x.lift!, day(14)).r], [62.5, 6]);
    log(8, 62.5, 6); log(14, 62.5, 6); log(21, 62.5, 6);
    assert.equal(suggestLift(d, x.n, x.lift!, day(35)).kind, 'stall');
    assert.ok(suggestLift(d, x.n, x.lift!, day(35)).kg! < 62.5);
    assert.equal(suggestLift(d, x.n, x.lift!, day(28)).kind, 'light');
    assert.equal(liftProgress(d)[0].count, 5);
  });
  test('salon: alternatif, set kaydı ve kas haritası asıl harekete bağlı', () => {
    let d = swapExercise(gym(), 'Bench Press', 'Makine Göğüs Press');
    const x = programFor(mon, d).blocks![1].ex[0];
    assert.equal(x.n, 'Makine Göğüs Press');
    assert.equal(x.base, 'Bench Press');
    d = completeDay(d, mon);
    assert.equal(dayProgress(d, mon).ratio, 1);
    assert.ok(dayVolume(d, mon).chest >= 4);
    assert.ok(burnedKcal(d, mon) > 150 && burnedKcal(d, mon) < 500);
  });
  test('salon: ofis günü kısa sürüm, elle tam yapılabilir; salon aktivitesi iki kez sayılmaz', () => {
    let d = gym();
    const full = dayMinutes(programFor(day(7), d));
    d = slm(d, day(7), 'office');
    assert.ok(isGymShort(d, day(7)) && dayMinutes(programFor(day(7), d)) <= full - 10);
    assert.equal(dayMinutes(programFor(day(7), setGymShort(d, day(7), false))), full);
    const e = add2(d, day(9), 'gym', 75);
    assert.equal(aOn2(e, day(9)).length, 0);
    assert.equal(gymSlotOf(e, day(9)), 'B');
    assert.ok(trainingBoost(d, day(7)).kcal >= 150);
  });
  test('kolay menü: besinler tanımlı, öğün sayısı ve kalori hedefe yakın, balık en az 2', () => {
    for (const x of [...Object.values(EASY_DISHES), ...EASY_FIXED.flat()]) for (const [id] of x.items) assert.ok(PF2[id], id);
    let d = setMenu(gym(), 'easy', mon);
    d = { ...d, goals: { ...d.goals, cal: 1950, p: 180 }, target: { start: mon, end: day(60), from: 90, to: 84, wish: 84 } };
    for (let i = 0; i < 7; i++) {
      const t = pdt(d, day(i)), g = gOn(d, day(i));
      assert.ok(Math.abs(t.k - g.cal) < g.cal * 0.05, `${i}: ${t.k} / ${g.cal}`);
      assert.ok(t.p > g.p * 0.88, `${i}: P ${t.p} / ${g.p}`);
    }
    assert.ok(planWeekSummary(d, mon).fish >= 2);
    const prep = easyPrep(d, mon);
    assert.equal(prep.sessions.length, 2);
    assert.ok(prep.sessions[0].dishes.every((x) => x.portions >= 2));
    assert.ok(shoppingText(d, mon).includes('Tavuk göğsü'));
    assert.ok(tonightTodo(d, day(4)).some((x) => x.includes('dondurucudan')));
    const b = dayBrief(d, mon);
    assert.ok(b.title.includes('Salon A') && b.body.includes('Öğle'));
    assert.ok(dayBrief(slm(d, mon, 'office'), mon).body.includes('yemekhane'));
  });
  test('kolay menü ile eski menü arasında geçiş: geçmiş işaretler korunur', () => {
    let d = base();
    d = { ...d, plan: { ...d.plan!, eaten: { [addDays(mon, -1)]: { 0: ['x'] }, [mon]: { 0: ['y'] } } } as GData['plan'] };
    d = setMenu(d, 'easy', mon);
    assert.ok(d.plan!.eaten[addDays(mon, -1)] && !d.plan!.eaten[mon]);
    assert.equal(programWeek(d, mon).length, 7);
  });
}


/* ---------- tendon çalışması ---------- */
import { CLIPS, HOLD_WORD, TENDON_LEGS, TX, blockOrder, exMeta, holdAt, holdCount, holdPlan, holdSeconds, holdSide, nextHold, holdSteps, holdText, tendonDose, tendonWeek, workMinutes, programFor as tpf, toggleActivity as tAct, toggleSet as tSet, type Data as TData } from './index';
{
  // Bugünden bağımsız olsun diye uzak bir Pazartesi
  const mon = '2031-01-06', day = (i: number) => addDays(mon, i);
  const gym = (): TData => startGym({ ...structuredClone(DEFAULT_DATA), profile: { ...DEFAULT_DATA.profile, sex: 'm', age: 30, height: 180, weight: 90 } } as TData, mon);
  const on = (d: TData, k: string) => tpf(k, d).blocks!.flatMap((b) => b.ex.filter((x) => !x.skip));
  const legs = (d: TData, k: string) => on(d, k).filter((x) => TENDON_LEGS.has(x.n)).map((x) => x.n);
  const sets = (d: TData, k: string, n: string) => on(d, k).find((x) => x.n === n)?.s;

  test('tendon: itişte bacak her seferinde değişir, beklemede bir taraf bitince öbürüne geçer', () => {
    const push = holdSteps(TX.asil.hold!);
    assert.deepEqual(push.filter((x) => x.kind === 'on').map((x) => x.side).slice(0, 4), ['sol', 'sağ', 'sol', 'sağ']);
    assert.equal(push.filter((x) => x.kind === 'on').length, 12);
    assert.deepEqual(push.slice(0, 2).map((x) => [x.kind, x.side]), [['on', 'sol'], ['off', 'sağ']]); // ara, sıradaki tarafı söyler
    assert.equal(holdSeconds(TX.asil.hold!), 12 * 3 + 11 * 3);
    assert.equal(holdText(TX.asil.hold!), 'bacak başına 6 × 3 sn');
    assert.equal(holdText(TX.dirsek.hold!), 'pazı 30 sn + triseps 30 sn');
    assert.equal(holdText(TX.yana.hold!), '30 sn');
    assert.equal(holdSeconds(TX.havlu.hold!), 65);
  });
  test('tendon: zamanlayıcı yalnızca kalan setleri yürütür ve biten seti bildirir', () => {
    const x = { ...TX.yana, s: 3, rest: 45 };
    const plan = holdPlan(x, [true], 10);
    assert.deepEqual(plan.map((p) => [p.kind, p.sec, p.set, p.at]), [['prep', 10, 1, 0], ['on', 30, 1, 10], ['rest', 45, 2, 40], ['on', 30, 2, 85]]);
    assert.deepEqual([holdAt(plan, 0).left, holdAt(plan, 9.5).left, holdAt(plan, 10).phase.kind], [10, 1, 'on']);
    assert.deepEqual([holdAt(plan, 39.9).finished, holdAt(plan, 40).finished], [[], [1]]);
    const end = holdAt(plan, 115);
    assert.deepEqual([end.over, end.left, end.finished], [true, 0, [1, 2]]);
    assert.equal(holdPlan(x, [true, true, true]).filter((p) => p.kind === 'on').length, 3); // hepsi bittiyse baştan
    assert.deepEqual(holdPlan({ s: 2, rest: 30 }), []);
  });
  test('tendon: doz haftaya göre artar; tam dozda Aşil için bacak başına haftada 180 sn', () => {
    const d = gym(), B = (w: number) => day((w - 1) * 7 + 3), C = (w: number) => day((w - 1) * 7 + 5);
    assert.deepEqual([1, 2, 3, 5, 6, 12, 13].map((w) => sets(d, B(w), 'Aşil İtişi')), [3, 4, 5, 3, 5, 5, 3]);
    assert.deepEqual([1, 2, 3, 5].map((w) => sets(d, C(w), 'Diz Tendonu İtişi')), [3, 3, 3, 3]);
    const per = TX.asil.hold!.on * TX.asil.hold!.reps!;
    assert.equal(per * (sets(d, B(3), 'Aşil İtişi')! + sets(d, C(3), 'Aşil İtişi')!), 180);
    assert.ok(tpf(B(1), d).blocks!.find((b) => b.dose)!.note!.includes('7 güçle'));
    assert.ok(tendonDose(3, false).text.includes('9 güçle'));
    assert.deepEqual(tendonWeek(d, B(3)).map((t) => [t.id, t.done, t.total]), [['asil', 0, 10], ['diz', 0, 8], ['dirsek', 0, 4], ['omuz', 0, 4]]);
  });
  test('tendon: set anahtarları eski yerinde, yeni blok ısınmanın hemen ardından görünür', () => {
    assert.deepEqual(['gA1-0', 'gB1-0', 'gB4-1', 'gC1-0'].map((k) => resolveExercise(mon, k)?.n), ['Bench Press', 'Romanian Deadlift', 'Triceps Pushdown', 'Leg Press']);
    assert.deepEqual(['gA0-1', 'gB6-0', 'gB4-2', 'gC6-1', 'gL0-2', 'hB2-1', 'hC3-0'].map((k) => resolveExercise(mon, k)?.n),
      ['Dış Rotasyon Bekleme', 'Aşil İtişi', 'Dirsek Tendonu Bekleme', 'Diz Tendonu İtişi', '90/90 Kalça Kaldırma', 'Tek Bacak Baldır Bekleme', 'Topuk Yukarıda Duvar Oturuşu']);
    assert.deepEqual(blockOrder(tpf(day(3), gym())), [0, 6, 1, 2, 3, 4, 5]);
    assert.deepEqual(blockOrder(tpf(day(1), gym())), [1, 0]); // basketbol ısınması başta
  });
  test('tendon: basketboldan önceki gün, o gün ve ertesi gün Aşil ve diz çalışması yok', () => {
    let d = gym();
    assert.deepEqual(legs(d, mon), []);
    assert.deepEqual(legs(d, day(3)), ['Aşil İtişi', 'Diz Tendonu İtişi']);
    assert.deepEqual(legs(d, day(5)), ['Cossack Bekleme', 'Aşil İtişi', 'Diz Tendonu İtişi']);
    const early = setGymSlot(d, mon, 'B'); // bacaklı seans basketbolun önüne alınırsa
    assert.ok(legs(early, mon).length === 0 && !on(early, mon).some((x) => ['Romanian Deadlift', 'Dirsek Tendonu Bekleme'].includes(x.n)));
    assert.ok(tpf(mon, early).notes![0].includes('Aşil ve diz çalışması çıkarıldı'));
    assert.ok(!/tendon/i.test(tpf(mon, early).focus) && tpf(mon, early).intro.includes('dinleniyor')); // açıklama da değişir
    assert.ok(tpf(day(3), d).focus.startsWith('Tendon') && !tpf(day(3), d).intro.includes('dinleniyor'));
    d = setGymSlot(gym(), day(2), 'B'); // basketbolun ertesi günü
    assert.ok(legs(d, day(2)).length > 0);
    d = tAct(d, day(1), aOn2(d, day(1))[0].id);
    assert.deepEqual(legs(d, day(2)), []);
    assert.ok(tpf(day(2), d).notes![0].includes('Aşil ve diz'));
  });
  test('tendon: art arda iki gün ağır Aşil/diz çalışması olmaz', () => {
    const d = setGymSlot(setGymSlot(gym(), day(4), 'C'), day(5), 'off'); // Perşembe B, Cuma C
    assert.ok(legs(d, day(3)).length > 0);
    assert.deepEqual(legs(d, day(4)), []);
    assert.ok(tpf(day(4), d).notes![0].includes('48 saat'));
    assert.ok(on(d, day(4)).some((x) => x.n === 'Leg Press'));
    // Geçmişte yalnızca gerçekten yapılan set sayılır
    const old = setGymSlot(setGymSlot(setGymSlot(startGym(structuredClone(DEFAULT_DATA), '2027-01-04'), '2027-01-07', 'B'), '2027-01-08', 'C'), '2027-01-09', 'off');
    assert.deepEqual(legs(tSet(old, '2027-01-07', 'gB6-0', 0), '2027-01-08'), []);
  });
  test('tendon: kısa sürüm ve süre sınırları; bekleme gerçek süresiyle sayılır', () => {
    const d = gym();
    for (const i of [3, 5]) {
      const k = day(14 + i), full = dayMinutes(tpf(k, d)), s = setGymShort(d, k, true), short = dayMinutes(tpf(k, s));
      assert.ok(full <= 75 && short <= 50 && short <= full - 20, `${full}/${short}`);
      assert.deepEqual([sets(s, k, 'Aşil İtişi'), sets(s, k, 'Diz Tendonu İtişi')], [3, 2]);
    }
    assert.equal(workMinutes(TX.yana), 0.5);
    assert.ok(workMinutes({ r: '6–8', tempo: [3, 3, 3] }) > 1);
    assert.equal(exMeta({ s: 5, r: 'bacak başına 6 × 3 sn', hold: TX.asil.hold }), '5 set · bacak başına 6 × 3 sn');
    assert.equal(exMeta({ s: 2, r: '6–8', tempo: [3, 3, 3] }), '2 × 6–8 · tempo 3-3-3');
  });
  test('tendon: sayacın ekrandaki sözleri doğru', () => {
    const x = on(gym(), day(17)).find((e) => e.n === 'Aşil İtişi')!, h = x.hold!, plan = holdPlan(x, [true]);
    const say = (i: number) => [HOLD_WORD(plan[i], h), holdSide(plan[i], h), holdCount(plan, plan[i], x.s)];
    assert.deepEqual(say(0), ['Hazırlan', 'Sırada sol bacak', 'Set 2/5 · itiş 1/12']);
    assert.deepEqual(say(1), ['İt', 'Sol bacak', 'Set 2/5 · itiş 1/12']);
    assert.deepEqual(say(2), ['Bırak', 'Sırada sağ bacak', 'Set 2/5 · itiş 2/12']);
    assert.deepEqual(say(3), ['İt', 'Sağ bacak', 'Set 2/5 · itiş 2/12']);
    const rest = plan.findIndex((p) => p.kind === 'rest');
    assert.deepEqual(say(rest), ['Dinlen', 'Sırada sol bacak', 'Set 3/5']);
    const el = holdPlan(TX.dirsek, []);
    assert.deepEqual([HOLD_WORD(el[1], TX.dirsek.hold!), holdSide(el[1], TX.dirsek.hold!), holdCount(el, el[1], 2)], ['Tut', 'Pazı', 'Set 1/2']);
  });
  test('tendon: bitince sıradaki bekleme hareketi gelir, araya kilolu hareket girince gelmez', () => {
    const k = day(17);
    assert.equal(nextHold(gym(), k, 'gB6-0')?.ek, 'gB6-1');
    assert.equal(nextHold(gym(), k, 'gB6-1'), null);
    let d = gym();
    for (let i = 0; i < 3; i++) d = tSet(d, k, 'gB6-1', i);
    assert.equal(nextHold(d, k, 'gB6-0'), null);
  });
  test('tendon: alternatif seçilince zamanlayıcı, kilo ve set sınırı doğru değişir', () => {
    const k = day(17);
    const calf = on(swapExercise(gym(), 'Aşil İtişi', 'Ayakta Calf Raise (yavaş)'), k).find((x) => x.base === 'Aşil İtişi')!;
    assert.deepEqual([calf.hold, calf.s, calf.r, calf.tempo, calf.met, calf.lift?.step], [undefined, 3, '6–8', [3, 3, 1], undefined, 5]);
    const stand = on(swapExercise(gym(), 'Aşil İtişi', 'Tek Bacak Baldır Bekleme'), k).find((x) => x.base === 'Aşil İtişi')!;
    assert.deepEqual([stand.hold?.on, stand.s, stand.r, stand.lift], [30, 3, 'bacak başına 30 sn', undefined]);
    const wall = on(swapExercise(gym(), 'Diz Tendonu İtişi', 'Topuk Yukarıda Duvar Oturuşu'), k).find((x) => x.base === 'Diz Tendonu İtişi')!;
    assert.equal(wall.r, '40 sn');
  });
  test('tendon: her hareketin anlatımı ve videosu var; eklenmeden önceki günler değişmez', () => {
    for (const x of Object.values(TX)) assert.ok(x.hold && x.tip.length > 40 && vurl(x.n), x.n);
    for (const u of Object.values(CLIPS)) assert.ok(/^https:\/\/youtu\.be\/[\w-]{11}\?t=\d+$/.test(u), u);
    const d = startGym(structuredClone(DEFAULT_DATA), '2026-12-28');
    assert.equal(on(d, '2026-12-30').length, 2);
    assert.equal(tpf('2026-12-31', d).blocks!.length, 6);
    assert.equal(tpf('2027-01-07', d).blocks!.length, 7);
  });
  test('kolay menü: kalori hedefi düşünce de her gün hedefe yakın kalır', () => {
    for (const cal of [1850, 1900, 1950, 2000, 2100]) {
      let d = setMenu(gym(), 'easy', mon);
      d = { ...d, goals: { ...d.goals, cal, p: 180 }, target: { start: mon, end: day(60), from: 90, to: 84, wish: 84 } } as TData;
      for (let i = 0; i < 14; i++) { const t = pdt(d, day(i)).k, g = gOn(d, day(i)).cal; assert.ok(Math.abs(t - g) < g * 0.045, `${cal} ${i}: ${t} / ${g}`); }
    }
  });
}


/* ---------- takviyeler, widget işaretleri ---------- */
import { SUPPLEMENTS, mySupps, planDayMeals as pdm3, planEaten as pe3, setSuppOn, suppNow, suppPlan, suppTaken as st3, takeSupps, applyWidgetLog as awl, lunchModeOf as lm3, activityDone as ad3, dayProgress as dp3, planDayTotal as pdt3, goalsOn as g3 } from './index';
test('takviyeler: saatler, isteğe bağlılar, kreatin dinlenme gününde kahvaltıda', () => {
  let d = setMenu(startGym(structuredClone(DEFAULT_DATA), '2027-01-04'), 'easy');
  const ids = (k: string, slot: string) => suppPlan(d, k).find((g) => g.slot === slot)?.items.map((s) => s.id) ?? [];
  assert.deepEqual(mySupps(d).map((s) => s.id), ['kreatin', 'omega3', 'd3', 'mg']);
  assert.deepEqual(ids('2027-01-04', 'sonra'), ['kreatin']);
  assert.deepEqual(ids('2027-01-10', 'sonra'), []);
  assert.ok(ids('2027-01-10', 'sabah').includes('kreatin'));
  d = setSuppOn(setSuppOn(d, 'folik', true), 'bromelain', true);
  assert.ok(ids('2027-01-10', 'sabah').includes('folik'));
  assert.deepEqual(ids('2027-01-10', 'ogun'), ['bromelain']);
  const now = suppNow(d, '2027-01-04', 9)!;
  assert.equal(now.slot, 'sabah');
  d = takeSupps(d, '2027-01-04', now.items.map((s) => s.id));
  assert.equal(suppNow(d, '2027-01-04', 9), undefined);
  assert.equal(suppNow(d, '2027-01-04', 21)!.slot, 'ogun');
  assert.ok(dayBrief(d, '2027-01-04').body.includes('Omega-3'));
  assert.ok(SUPPLEMENTS.every((s) => s.when && s.why));
});
test('kolay menü hedef planı olmadan da günün hedefine uyar', () => {
  const d = setMenu(startGym({ ...structuredClone(DEFAULT_DATA), goals: { ...DEFAULT_DATA.goals, cal: 2000, p: 170 } }, '2027-01-04'), 'easy');
  for (let i = 4; i < 11; i++) { const k = `2027-01-${String(i).padStart(2, '0')}`; assert.ok(Math.abs(pdt3(d, k).k - g3(d, k).cal) < 130, k); }
});
test('widget: plan öğünü, antrenman, takviye ve ofis seçimi aktarılır', () => {
  const now = new Date(2027, 0, 11, 21, 0).getTime(), k = '2027-01-11';
  const d = setMenu(startGym(structuredClone(DEFAULT_DATA), '2027-01-04'), 'easy');
  const b = (n: number) => (now - n * 60000).toString(36);
  const lunch = `${b(400)}~plan-1~600`, post = `${b(90)}~plan-4~220`;
  const log = [b(900), lunch, post, `${b(80)}~salon~1`, `${b(70)}~takviye~4`, `${b(60)}~yer-2~2`, `${b(50)}~yer-3~2`].join('.');
  const one = awl(d, log, now);
  assert.equal(one.added, 6);
  const jp = pdm3(one.data, k).findIndex((m) => m.extra);
  assert.ok(pe3(one.data, k, 1) && pe3(one.data, k, jp));
  assert.equal(one.data.days[k].food.length, 2);
  assert.equal(dp3(one.data, k).ratio, 1);
  assert.deepEqual(['mg', 'omega3', 'kreatin'].map((s) => st3(one.data, k, s)), [true, false, false]);
  assert.equal(lm3(one.data, '2027-01-12'), 'out');
  assert.equal(awl(one.data, log, now).added, 0);
  const undo = awl(one.data, [b(900), post].join('.'), now).data;
  assert.deepEqual([pe3(undo, k, 1), pe3(undo, k, jp)], [false, true]);
  const el = awl(d, `${b(900)}.${b(30)}~elle~350~1`, now).data.days[k].food;
  assert.deepEqual(el.map((e) => [e.name, e.cal, e.meal]), [['Elle girilen', 350, 'ogle']]);
  const tue = new Date(2027, 0, 12, 21, 0).getTime();
  const bas = awl(d, `${(tue - 9e6).toString(36)}.${(tue - 6e5).toString(36)}~salon~1`, tue).data;
  assert.ok(aOn2(bas, '2027-01-12').every((a) => ad3(bas, '2027-01-12', a.id)));
});

/* ---------- programın kendiliğinden başlaması ---------- */
import { autoProgramNote, autoStartProgram, focusOn as fOn, isEasyMenu as easyM, migrate as mig, okAutoProgram, undoAutoProgram, gymPhase as gph, gymSlotOf as gso, shoppingText as shopT } from './index';

test('program: önceden kullananda bir kez kendiliğinden başlar, geri alınır, yeni kurana sorulur', () => {
  const sat = '2027-01-02', mon = '2027-01-04';
  const gymAct = { id: 'g1', name: 'Salon', type: 'gym' as const, day: 2, minutes: 60 };
  const ball = { id: 'b1', name: 'Basketbol', type: 'basketball' as const, day: 1, minutes: 90 };
  const old = mig({ days: { '2026-12-30': { food: [], water: [] } }, programFocus: 'upper', activities: [ball, gymAct], activityLog: { '2026-12-30': { g1: true } } });
  const d = autoStartProgram(old, sat)!;
  assert.deepEqual([d.programFocus, d.gymStart, easyM(d)], ['gym', mon, true]);
  assert.deepEqual([fOn(d, sat), fOn(d, '2027-01-03'), fOn(d, mon)], ['upper', 'upper', 'gym'], 'Pazartesiye kadar eski program sürer');
  assert.equal(gso(d, sat), 'off');
  const tue = autoStartProgram(old, '2027-01-05')!;
  assert.deepEqual([tue.gymStart, fOn(tue, mon), fOn(tue, '2027-01-05')], [mon, 'upper', 'gym'], 'hafta başladıysa bugünden itibaren');
  assert.equal(gso(d, mon), 'A');
  assert.equal(gph(d, mon).week, 1);
  assert.match(shopT(d, mon), /./);
  const n = autoProgramNote(d, sat)!;
  assert.match(n.title, /4 Ocak Pazartesi başlıyor/);
  assert.match(n.text, /Pazartesi, Perşembe ve Cumartesi/);
  assert.match(autoProgramNote(d, mon)!.title, /başladı/);
  assert.equal(autoProgramNote(d, '2027-01-11'), null, 'ilk hafta bitince kalkar');
  assert.equal(autoStartProgram(d, mon), null);
  // Tamam: not kalkar, program sürer; sonra başka programa geçilirse yeniden kendiliğinden başlamaz
  const ok = okAutoProgram(d);
  assert.deepEqual([autoProgramNote(ok, sat), ok.programFocus], [null, 'gym']);
  assert.equal(autoStartProgram({ ...ok, programFocus: 'upper' }, mon), null);
  // Geri al: önceki program, menü ve salon aktivitesi döner; geçmişte çift kayıt kalmaz
  const back = undoAutoProgram(d, sat);
  assert.deepEqual([back.programFocus, easyM(back), back.gymStart, back.gymAuto, back.gymHide], ['upper', false, undefined, undefined, true]);
  assert.deepEqual(back.activities!.map((a) => a.id).sort(), ['b1', 'g1']);
  assert.deepEqual(back.extraActivities, {});
  assert.equal(autoStartProgram(back, mon), null);
  // Yeni kurulum, "Şimdi değil" diyen ve programı daha önce bırakan
  assert.equal(autoStartProgram(mig({}), sat), null);
  assert.equal(autoStartProgram(mig(JSON.parse(JSON.stringify(mig({})))), sat), null, 'kaydedilip yeniden okunan yeni kurulum');
  assert.equal(autoStartProgram({ ...old, gymHide: true }, sat), null);
  assert.equal(autoStartProgram({ ...old, gymStart: '2026-11-02' }, sat), null);
});

Promise.all(pending).then(() => console.log(`✓ toplam ${passed} test geçti`));
