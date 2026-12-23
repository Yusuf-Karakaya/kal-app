// Kal'a hızlı giriş: yenen ve içilen widget'ta kaydedilir, her bağlantı kayıtları Kal'a taşır.
// Kalori değerleri Kal'ın kendi listesinden. Satır: kısa ad, Kal'daki kimlik, gram, kcal, sıvı ml.
const APP = "https://yusuf-karakaya.github.io/kal-app/app/";
const MEALS = ["Kahvaltı", "Öğle", "Akşam", "Ara"];
const FOODS = [
  [["Yumurta", "yumurta", 50, 78], ["Peynir", "beyaz-peynir", 30, 79], ["Ekmek", "ekmek", 30, 81], ["Çay", "cay", 100, 1, 90], ["Simit", "simit", 100, 330], ["Zeytin", "siyah-zeytin", 20, 38], ["Menemen", "menemen", 200, 220], ["Bal", "bal", 14, 43], ["Omlet", "omlet", 120, 198], ["Yulaf", "yulaf", 40, 152], ["Poğaça", "pogaca", 70, 266], ["Tost", "tost", 160, 480]],
  [["Çorba", "mercimek-corbasi", 250, 150], ["Tavuk", "tavuk-gogus", 150, 248], ["Pilav", "pilav", 180, 306], ["Salata", "coban-salata", 150, 90], ["Ayran", "ayran", 200, 72, 180], ["Yoğurt", "yogurt", 200, 122], ["Köfte", "yoresel-kofte", 180, 450], ["Fasulye", "kuru-fasulye", 250, 325], ["Makarna", "makarna", 200, 360], ["Balık", "balik", 200, 340], ["Döner", "doner-tavuk", 150, 315], ["Ekmek", "ekmek", 30, 81]],
  [["Tavuk", "tavuk-gogus", 150, 248], ["Balık", "balik", 200, 340], ["Salata", "coban-salata", 150, 90], ["Yoğurt", "yogurt", 200, 122], ["Çorba", "mercimek-corbasi", 250, 150], ["Bulgur", "bulgur", 180, 270], ["Köfte", "yoresel-kofte", 180, 450], ["Sote", "tavuk-sote", 250, 350], ["Pilav", "pilav", 180, 306], ["Karnıyarık", "karniyarik", 200, 300], ["Pırasa", "pirasa", 200, 150], ["Ekmek", "ekmek", 30, 81]],
  [["Muz", "muz", 120, 107], ["Elma", "elma", 150, 78], ["Kahve", "filtre-kahve", 250, 5, 200], ["Yoğurt", "yogurt", 200, 122], ["Badem", "badem", 12, 69], ["Ceviz", "ceviz", 15, 98], ["Çay", "cay", 100, 1, 90], ["Kefir", "kefir", 200, 104, 180], ["Süt", "sut", 200, 92, 180], ["Bitter", "bitter", 12, 66], ["Protein bar", "protein-bar", 50, 180], ["T. kahvesi", "turk-kahvesi", 70, 5, 56]],
];
const KEEP_DAYS = 14, KEEP = 150, GLASS = 2000; // çizilen bardak 2 litre alır

const P = (light, dark) => ({ light, dark });
const GROUND = P("#F3F7F1", "#111613"), INK = P("#1C2420", "#E6EBE7"), GRAY = P("#1C2420B8", "#E6EBE7B3");
const LEAF = P("#2F7D4F", "#5CBF84"), PLATE = P("#D0E4D4", "#24382B"), WATER = P("#17699E", "#5BB6EC"), POOL = P("#C3DFF2", "#173A50"), ON = P("#FFFFFF", "#111613");
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ".");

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
const mealAt = (ms, zone) => { const h = hourOf(ms, zone); return h >= 5 && h < 11 ? 0 : h >= 11 && h < 16 ? 1 : h >= 18 && h < 23 ? 2 : 3; }; // Kal ile aynı saatler
const mealOf = ctx => (ctx.state.tab && ctx.state.tab.until > ctx.now ? ctx.state.tab.m : mealAt(ctx.now, ctx.timeZone));
function sums(ctx, day = dayOf(ctx.now, ctx.timeZone)) {
  let kcal = 0, ml = 0, n = 0;
  for (const e of ctx.state.log) if (dayOf(e.t, ctx.timeZone) === day) { kcal += e.k; ml += e.ml; n++; }
  return { kcal, ml, n };
}
function push(ctx, k, ml, code) {
  const s = ctx.state, last = s.log[s.log.length - 1], at = Math.max(ctx.now, last ? last.t + 1 : 0);
  s.log.push({ t: at, k, ml, c: code });
  if (!s.since) s.since = at;
  const cut = Math.max(ctx.now - KEEP_DAYS * DAY, s.log.length > KEEP ? s.log[s.log.length - KEEP].t : 0);
  if (cut > s.since) { s.log = s.log.filter(e => e.t >= cut); s.since = cut; }
}
const link = (ctx, page) => {
  const { log, since } = ctx.state, w = since ? "w=" + [since.toString(36), ...log.map(e => e.t.toString(36) + e.c)].join(".") : "", hash = [page, w].filter(Boolean).join("&");
  return APP + (hash ? "#" + hash : "");
};

