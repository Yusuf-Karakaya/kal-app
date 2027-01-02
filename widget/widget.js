// Kal: bugünün antrenmanı, öğünleri ve takviyeleri. Her dokunuş burada saklanır, bağlantılar kayıtları Kal'a taşır.
const APP = "https://yusuf-karakaya.github.io/kal-app/app/";
const START = Date.UTC(2027, 0, 4) / 86400000; // programın ilk Pazartesi günü
// Kal'daki salon programı. Seans: kas, dakika [tam, kısa, hafif tam, hafif kısa], hareketler [ad, set, tekrar, kısa sürümde yok]
const GYM = {
  A: ["Göğüs, sırt", [60, 45, 45, 30], [["Bench Press", 3, "6–8"], ["Göğüs Destekli Row", 3, "8–10"], ["Eğimli Dambıl Press", 3, "8–10"], ["Lat Pulldown", 3, "8–10"], ["Yana Açış", 3, "12–15"], ["Kablo Crunch", 3, "12–15", 1], ["Eğimli yürüyüş", 1, "10 dk", 1]]],
  B: ["Omuz, sırt", [65, 40, 55, 35], [["Romanian Deadlift", 2, "8–10"], ["Dambıl Omuz Press", 3, "6–8"], ["Nötr Lat Pulldown", 3, "8–10"], ["Kablo Row, geniş", 2, "10–12", 1], ["Kablo Yana Açış", 3, "12–15"], ["Eğimli Dambıl Curl", 2, "10–12"], ["Triceps Pushdown", 2, "10–12"], ["Asılı Diz Çekme", 2, "8–12", 1], ["Eğimli yürüyüş", 1, "15 dk", 1]]],
  C: ["Üst vücut", [65, 40, 60, 30], [["Leg Press", 2, "10–12"], ["Düz Dambıl Press", 3, "8–12"], ["Tek Kol Dambıl Row", 3, "10–12"], ["Kablo Fly", 2, "12–15", 1], ["Face Pull", 3, "12–15"], ["Hafif Yana Açış", 2, "15–20", 1], ["Hammer Curl", 2, "10–12"], ["Baş Üstü Triceps", 2, "10–12"], ["Eğimli yürüyüş", 1, "20 dk", 1]]],
};
// Gün (0 Pazar): antrenman, kahvaltı, öğle, akşam, antrenman sonrası, akşam hazırlığı. Kcal, Kal'daki kolay menüden.
const X = ["Whey, muz", 227];
const DAYS = [
  { g: "", m: ["3 yumurta", 446], l: ["Ton, nohut", 624], d: ["Tavuk, pilav", 550], n: "Pişirme günü: tavuk ve köfte, 50 dk" },
  { g: "A", m: ["Yulaf, muz", 492], l: ["Tavuk, pilav", 515], d: ["Köfte makarna", 541], x: X, n: "Kreatini salondan sonra whey ile al" },
  { g: "ball", m: ["3 yumurta", 446], l: ["Tavuk, pilav", 533], d: ["Köfte makarna", 558], x: ["Muz; whey, süt", 409], n: "Akşam: tavuk donuksa dolaba al" },
  { g: "walk", m: ["Yulaf, muz", 473], l: ["Ton, nohut", 586], d: ["Tavuk, bulgur", 563], n: "Körili tavuk pişir, 30 dk. Balığı dolaba al" },
  { g: "B", m: ["3 yumurta", 446], l: ["Tavuk, bulgur", 580], d: ["Balık, patates", 540], x: X, n: "Akşam: köfteyi buzluktan dolaba al" },
  { g: "walk", m: ["Yulaf, muz", 492], l: ["Tavuk, bulgur", 580], d: ["Köfte makarna", 541], n: "Akşam: köfteyi buzluktan dolaba al" },
  { g: "C", m: ["Yulaf, muz", 454], l: ["Köfte makarna", 506], d: ["Lor, menemen", 600], x: X, n: "Alışveriş günü: liste Kal'da, Plan sekmesi" },
];
const SNACK = ["Yoğurt, elma", 379], PLACES = [0, ["Yemekhane", 580], ["Izgara, salata", 558]];
const MEALS = ["Kahvaltı", "Öğle", "Akşam", "Ara"];
// Plan dışı yiyecekler: kısa ad, Kal'daki kimlik, gram, kcal, sıvı ml
const FOODS = [
  [["Yumurta", "yumurta", 50, 78], ["Peynir", "beyaz-peynir", 30, 79], ["Ekmek", "ekmek", 30, 81], ["Çay", "cay", 100, 1, 90], ["Simit", "simit", 100, 330], ["Zeytin", "siyah-zeytin", 20, 38], ["Menemen", "menemen", 200, 220], ["Bal", "bal", 14, 43], ["Omlet", "omlet", 120, 198]],
  [["Çorba", "mercimek-corbasi", 250, 150], ["Tavuk", "tavuk-gogus", 150, 248], ["Pilav", "pilav", 180, 306], ["Salata", "coban-salata", 150, 90], ["Ayran", "ayran", 200, 72, 180], ["Yoğurt", "yogurt", 200, 122], ["Köfte", "yoresel-kofte", 180, 450], ["Fasulye", "kuru-fasulye", 250, 325], ["Döner", "doner-tavuk", 150, 315]],
  [["Tavuk", "tavuk-gogus", 150, 248], ["Balık", "balik", 200, 340], ["Salata", "coban-salata", 150, 90], ["Yoğurt", "yogurt", 200, 122], ["Çorba", "mercimek-corbasi", 250, 150], ["Bulgur", "bulgur", 180, 270], ["Köfte", "yoresel-kofte", 180, 450], ["Sote", "tavuk-sote", 250, 350], ["Makarna", "makarna", 200, 360]],
  [["Muz", "muz", 120, 107], ["Elma", "elma", 150, 78], ["Kahve", "filtre-kahve", 250, 5, 200], ["Yoğurt", "yogurt", 200, 122], ["Badem", "badem", 12, 69], ["Ceviz", "ceviz", 15, 98], ["Kefir", "kefir", 200, 104, 180], ["Süt", "sut", 200, 92, 180], ["Bitter", "bitter", 12, 66]],
];
const KEEP_DAYS = 14, KEEP = 200;