// Bardak: tek parça dış biçim, içinde günün suyu kadar dolu
const cup = s => [["M", 0.15 * (1 - s), 1 - s], ["L", 1 - 0.15 * (1 - s), 1 - s], ["L", 0.85, 1], ["L", 0.15, 1], ["Z"]];
const glass = (ml, width, height) => ZStack({ width, height, label: num(ml) + " ml su" },
  Path({ d: cup(1), width, height, fill: { color: WATER, opacity: 0.2 } }), ml > 0 ? Path({ d: cup(Math.min(1, ml / GLASS)), width, height, fill: WATER, accentable: true }) : null);

const plate = (m, i, h, unit = " kcal") => { const [name, , , kcal] = FOODS[m][i]; return Button({ action: "eat", args: { m, i } },
  VStack({ spacing: 1, maxWidth: "infinity", height: h, background: PLATE, cornerRadius: 14 }, t(name, 13, "semibold"), t(kcal + unit, 13, "regular", { color: GRAY, label: kcal + " kcal" }))); };
const plates = (m, rows, cols, h) => Array.from({ length: rows }, (_, r) => HStack({ spacing: 8 }, Array.from({ length: cols }, (_, c) => plate(m, r * cols + c, h))));
const drink = (ml, h, main) => Button({ action: "drink", args: { ml } }, HStack({ maxWidth: "infinity", height: h, background: main ? WATER : POOL, cornerRadius: 14 }, t("+" + ml + " ml", 13, "semibold", { color: main ? ON : INK })));
const go = (ctx, page, icon, word, h) => Link(link(ctx, page), HStack({ spacing: 5, maxWidth: "infinity", height: h, background: P("#DDE3DC", "#2B332E"), cornerRadius: 14 },
  Icon(icon, { font: 17, color: INK, ...(word ? {} : { label: "Fotoğraf çek" }) }), word ? t(word, 13, "semibold") : null));
const undo = n => Button({ action: "undo", hidden: n === 0 }, Icon("arrow-bend-up-left", { label: "Geri al", font: 17, weight: "semibold", color: INK, width: 32, height: 32, background: P("#DDE3DC", "#2B332E"), clip: "circle" }));
const send = ctx => Link(link(ctx, ""), Icon("arrow-square-out", { label: "Kal'a aktar", font: 17, weight: "semibold", color: INK, width: 32, height: 32, background: P("#DDE3DC", "#2B332E"), clip: "circle" }));
const tabs = m => HStack({ spacing: 8 }, MEALS.map((name, i) => Button({ action: "meal", args: { m: i } },
  HStack({ maxWidth: "infinity", height: 32, background: i === m ? LEAF : "clear", border: { color: i === m ? LEAF : { color: INK, opacity: 0.2 }, width: 1 }, clip: "capsule" }, t(name, 13, "semibold", { color: i === m ? ON : INK, label: i === m ? name + ", seçili" : name })))));

const hero = (ctx, s, gw = 60, gh = 80) => HStack({ spacing: 14, height: gh }, glass(s.ml, gw, gh),
  VStack({ align: "leading", spacing: 3, ...LEFT }, t("Bugün buradan", 15, "regular", { color: GRAY }), t(num(s.kcal) + " kcal", 28, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.8 }), t(num(s.ml) + " ml su", 15, "regular", { color: GRAY, contentTransition: "numericText" })),
  VStack({ spacing: 0, height: gh, margin: { trailing: -4 } }, undo(s.n), Spacer({ minLength: 8 }), send(ctx)));
const foot = (ctx, h = 40) => HStack({ spacing: 8 }, drink(200, h, true), drink(500, h), go(ctx, "foto", "camera", "Foto", h), go(ctx, "yaz", "pencil-simple", "Yaz", h));

// Son 7 gün: kayıt olmayan gün taban çizgisinde bir nokta
function week(ctx, h) {
  const today = dayOf(ctx.now, ctx.timeZone), days = Array.from({ length: 7 }, (_, i) => today - 6 + i), all = days.map(d => sums(ctx, d).kcal), top = Math.max(1500, ...all);
  const names = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"], short = ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"];
  return HStack({ spacing: 0 }, days.map((d, i) => { const w = partsOf(d).weekday, now = d === today; return [i ? Spacer({ minLength: 0 }) : null, VStack({ spacing: 6, width: 32 },
    ZStack({ align: "bottom", width: 14, height: h }, Capsule({ fill: now || all[i] ? LEAF : { color: INK, opacity: 0.25 }, width: 14, height: Math.max(14, (h * all[i]) / top) })),
    t(short[w], 13, now ? "semibold" : "regular", { color: now ? INK : GRAY, label: names[w] + ", " + num(all[i]) + " kcal" }))]; }));
}