// start.js'ten, olduğu gibi
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const hourOf = (ms, zone) => Number(formatOf("en-US", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(new Date(ms)));
const today = ctx => dayOf(ctx.now, ctx.timeZone), hour = ctx => hourOf(ctx.now, ctx.timeZone);
const num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ".");

// ---- günün planı ----
const placeOf = (ctx, day) => { const e = ctx.state.log.filter(x => x.p === "y" && x.d === day).pop(); return e ? e.v : 0; };
const weekNo = day => Math.floor((day - START) / 7) + 1;
const light = day => { const w = weekNo(day); return w === 1 || (w > 1 && w % 4 === 1); }; // alışma ve hafif haftalar: hareket başına 2 set
function training(ctx, day) {
  const d = DAYS[partsOf(day).weekday], short = placeOf(ctx, day) > 0;
  if (day < START) return { icon: "calendar", name: "Hazırlık", line: "Başlangıç " + partsOf(START).n + " Ocak", short: "Hazırlık" };
  if (GYM[d.g]) return { icon: "barbell", gym: d.g, isShort: short, name: "Salon " + d.g, line: GYM[d.g][0] + " " + GYM[d.g][1][(light(day) ? 2 : 0) + (short ? 1 : 0)] + " dk", short: "Salon " + d.g, on: 1 };
  if (d.g === "ball") return { icon: "basketball", name: "Basketbol", line: "Antrenman, 90 dk", short: "Basketbol", on: 1 };
  if (d.g === "walk") return { icon: "person-simple-walk", name: "Yürüyüş", line: "Tempolu, 40 dk", short: "Yürüyüş", on: 1 };
  return { icon: "bed", name: "Dinlenme", line: "Bugün toparlan", short: "Dinlenme" };
}
const hasX = day => day >= START && !!DAYS[partsOf(day).weekday].x; // antrenman sonrası öğünü
// Günün adımları. p: kimlik, c: Kal'a giden kod, w: sırası gelen saatler
function steps(ctx, day = today(ctx)) {
  const d = DAYS[partsOf(day).weekday], place = placeOf(ctx, day), lunch = place ? PLACES[place] : d.l, after = d.g === "ball" ? "~plan-5~174" : "~plan-4~227";
  const meal = (p, label, [name, k], n, w) => ({ p, label, name, k, c: "~plan-" + n + "~" + k, w });
  return [meal("m0", "Kahvaltı", d.m, 0, [5, 11]), meal("m1", "Öğle", lunch, 1, [11, 16]), meal("m2", "Ara", SNACK, 2, [14, 18]),
    hasX(day) ? { ...meal("m4", d.g === "ball" ? "Basket" : "Sonrası", d.x, 4, [18, 23]), c: after } : null, meal("m3", "Akşam", d.d, 3, [18, 24])].filter(Boolean);
}
const supps = day => hasX(day)
  ? [{ p: "s1", label: "Takviye", name: "Omega-3, D", w: [5, 14], n: 1 }, { p: "s3", name: "Kreatin", w: [17, 24], n: 3 }, { p: "s4", name: "Magnezyum", w: [20, 24], n: 4 }]
  : [{ p: "s1", label: "Omega-3, D", name: "ve kreatin", w: [5, 14], n: 1 }, { p: "s4", name: "Magnezyum", w: [20, 24], n: 4 }];
const doneOn = (ctx, day) => new Set(ctx.state.log.filter(e => e.p && dayOf(e.t, ctx.timeZone) === day).map(e => e.p));
function sums(ctx, day = today(ctx)) {
  let kcal = 0, ml = 0, n = 0, other = 0;
  for (const e of ctx.state.log) if (dayOf(e.t, ctx.timeZone) === day) { kcal += e.k; ml += e.ml; n++; if (!/^m/.test(e.p || "")) other += e.k; }
  return { kcal, ml, n, other };
}
// Sırası gelen ilk iş: öğün, takviye ya da antrenman
function nextUp(ctx) {
  const day = today(ctx), h = hour(ctx), done = doneOn(ctx, day), tr = training(ctx, day), m = steps(ctx), s = supps(day).map(x => ({ label: "Takviye", ...x, k: 0 }));
  const all = [m[0], s[0], m[1], m[2], tr.on ? { p: "g", label: "Antrenman", name: tr.name, k: 0, w: [partsOf(day).weekday === 6 ? 10 : 16, 24] } : null, ...m.slice(3, -1), ...s.slice(1, -1), m[m.length - 1], s[s.length - 1]].filter(Boolean);
  return all.find(x => !done.has(x.p) && h >= x.w[0] && h < x.w[1]);
}
function push(ctx, e) {
  const s = ctx.state, last = s.log[s.log.length - 1], at = Math.max(ctx.now, last ? last.t + 2 : 0);
  s.log.push({ t: at, k: 0, ml: 0, ...e });
  if (!s.since) s.since = at;
  const cut = Math.max(ctx.now - KEEP_DAYS * DAY, s.log.length > KEEP ? s.log[s.log.length - KEEP].t : 0);
  if (cut > s.since) { s.log = s.log.filter(x => x.t >= cut); s.since = cut; }
}
const link = (ctx, page) => {
  const { log, since } = ctx.state, one = e => e.t.toString(36) + e.c + (e.c === "~plan-5~174" ? "." + (e.t + 1).toString(36) + "~plan-4~235" : ""); // basket: öncesi ve sonrası iki öğün
  return APP + "#" + [page, since ? "w=" + [since.toString(36), ...log.map(one)].join(".") : ""].filter(Boolean).join("&");
};
const mealAt = h => (h >= 5 && h < 11 ? 0 : h >= 11 && h < 16 ? 1 : h >= 18 && h < 23 ? 2 : 3);
const tabOf = ctx => (ctx.state.tab && ctx.state.tab.until > ctx.now ? ctx.state.tab : {});
const mealOf = ctx => tabOf(ctx).m ?? mealAt(hour(ctx));