widget = {
  layout: 2,
  initialState: { log: [], since: 0, tab: null },
  refreshMinutes: 360,
  // Öğün saatleri ve gece yarısı için önceden çizilen kareler
  timeline(ctx) {
    const d = new Date(ctx.now), at = [];
    for (let day = 0; day < 2; day++) for (const h of [0, 5, 11, 16, 18, 23]) at.push(new Date(d.getFullYear(), d.getMonth(), d.getDate() + day, h).getTime() + 1000);
    if (ctx.state.tab) at.push(ctx.state.tab.until + 1000);
    return at.filter(x => x > ctx.now).sort((a, b) => a - b).slice(0, 8).map(x => ({ at: x, state: {} }));
  },
  actions: {
    eat(ctx, { m, i }) { const f = (FOODS[m] || [])[i]; if (f) push(ctx, f[3], f[4] || 0, "~" + f[1] + "~" + f[2] + "~" + m); },
    drink(ctx, args) { const ml = (args && args.ml) || 200; push(ctx, 0, ml, "-" + ml); },
    undo(ctx) { const s = ctx.state, last = s.log[s.log.length - 1]; if (last && dayOf(last.t, ctx.timeZone) === dayOf(ctx.now, ctx.timeZone)) s.log.pop(); },
    meal(ctx, { m }) { ctx.state.tab = { m, until: ctx.now + 2 * 3600000 }; },
  },
  leftOut: { small: ["meal"] },
  render(ctx) {
    const f = ctx.family, s = sums(ctx), m = mealOf(ctx), OUT = { horizontal: -4, bottom: -4 };
    const root = (...kids) => VStack({ align: "leading", spacing: 0, containerBackground: { linear: [GROUND, GROUND] }, tint: LEAF, color: INK, design: "rounded", padding: 4, ...FULL }, kids);
    if (f === "small") return root(
      HStack({ spacing: 6, height: 36, margin: { trailing: -4 } }, VStack({ align: "leading", spacing: 4, ...LEFT }, t(num(s.kcal) + " kcal", 13, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.8 }), t(num(s.ml) + " ml", 13, "regular", { color: GRAY })), undo(s.n)),
      Spacer({ minLength: 8 }),
      VStack({ spacing: 8, margin: OUT }, HStack({ spacing: 8 }, FOODS[m].map((x, i) => i).filter(i => FOODS[m][i][0].length < 7).slice(0, 2).map(i => plate(m, i, 37, ""))), HStack({ spacing: 8 }, drink(200, 37, true), go(ctx, "foto", "camera", "", 37))));
    if (f === "medium") return root(
      HStack({ spacing: 8, height: 40, margin: { trailing: -4 } }, glass(s.ml, 28, 38), VStack({ align: "leading", spacing: 6, ...LEFT }, t(num(s.kcal) + " kcal", 15, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.8 }), t(num(s.ml) + " ml", 13, "regular", { color: GRAY })),
        Button({ action: "meal", args: { m: (m + 1) % 4 } }, HStack({ spacing: 2, width: 100, height: 32, background: P("#DDE3DC", "#2B332E"), clip: "capsule" }, t(MEALS[m], 13, "semibold"), Icon("caret-right", { font: 13, color: GRAY }))), undo(s.n)),
      Spacer({ minLength: 8 }),
      HStack({ spacing: 8, margin: OUT }, VStack({ spacing: 8, maxWidth: "infinity" }, plates(m, 2, 3, 35)), VStack({ spacing: 8, width: 72 }, drink(200, 35, true), go(ctx, "foto", "camera", "", 35))));
    if (f === "large") return root(hero(ctx, s), Spacer({ minLength: 8 }), VStack({ spacing: 8, margin: OUT }, tabs(m), plates(m, 3, 3, 40), foot(ctx)));
    const recent = h => VStack({ align: "leading", spacing: 10, ...LEFT }, t("Son 7 gün", 17, "semibold"), week(ctx, h));
    if (f === "extraLarge") return root(hero(ctx, s), Spacer({ minLength: 12 }), VStack({ spacing: 8, margin: { horizontal: -4 } }, tabs(m), plates(m, 4, 3, 40), foot(ctx)), Spacer({ minLength: 16 }), recent(64));
    return ZStack({ containerBackground: { linear: [GROUND, GROUND] }, tint: LEAF, color: INK, design: "rounded", padding: 4, ...FULL }, HStack({ spacing: 32, ...FULL },
      VStack({ align: "leading", spacing: 0, ...FULL }, hero(ctx, s, 84, 112), Spacer({ minLength: 16 }), recent(120)),
      VStack({ spacing: 8, ...FULL }, tabs(m), plates(m, 4, 3, 48), foot(ctx, 44))));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, t(num(sums(ctx).kcal), 17, "semibold", { minScale: 0.6 }), t("kcal", 13, "regular")),
    rectangular: ctx => { const s = sums(ctx); return VStack({ align: "leading", spacing: 0, ...LEFT }, t("Bugün buradan", 15, "semibold"), t(num(s.kcal) + " kcal", 15, "regular"), t(num(s.ml) + " ml su", 15, "regular")); },
    inline: ctx => { const s = sums(ctx); return Text(num(s.kcal) + " kcal, " + num(s.ml) + " ml"); },
  },
  control: ctx => ({ title: "Su ekle", value: num(sums(ctx).ml) + " ml", icon: "drop", action: "drink", args: { ml: 200 } }),
};