// ---- görünüm ----
const P = (light, dark) => ({ light, dark });
const GROUND = P("#FFFFFF", "#121513"), INK = P("#1C2420", "#EAF0EB"), GRAY = P("#1C2420B8", "#EAF0EBB3"), LEAF = P("#2F7D4F", "#5CBF84"), WELL = P("#E9EEE9", "#272E2A"), SOFT = P("#CFE5D6", "#22402E"), NEXT = P("#86C49B", "#35694B"), WATER = P("#17699E", "#5BB6EC"), ON = P("#FFFFFF", "#121513");
const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, OUT = { horizontal: -4 };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const g13 = (s, o = {}) => t(s, 13, "regular", { color: GRAY, ...o });
const round = (icon, label, action, args, o = {}) => Button({ action, args, hidden: o.hidden }, Icon(icon, { label, font: 17, weight: "semibold", color: INK, width: 32, height: 32, background: WELL, clip: "circle" }));
const undo = n => round("arrow-bend-up-left", "Geri al", "undo", undefined, { hidden: n === 0 });
const ring = (on, font = 20) => Icon(on ? "check-circle" : "circle", { style: on ? "fill" : "regular", font, color: on ? LEAF : { color: INK, opacity: 0.55 }, label: on ? "Tamam" : "Bekliyor" });
const button = (icon, word, h, o = {}) => HStack({ spacing: 6, maxWidth: "infinity", height: h, background: o.fill || WELL, cornerRadius: 14 }, icon ? Icon(icon, { font: 17, color: o.ink || INK, ...(word ? {} : { label: o.label }) }) : null, word ? t(word, 13, "semibold", { color: o.ink || INK, padding: { trailing: icon ? 4 : 0 } }) : null);
const drink = (h, width) => Button({ action: "drink", args: { ml: 200 } }, HStack({ ...(width ? { width } : { maxWidth: "infinity" }), height: h, background: WATER, cornerRadius: 14 }, t("+200 ml", 13, "semibold", { color: ON })));
const pick = on => ({ cornerRadius: 12, background: on ? SOFT : WELL, ...(on ? { border: { color: LEAF, width: 2 } } : {}) });
const go = (ctx, page, icon, word, h, o) => Link(link(ctx, page), button(icon, word, h, o));

// Günün çubuğu: her parça bir öğün, genişliği kalorisi kadar; yenince dolar, sıradaki orta ton. Koyu parça plan dışı yenenler.
function bar(ctx, width, height = 10) {
  const all = steps(ctx), done = doneOn(ctx, today(ctx)), other = sums(ctx).other, now = all.find(x => !done.has(x.p)), parts = [...all.map(x => [x.k, done.has(x.p) ? LEAF : x === now ? NEXT : SOFT]), ...(other >= 40 ? [[other, { color: INK, opacity: 0.7 }]] : [])];
  const total = parts.reduce((a, x) => a + x[0], 0), room = width - 3 * (parts.length - 1);
  return HStack({ spacing: 3, width, height, label: all.filter(x => done.has(x.p)).length + " / " + all.length + " öğün yendi" }, parts.map(([k, fill]) => RoundedRectangle({ radius: height / 2, fill, width: Math.max(4, (room * k) / total - 0.01), height })));
}
const planned = ctx => steps(ctx).reduce((a, x) => a + x.k, 0);
const liters = ml => (ml / 1000).toFixed(1).replace(".", ",") + " L";
// Yenen kalori, yanında planın çubuğu
const eaten = (s, o) => HStack({ align: "bottom", spacing: 4, height: 34, ...o }, t(num(s.kcal), 28, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7 }), t("kcal", 15, "regular", { color: GRAY, padding: { bottom: 3 } }));
const energy = (ctx, s, width, h = 38) => HStack({ spacing: 10, height: h }, eaten(s, { width: 114, frameAlign: "bottomLeading" }),
  VStack({ align: "leading", spacing: 2 }, HStack({ height: 16, width: width - 124 }, g13(s.kcal === planned(ctx) ? "Plan tamam" : "Plan " + num(planned(ctx)), LEFT), t(liters(s.ml) + " su", 13, "semibold", { contentTransition: "numericText" })), bar(ctx, width - 124, h - 18)));

// Orta boyda yer seçimi: her dokunuş Ev, Ofis, Dışarı diye döner. 14.00'ten sonra yarını sorar
const PLACE = ["Ev", "Ofis", "Dışarı"], placeDay = ctx => (hour(ctx) >= 14 ? 1 : 0);
function placeKey(ctx) {
  const d = placeDay(ctx), now = placeOf(ctx, today(ctx) + d);
  return Button({ action: "place", args: { v: (now + 1) % 3, d } }, VStack({ spacing: 0, width: 54, height: 36, ...pick(now > 0) }, g13(d ? "Yarın" : "Bugün"), t(PLACE[now], 13, "semibold")));
}
function head(ctx, s, h) {
  const day = today(ctx), tr = training(ctx, day), done = doneOn(ctx, day).has("g"), big = ctx.family !== "medium", open = tabOf(ctx).v === "gym";
  const title = HStack({ spacing: 10, height: h, ...LEFT }, Icon(tr.icon, { font: 20, style: "duotone", color: INK, fill: LEAF, width: 36, height: 36, background: SOFT, cornerRadius: 10 }),
    VStack({ align: "leading", spacing: big ? 6 : 4, ...LEFT }, t(tr.name + (tr.isShort ? ", kısa" : "") + (tr.gym && big ? (open ? " ×" : " ›") : ""), big ? 15 : 13, "bold", tr.gym && big ? { label: tr.name + (open ? ", hareketleri kapat" : ", hareketleri gör") } : {}), g13(tr.line)));
  return HStack({ spacing: 8, height: h, margin: { trailing: -4 } }, tr.gym && big ? Button({ action: "view", args: { v: "gym" } }, title) : title,
    big ? null : placeKey(ctx),
    !tr.on ? null : Button({ action: "tick", args: { p: "g" } }, big ? HStack({ width: 80, height: 32, background: done ? SOFT : INK, clip: "capsule" }, t(done ? "Yapıldı" : "Yaptım", 13, "semibold", { color: done ? INK : ON }))
      : Icon("check", { label: tr.name + (done ? " yapıldı" : " yaptım"), font: 17, weight: "bold", color: ON, width: 36, height: 36, background: done ? LEAF : INK, clip: "circle" })), undo(s.n));
}
const tile = (x, on, h) => Button({ action: "tick", args: { p: x.p } }, HStack({ spacing: 6, maxWidth: "infinity", height: h, padding: { horizontal: 8 }, background: on ? SOFT : WELL, cornerRadius: 12 }, ring(on),
  VStack({ align: "leading", spacing: 0, ...LEFT }, g13(x.label + (x.k ? " " + x.k : "")), t(x.name, 13, "semibold"))));
function grid(ctx, h) {
  const day = today(ctx), done = doneOn(ctx, day), all = steps(ctx), su = supps(day), open = su.find(x => !done.has(x.p)) || su[su.length - 1], taken = su.every(x => done.has(x.p));
  const cells = [...all.map(x => tile(x, done.has(x.p), h)), tile({ p: open.p, label: taken ? "Takviye tamam" : open.label || "Takviye", name: open.name }, taken, h)];
  return VStack({ spacing: 8 }, [0, 2, 4].map(i => HStack({ spacing: 8 }, cells.slice(i, i + 2))));
}
function where(ctx) {
  const late = placeDay(ctx) === 1, day = today(ctx) + (late ? 1 : 0), now = placeOf(ctx, day);
  return HStack({ spacing: 8, height: 36 }, VStack({ align: "leading", spacing: 4, padding: { leading: 4 }, ...LEFT }, g13(late ? "Yarın neredesin?" : "Bugün neredesin?"), t(training(ctx, day).short + (placeOf(ctx, day) && training(ctx, day).gym ? ", kısa" : ""), 13, "semibold")),
    PLACE.map((w, v) => Button({ action: "place", args: { v, d: late ? 1 : 0 } }, HStack({ width: [40, 50, 62][v], height: 32, ...pick(v === now) }, t(w, 13, "semibold", { label: v === now ? w + ", seçili" : w })))));
}
const plate = (ctx, m, i, h) => { const [name, id, , kcal] = FOODS[m][i], n = ctx.state.log.filter(e => (e.c || "").startsWith("~" + id + "~") && dayOf(e.t, ctx.timeZone) === today(ctx)).length; return Button({ action: "eat", args: { m, i } }, VStack({ spacing: 0, maxWidth: "infinity", height: h, background: WELL, cornerRadius: 12 }, t(name, 13, "semibold"), n ? t(n + " × " + kcal, 13, "semibold", { color: LEAF }) : g13(kcal + " kcal"))); };
const plates = (ctx, m, rows, cols, h, extra) => VStack({ spacing: 8 }, Array.from({ length: rows }, (_, r) => HStack({ spacing: 8 }, Array.from({ length: cols }, (_, c) => (extra && r * cols + c === rows * cols - 1 ? extra : plate(ctx, m, r * cols + c, h))))));
const tabs = (m, v = "food") => HStack({ spacing: 8 }, MEALS.map((name, i) => Button({ action: "view", args: { v, m: i } }, HStack({ maxWidth: "infinity", height: 32, ...pick(i === m) }, t(name, 13, "semibold", { label: i === m ? name + ", seçili" : name })))));
// Elle giriş: kaloriyi tuşla, öğünü seç, ekle. Widget'ta klavye açılmaz; adıyla yazmak için bağlantı Kal'ı açar
const typed = ctx => Number(tabOf(ctx).n || 0);
const key = (d, h) => Button({ action: "digit", args: { d } }, HStack({ maxWidth: "infinity", height: h, background: WELL, cornerRadius: 12 }, t(d, 17, "semibold")));
const amount = ctx => t(num(typed(ctx)) + " kcal", 20, "bold", { color: typed(ctx) ? INK : GRAY, contentTransition: "numericText", ...LEFT });
const keys = (ctx, h, w, last) => VStack({ spacing: 8 }, [[1, 2, 3, 4, 5], [6, 7, 8, 9, 0]].map((r, i) => HStack({ spacing: 8 }, r.map(d => key(d, h)), i
  ? Button({ action: "save", hidden: !typed(ctx) }, HStack({ width: w, height: h, background: INK, cornerRadius: 12 }, last || Icon("check", { label: "Ekle", font: 17, weight: "bold", color: ON })))
  : Button({ action: "digit", args: { d: -1 }, hidden: !typed(ctx) }, HStack({ width: w, height: h, background: WELL, cornerRadius: 12 }, Icon("arrow-left", { label: "Son rakamı sil", font: 17, weight: "semibold", color: INK }))))));
const hand = (ctx, m, h) => [tabs(m, "hand"), VStack({ spacing: 8 }, HStack({ height: h, spacing: 8, padding: { leading: 4 } }, amount(ctx)), keys(ctx, h, 64, t("Ekle", 13, "semibold", { color: ON })))];
const foot = (ctx, h, food) => HStack({ spacing: 8 }, drink(h), go(ctx, "foto", null, "Foto", h), food ? Button({ action: "view", args: { v: "hand", m: mealOf(ctx), open: 1 } }, button(null, "Elle", h)) : go(ctx, "yaz", null, "Yaz", h), Button({ action: "view", args: { v: "food" } }, button(null, food ? "Plan" : "Başka", h)));
// Salonda bakılan liste
function program(ctx, tr, room) {
  const cap = light(today(ctx)) ? 2 : 9, rows = GYM[tr.gym][2].filter(x => !(tr.isShort && x[3]));
  return List({ id: "program-" + tr.gym, spacing: 0 }, Header({ height: 32 }, t("Önce 7 dk ısın", 15, "semibold", LEFT)),
    rows.map(([name, sets, reps]) => HStack({ spacing: 8, height: (room - 32) / Math.floor((room - 32) / 32), maxWidth: "infinity" }, t(name, 15, "semibold", LEFT), t(/dk/.test(reps) ? reps : Math.min(sets, cap) + " × " + reps, 15, "regular", { color: GRAY, fixedSize: true }))));
}
// Bu hafta: her günün antrenmanı, yapılan dolu
function week(ctx) {
  const day = today(ctx), first = Math.max(day - ((partsOf(day).weekday + 6) % 7), START), names = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"], short = ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"];
  return HStack({ spacing: 0 }, Array.from({ length: 7 }, (_, i) => { const d = first + i, w = partsOf(d).weekday, tr = training(ctx, d), done = doneOn(ctx, d).has("g"), now = d === day;
    return [i ? Spacer({ minLength: 0 }) : null, VStack({ spacing: 4, width: 38 }, t(short[w], 13, now ? "bold" : "regular", { color: now ? INK : GRAY, label: names[w] + (now ? ", bugün" : "") }),
      Icon(done ? "check" : tr.icon, { font: 17, weight: "semibold", color: done ? ON : INK, width: 36, height: 36, background: done ? LEAF : WELL, cornerRadius: 12, label: tr.name + (done ? ", yapıldı" : "") }), g13(tr.gym || " ", { height: 16 }))]; }));
}
function about(ctx) {
  const day = today(ctx), w = weekNo(day), note = day < START ? "Alışverişi yap, tavuk ve köfteyi pişir" : DAYS[partsOf(day).weekday].n;
  const aim = w < 1 ? "Hareket başına 2 set, 3 tekrar yedek" : w === 1 ? "Hareket başına 2 set, 3 tekrar yedek" : light(day) ? "Hafif hafta: 2 set, ağırlık %10 az" : "Tam set, 2 tekrar yedek, her hafta biraz artır";
  return [t(w < 1 ? "İlk hafta, " + partsOf(START).n + " Ocak'tan" : w + ". hafta", 15, "bold"), note, aim];
}

widget = {
  layout: 2,
  initialState: { log: [], since: 0, tab: null },
  refreshMinutes: 360,
  timeline(ctx) { // saatle değişen adımlar ve gece yarısı
    const d = new Date(ctx.now), at = [];
    for (let day = 0; day < 2; day++) for (const h of [0, 5, 11, 14, 16, 18, 20]) at.push(new Date(d.getFullYear(), d.getMonth(), d.getDate() + day, h).getTime() + 1000);
    if (ctx.state.tab) at.push(ctx.state.tab.until + 1000);
    return at.filter(x => x > ctx.now).sort((a, b) => a - b).slice(0, 8).map(x => ({ at: x, state: {} }));
  },
  actions: {
    tick(ctx, { p }) { // aynı karta ikinci dokunuş işareti kaldırır
      const s = ctx.state, day = today(ctx), old = s.log.findIndex(e => e.p === p && dayOf(e.t, ctx.timeZone) === day), su = supps(day).find(x => x.p === p), m = steps(ctx).find(x => x.p === p);
      if (old >= 0) s.log.splice(old, 1);
      else if (p === "g") push(ctx, { p, c: "~salon~1" });
      else if (su) push(ctx, { p, c: "~takviye~" + su.n });
      else if (m) push(ctx, { p, k: m.k, c: m.c });
    },
    eat(ctx, { m, i }) { const f = (FOODS[m] || [])[i]; if (f) push(ctx, { k: f[3], ml: f[4] || 0, c: "~" + f[1] + "~" + f[2] + "~" + m }); },
    drink(ctx, args) { const ml = (args && args.ml) || 200; push(ctx, { ml, c: "-" + ml }); },
    place(ctx, { v, d }) { const day = today(ctx) + d, s = ctx.state; s.log = s.log.filter(e => !(e.p === "y" && e.d === day)); push(ctx, { p: "y", d: day, v, c: "~yer-" + (v + 1) + "~" + (d + 1) }); },
    undo(ctx) { const s = ctx.state, last = s.log[s.log.length - 1]; if (last && dayOf(last.t, ctx.timeZone) === today(ctx)) s.log.pop(); },
    view(ctx, { v, m }) { const now = tabOf(ctx); ctx.state.tab = now.v === v && m == null ? null : { v, m: m ?? now.m ?? mealAt(hour(ctx)), until: ctx.now + 2 * 3600000, n: v === "hand" && now.v === v ? now.n : 0 }; },
    digit(ctx, { d }) { const now = tabOf(ctx), n = d < 0 ? Math.floor((now.n || 0) / 10) : (now.n || 0) * 10 + d; if (now.v === "hand" && n <= 2000) ctx.state.tab = { ...now, n, until: ctx.now + 2 * 3600000 }; },
    save(ctx) { const { v, m, n } = tabOf(ctx); if (v !== "hand" || !(n > 0)) return; push(ctx, { k: n, c: "~elle~" + n + "~" + m }); ctx.state.tab = null; },
  },
  leftOut: { small: ["eat", "drink", "view", "place", "digit", "save"] },
  render(ctx) {
    const f = ctx.family, s = sums(ctx), tr = training(ctx, today(ctx)), v = tabOf(ctx).v, W = ctx.width - 40, food = v === "food", typing = v === "hand", gym = v === "gym" && tr.gym, m = mealOf(ctx);
    const base = { containerBackground: { linear: [GROUND, GROUND] }, tint: LEAF, color: INK, design: "rounded", padding: 4, ...FULL }, root = (...kids) => VStack({ ...base, align: "leading", spacing: 0 }, kids), gap = n => Spacer({ minLength: 0, height: n });
    const up = nextUp(ctx), small = () => up ? Button({ action: "tick", args: { p: up.p } }, VStack({ align: "leading", spacing: 0, maxWidth: "infinity", height: 42, padding: { horizontal: 10 }, background: WELL, cornerRadius: 14 }, HStack({ height: 20, spacing: 4 }, g13(up.label, LEFT), ring(false)), t(up.name, 13, "semibold", LEFT))) : next(42), next = h => up ? tile(up, false, h) : Button({ action: "drink", args: { ml: f === "small" ? 200 : 500 } }, button("drop", f === "small" ? "+200 ml su" : "+500 ml su", h, { fill: WATER, ink: ON }));
    if (f === "small") return root(
      HStack({ height: 32, margin: { trailing: -4 } }, t(tr.name, 15, "bold", LEFT), undo(s.n)), gap(0),
      eaten(s), gap(2), bar(ctx, W, 8), gap(6), VStack({ margin: { ...OUT, bottom: -4 } }, small()));
    if (f === "medium" && typing) return root(VStack({ spacing: 12, margin: { ...OUT, bottom: -4 } }, HStack({ spacing: 8, height: 32 },
      Button({ action: "view", args: { v: "hand", m: (m + 1) % 4 } }, HStack({ width: 84, height: 32, ...pick(true) }, t(MEALS[m], 13, "semibold"))), amount(ctx), HStack({ width: 52 }, go(ctx, "yaz", null, "Yaz", 32)), Button({ action: "view", args: { v: "food", m, back: 1 } }, HStack({ width: 36 }, button("x", "", 32, { label: "Yemeklere dön" })))), keys(ctx, 37, 36)));
    if (f === "medium") return food ? root(VStack({ spacing: 12, margin: { ...OUT, bottom: -4 } }, tabs(m), HStack({ spacing: 8 }, plates(ctx, m, 2, 3, 37, Button({ action: "view", args: { v: "hand", m, open: 1 } }, button("pencil-simple", "Elle", 37))),
      VStack({ spacing: 8, width: 36 }, Button({ action: "undo", hidden: !s.n }, button("arrow-bend-up-left", "", 38, { label: "Geri al" })), Button({ action: "view", args: { v: "food" } }, button("x", "", 36, { label: "Plana dön" })))))) : root(
      head(ctx, s, 36), gap(10),
      energy(ctx, s, W, 36), gap(8),
      HStack({ spacing: 8, margin: { ...OUT, bottom: -4 } }, next(36), drink(36, 62), HStack({ width: 36 }, go(ctx, "foto", "camera", "", 36, { label: "Fotoğraf çek" })), HStack({ width: 36 }, Button({ action: "view", args: { v: "food" } }, button("plus", "", 36, { label: "Başka yiyecek ekle" })))));
    const xl = f !== "large", row = xl ? 47 : 36, room = 3 * row + 116;
    const main = (h = 318) => gym ? [head(ctx, s, 40), gap(8), VStack({ height: room }, program(ctx, tr, room)), gap(8)] : [head(ctx, s, 40), gap(12), energy(ctx, s, W), gap(12),
      VStack({ spacing: 10, margin: OUT, height: 3 * row + 62 }, typing ? hand(ctx, m, row) : food ? [tabs(m), plates(ctx, m, 3, 3, row)] : [grid(ctx, row), where(ctx)]), gap(8)];
    const end = VStack({ margin: { ...OUT, bottom: -4 } }, foot(ctx, 38, food));
    if (f === "large") return root(...main(), end);
    const [title, note, aim] = about(ctx), block = [title, gap(10), week(ctx), gap(8), t(note, 15, "semibold", { minScale: 0.85 }), gap(6), g13(aim)];
    if (f === "extraLarge") return root(...main(), end, gap(12), ...block);
    return ZStack({ ...base }, HStack({ spacing: 32, ...FULL }, VStack({ align: "leading", spacing: 0, ...FULL, frameAlign: "topLeading" }, head(ctx, s, 40), gap(12), energy(ctx, s, (W - 32) / 2), gap(16), ...block),
      VStack({ spacing: 0, ...FULL, frameAlign: "top" }, gym ? VStack({ height: 268 }, program(ctx, tr, 268)) : VStack({ spacing: 12, height: 268, frameAlign: "top" }, typing ? hand(ctx, m, 69) : food ? [tabs(m), plates(ctx, m, 3, 3, 69)] : [grid(ctx, 68), where(ctx)]), gap(8), foot(ctx, 38, food))));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => Gauge({ value: Math.min(sums(ctx).kcal, planned(ctx)), max: planned(ctx), valueLabel: num(sums(ctx).kcal), label: "kcal", style: "circularCapacity" }),
    rectangular: ctx => { const s = sums(ctx), up = nextUp(ctx); return VStack({ align: "leading", spacing: 0, ...LEFT }, t(training(ctx, today(ctx)).name, 15, "semibold", { color: "primary" }), t(up ? up.label + ": " + up.name : liters(s.ml) + " su", 15, "regular", { color: "primary", minScale: 0.7 }), t(num(s.kcal) + " kcal", 15, "regular", { color: "primary" })); },
    inline: ctx => Text(training(ctx, today(ctx)).short + ", " + num(sums(ctx).kcal) + " kcal"),
  },
  control: ctx => ({ title: "Su ekle", value: num(sums(ctx).ml) + " ml", icon: "drop", action: "drink", args: { ml: 200 } }),
};
