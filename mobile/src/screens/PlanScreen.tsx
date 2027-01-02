// Haftalık diyet planı: gün planı ("yedim" → günlüğe ekler), pazar hazırlığı, alışveriş listesi, haftalık özet
import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import {
  EASY_DISHES, EASY_RULES, easyPrep, isEasyMenu, setMenu, shoppingText,
  DIET_RULES, Data, FISH_MIN, addShopCustom, copyShopCustomFromLastWeek, customShop, removeShopCustom, toggleShopCustom, LUNCH_LABEL, LUNCH_SHORT, LunchMode, OFFICE_RULES, OUT_MENUS, OUT_RULES, lunchModeOf, outPickOf, setLunchMode, setOutPick, PLAN_DAY_LABEL, PLAN_FOODS, PREP_STEPS, PlanDayKind, STORAGE_RULES, SUPPLEMENTS,
  WEEKDAYS, addDays, amountText, clearShop, fmt, fmt1, keyToDate, macroOf, planActive, goalsOn, planDayKind, planDayMeals, planDayTotal, planEaten,
  planEatenTotal, planOf, planWeekSummary, prepSummary, shoppingList, suppTaken, suppPlan, suppOn, setSuppOn, takeSupps, todayKey, toggleOffice, togglePlanMeal,
  toggleShopItem, toggleSupp, weekStart, weekdayOf,
} from '../data';
import { Btn, Card, Input, Segmented, useTheme } from '../ui';

type Section = 'gun' | 'hazirlik' | 'liste' | 'hafta';
const SECTIONS: { value: Section; label: string }[] = [
  { value: 'gun', label: 'Gün' }, { value: 'hazirlik', label: 'Hazırlık' }, { value: 'liste', label: 'Alışveriş' }, { value: 'hafta', label: 'Hafta' },
];
const SHORT = ['PZT', 'SAL', 'ÇAR', 'PER', 'CUM', 'CMT', 'PAZ'];
const KIND_ICON: Record<PlanDayKind, string> = { kb: '🏋️', basket: '🏀', rest: '🚶' };

function Check({ on, disabled, onPress, label }: { on: boolean; disabled?: boolean; onPress: () => void; label: string }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on, disabled }}
      accessibilityLabel={label}
      style={[s.check, { borderColor: on ? c.leaf : c.line, backgroundColor: on ? c.leaf : c.card, opacity: disabled ? 0.4 : 1 }]}
    >
      {on ? <Text style={{ color: c.onAccent, fontWeight: '800' }}>✓</Text> : null}
    </Pressable>
  );
}

function Bullets({ items }: { items: string[] }) {
  const c = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {items.map((t) => (
        <View key={t} style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={{ color: c.leaf }}>•</Text>
          <Text style={{ color: c.text, flex: 1 }}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

function Row({ left, right, sub, strike }: { left: string; right: string; sub?: string; strike?: boolean }) {
  const c = useTheme();
  return (
    <View style={[s.row, { borderColor: c.line }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: strike ? c.muted : c.text, textDecorationLine: strike ? 'line-through' : 'none' }}>{left}</Text>
        {sub ? <Text style={{ color: c.muted, fontSize: 12 }}>{sub}</Text> : null}
      </View>
      <Text style={{ color: c.muted, fontVariant: ['tabular-nums'] }}>{right}</Text>
    </View>
  );
}

export default function PlanScreen({ data, commit }: { data: Data; commit: (d: Data, msg?: string) => void }) {
  const c = useTheme();
  const tk = todayKey();
  const [key, setKey] = useState(tk);
  const [sec, setSec] = useState<Section>('gun');
  const ws = weekStart(key);
  const we = addDays(ws, 6);
  const w = planWeekSummary(data, key);
  const df = (k: string, o: Intl.DateTimeFormatOptions) => keyToDate(k).toLocaleDateString('tr-TR', o);

  return (
    <View style={{ gap: 12 }}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: c.text }]}>Haftalık plan</Text>
          <Text style={{ color: c.muted, fontSize: 13 }}>Plan ort. ~{fmt(w.avg)} kcal/gün · harcama {fmt(w.tdee)} kcal</Text>
        </View>
        <View style={s.week}>
          <Pressable onPress={() => setKey(addDays(key, -7))} style={[s.nav, { borderColor: c.line, backgroundColor: c.card }]} accessibilityLabel="Önceki hafta">
            <Text style={{ color: c.text, fontSize: 18 }}>‹</Text>
          </Pressable>
          <Text style={{ color: c.text, fontWeight: '700', textAlign: 'center' }}>{df(ws, { day: 'numeric' })}–{df(we, { day: 'numeric', month: 'short' })}</Text>
          <Pressable onPress={() => setKey(addDays(key, 7))} style={[s.nav, { borderColor: c.line, backgroundColor: c.card }]} accessibilityLabel="Sonraki hafta">
            <Text style={{ color: c.text, fontSize: 18 }}>›</Text>
          </Pressable>
        </View>
      </View>
      <Segmented options={SECTIONS} value={sec} onChange={setSec} />
      {(sec === 'gun' || sec === 'hazirlik') && (
        <Segmented options={[{ value: 'easy' as const, label: 'Kolay menü' }, { value: 'classic' as const, label: 'Çeşitli menü' }]} value={isEasyMenu(data) ? 'easy' : 'classic'}
          onChange={(v) => commit(setMenu(data, v), v === 'easy' ? 'Kolay menüye geçildi' : 'Çeşitli menüye geçildi')} />
      )}
      {sec === 'gun' && <DayView data={data} commit={commit} k={key} setKey={setKey} />}
      {sec === 'hazirlik' && (isEasyMenu(data) ? <EasyPrepView data={data} /> : <PrepView data={data} />)}
      {sec === 'liste' && <ShopView data={data} commit={commit} k={key} next={ws === weekStart(tk) ? () => setKey(addDays(ws, 7)) : undefined} />}
      {sec === 'hafta' && <WeekView data={data} k={key} open={(k) => { setKey(k); setSec('gun'); }} />}
    </View>
  );
}

function DayView({ data, commit, k, setKey }: { data: Data; commit: (d: Data, msg?: string) => void; k: string; setKey: (k: string) => void }) {
  const c = useTheme();
  const tk = todayKey();
  const ws = weekStart(k);
  const i = weekdayOf(k);
  const office = planOf(data).office;
  const meals = planDayMeals(data, k);
  const tot = planDayTotal(data, k);
  const eaten = planEatenTotal(data, k);
  const future = k > tk;
  const kind = planDayKind(data, k);
  const supSabah = (suppPlan(data, k).find((g) => g.slot === 'sabah')?.items ?? []).map((x) => x.name).join(', ');
  return (
    <>
      <View style={s.rail}>
        {WEEKDAYS.map((_, j) => {
          const key = addDays(ws, j);
          const sel = key === k;
          return (
            <Pressable key={key} onPress={() => setKey(key)} style={[s.day, { borderColor: sel ? c.text : c.line, backgroundColor: sel ? c.text : c.card }]}>
              <Text style={{ color: sel ? c.bg : c.text, fontWeight: '800', fontSize: 12 }}>{SHORT[j]}</Text>
              <Text style={{ color: sel ? c.bg : c.muted, fontSize: 10 }}>{KIND_ICON[planDayKind(data, key)]} {LUNCH_SHORT[lunchModeOf(data, key)]}</Text>
              {key === tk ? <View style={[s.dot, { backgroundColor: c.over }]} /> : null}
            </Pressable>
          );
        })}
      </View>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '700', flex: 1 }}>{WEEKDAYS[i]} · {PLAN_DAY_LABEL[kind].toLocaleLowerCase('tr-TR')}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Check on={office[i]} label="Ofis günü"
              onPress={() => commit(toggleOffice(data, i), office[i] ? 'Ev günü: öğle kutudan' : 'Ofis günü: öğle yemekhanede')} />
            <Text style={{ color: c.muted, fontSize: 13 }}>Her hafta ofis</Text>
          </View>
        </View>
        <Text style={{ color: c.text, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
          {fmt(eaten.k)} <Text style={{ color: c.muted, fontSize: 16, fontWeight: '500' }}>/ {fmt(tot.k)} kcal</Text>
        </Text>
        <View style={[s.bar, { backgroundColor: c.sunk }]}><View style={{ width: `${Math.min(100, (eaten.k / tot.k) * 100)}%`, height: '100%', backgroundColor: c.leaf, borderRadius: 4 }} /></View>
        <Text style={{ color: c.muted }}>{fmt(tot.p)} g protein · {fmt(tot.c)} g karb · {fmt(tot.f)} g yağ · {fmt(tot.l)} g lif</Text>
        {planActive(data, k) && <Text style={{ color: c.muted, fontSize: 12 }}>Hedef planı: bu günün hedefi {fmt(goalsOn(data, k).cal)} kcal; porsiyonlar buna göre ayarlandı.</Text>}
        <Text style={{ color: c.muted, fontSize: 12 }}>{future ? 'Gelecek gün: o gün geldiğinde işaretleyebilirsin.' : 'Yediğin öğünü işaretle; Bugün sekmesine kendiliğinden eklenir.'}</Text>
      </Card>
      <Balance data={data} k={k} />
      {meals.map((m, j) => {
        const x = macroOf(m.items);
        const done = planEaten(data, k, j);
        return (
          <Card key={j} style={{ borderWidth: 1, borderColor: done ? c.leaf : m.extra ? c.line : 'transparent', borderStyle: m.extra ? 'dashed' : 'solid', backgroundColor: done ? c.leafSoft : c.card }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.muted, fontSize: 12 }}>{m.t}</Text>
                <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>{m.name}</Text>
              </View>
              <Check on={done} disabled={future} label={`${m.name} yendi`}
                onPress={() => commit(togglePlanMeal(data, k, j), done ? 'Öğün günlükten çıkarıldı' : 'Öğün günlüğe eklendi')} />
            </View>
            {j === 1 && <LunchPicker data={data} commit={commit} k={k} />}
            <View>
              {m.items.map(([id, g]) => <Row key={id} left={PLAN_FOODS[id].n} right={amountText(id, g)} />)}
            </View>
            <Text style={{ color: c.muted, fontSize: 12 }}>
              {fmt(x.k)} kcal · P {fmt(x.p)} · K {fmt(x.c)} · Y {fmt(x.f)} · Lif {fmt(x.l)}{m.sup && supSabah ? ` · + ${supSabah}` : ''}
            </Text>
            {m.store || m.note ? <Text style={{ color: c.muted, fontSize: 12 }}>{m.store ? `📦 ${m.store}` : '💡'}{m.note ? ` ${m.store ? '· ' : ''}${m.note}` : ''}</Text> : null}
            {m.box && EASY_DISHES[m.box] ? <Recipe title="Tarif" steps={EASY_DISHES[m.box].steps} /> : null}
          </Card>
        );
      })}
      {lunchModeOf(data, k) === 'office' ? <Card title="Yemekhane tabak kuralı"><Bullets items={OFFICE_RULES} /></Card> : null}
      {lunchModeOf(data, k) === 'out' ? <Card title="Dışarıda yerken"><Bullets items={OUT_RULES} /></Card> : null}
      <Card title="Takviyeler">
        {suppPlan(data, k).map((g) => (
          <View key={g.slot}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36, marginTop: 6 }}>
              <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700' }}>{g.title}</Text>
              {g.items.length > 1 && !g.done && !future && <Btn kind="ghost" label="Hepsini aldım" onPress={() => commit(takeSupps(data, k, g.items.map((x) => x.id)), 'Takviyeler işaretlendi')} />}
            </View>
            {g.items.map((sp) => (
              <View key={sp.id} style={[s.row, { borderColor: c.line }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.text, fontWeight: '700' }}>{sp.name}</Text>
                  <Text style={{ color: c.muted, fontSize: 12 }}>{sp.when}</Text>
                </View>
                <Check on={suppTaken(data, k, sp.id)} disabled={future} label={sp.name} onPress={() => commit(toggleSupp(data, k, sp.id))} />
              </View>
            ))}
          </View>
        ))}
        <SuppNotes data={data} commit={commit} />
      </Card>
    </>
  );
}

const LUNCH_OPTS: { value: LunchMode; label: string }[] = (['box', 'office', 'out'] as LunchMode[]).map((v) => ({ value: v, label: LUNCH_LABEL[v] }));

/** Öğle yemeği nerede: o gün için kutu / yemekhane / dışarıda; dışarıdaysa menü seçimi */
function LunchPicker({ data, commit, k }: { data: Data; commit: (d: Data, msg?: string) => void; k: string }) {
  const c = useTheme();
  const lm = lunchModeOf(data, k);
  const pick = outPickOf(data, k);
  return (
    <View style={{ gap: 6 }}>
      <Segmented options={LUNCH_OPTS} value={lm} onChange={(v) => commit(setLunchMode(data, k, v), `Öğle: ${LUNCH_LABEL[v].toLocaleLowerCase('tr-TR')}`)} />
      {lm === 'out' && OUT_MENUS.map((o, n) => {
        const x = macroOf(o.items);
        const on = n === pick;
        return (
          <Pressable key={o.name} onPress={() => commit(setOutPick(data, k, n))} accessibilityRole="radio" accessibilityState={{ checked: on }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, padding: 9, borderColor: on ? c.leaf : c.line, backgroundColor: on ? c.leafSoft : c.sunk }}>
            <Text style={{ flex: 1, color: c.text, fontWeight: on ? '700' : '400' }}>{o.name}</Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>{fmt(x.k)} kcal · P {fmt(x.p)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Hangi takviyeler kullanılıyor ve kısa notları */
function SuppNotes({ data, commit }: { data: Data; commit: (d: Data, msg?: string) => void }) {
  const c = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 10, marginTop: 8 }}>
      <Btn kind="ghost" label={open ? 'Kapat' : 'Kullandıklarımı seç ve notlar'} onPress={() => setOpen(!open)} />
      {open && SUPPLEMENTS.map((sp) => (
        <View key={sp.id} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: '700' }}>{sp.name}</Text>
            <Text style={{ color: c.muted, fontSize: 12, lineHeight: 17 }}>{sp.when}. {sp.why}</Text>
          </View>
          {!sp.inPlan && <Check on={suppOn(data, sp.id)} label={`${sp.name} kullanıyorum`} onPress={() => commit(setSuppOn(data, sp.id, !suppOn(data, sp.id)), 'Takviye listesi güncellendi')} />}
        </View>
      ))}
    </View>
  );
}

function Recipe({ title, sub, steps }: { title: string; sub?: string; steps: string[] }) {
  const c = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, color: sub ? c.text : c.leaf, fontWeight: '600' }}>{title}</Text>
        {sub ? <Text style={{ color: c.muted, fontSize: 12 }}>{sub}</Text> : null}
        <Text style={{ color: c.leaf }}>{open ? '⌃' : '⌄'}</Text>
      </Pressable>
      {open && <Steps steps={steps} />}
    </View>
  );
}
function Steps({ steps }: { steps: string[] }) {
  const c = useTheme();
  return <View style={{ gap: 6 }}>{steps.map((x, i) => <Text key={x} style={{ color: c.text, lineHeight: 20 }}>{i + 1}. {x}</Text>)}</View>;
}

/** Kolay menü: iki kısa pişirme ve yerken hazırlananlar */
function EasyPrepView({ data }: { data: Data }) {
  const c = useTheme();
  const p = easyPrep(data);
  return (
    <>
      {p.sessions.map((x) => (
        <Card key={x.day} title={`${x.title} pişirmesi · ~${x.min} dk`}>
          {x.dishes.map((d) => (
            <View key={d.id} style={{ gap: 6 }}>
              <Text style={{ color: c.text, fontWeight: '700', marginTop: 6 }}>{d.name}, {d.portions} porsiyon</Text>
              <View>{d.amounts.map((a) => <Row key={a.name} left={a.name} right={a.amount} />)}</View>
              <Steps steps={d.steps} />
            </View>
          ))}
          <Text style={{ color: c.muted, fontSize: 12 }}>{x.tip}</Text>
        </Card>
      ))}
      <Card title="Yerken hazırlananlar">{p.quick.map((q) => <Recipe key={q.id} title={q.name} sub={`${q.days.join(', ')} · ${q.min} dk`} steps={q.steps} />)}</Card>
      <Card title="İşi kolaylaştıranlar"><Bullets items={EASY_RULES} /></Card>
    </>
  );
}

function PrepView({ data }: { data: Data }) {
  const c = useTheme();
  const p = prepSummary(data);
  const stats: [number, string][] = [[p.boxes.length, 'kutu'], [p.freezer, 'dondurucuya'], [p.oats, 'gece yulafı'], [p.eggs, 'haşlanmış yumurta']];
  return (
    <>
      <Card title="Pazar hazırlığı">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
          {stats.map(([n, l]) => (
            <View key={l} style={{ width: '50%', alignItems: 'center' }}>
              <Text style={{ color: c.text, fontSize: 22, fontWeight: '800' }}>{n}</Text>
              <Text style={{ color: c.muted, fontSize: 12 }}>{l}</Text>
            </View>
          ))}
        </View>
        <Text style={{ color: c.muted, fontSize: 12 }}>Ofis günlerinde öğle yemekhanede; diğer tüm öğle ve akşamlar kutudan. Ofis günlerini Gün bölümünden değiştirirsen liste güncellenir.</Text>
      </Card>
      <Card title="Pişirilecekler (çiğ ağırlık)">
        <View>{p.cookList.map((x) => <Row key={x.name} left={x.name} right={x.amount} />)}</View>
      </Card>
      <Card title="Kutular">
        <View>{p.boxes.map((b, j) => <Row key={j} left={`${b.day} ${b.t}`} sub={b.name} right={b.store} />)}</View>
      </Card>
      <Card title="Akış">
        <View style={{ gap: 8 }}>
          {PREP_STEPS.map(([t, x]) => (
            <View key={t} style={{ flexDirection: 'row', gap: 10 }}>
              <Text style={{ color: c.text, fontWeight: '700', width: 72 }}>{t}</Text>
              <Text style={{ color: c.text, flex: 1 }}>{x}</Text>
            </View>
          ))}
        </View>
      </Card>
      <Card title="Saklama"><Bullets items={STORAGE_RULES} /></Card>
    </>
  );
}

function ShopView({ data, commit, k, next }: { data: Data; commit: (d: Data, msg?: string) => void; k: string; next?: () => void }) {
  const c = useTheme();
  const groups = shoppingList(data, k);
  const all = groups.flatMap((g) => g.items);
  const done = all.filter((x) => x.checked).length;
  return (
    <>
    <Card title={`Haftalık alışveriş listesi · ${done}/${all.length}`}>
      <Text style={{ color: c.muted, fontSize: 12 }}>Ev öğünleri, kutular ve ek öğünler için 7 günlük toplam (çiğ ağırlık). Yemekhane hariç. İşaretler bu hafta için saklanır.</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label="Listeyi paylaş" onPress={() => { Share.share({ message: shoppingText(data, k) }).catch(() => {}); }} />
        {next && <Btn kind="ghost" label="Gelecek hafta" onPress={next} />}
      </View>
      {groups.map((g) => (
        <View key={g.title}>
          <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginTop: 8 }}>{g.title}</Text>
          {g.items.map((it) => (
            <Pressable key={it.id} onPress={() => commit(toggleShopItem(data, k, it.id))} style={[s.row, { borderColor: c.line, gap: 10 }]}>
              <Check on={it.checked} label={it.name} onPress={() => commit(toggleShopItem(data, k, it.id))} />
              <Text style={{ flex: 1, color: it.checked ? c.muted : c.text, textDecorationLine: it.checked ? 'line-through' : 'none' }}>{it.name}</Text>
              <Text style={{ color: c.text, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{it.amount}</Text>
            </Pressable>
          ))}
        </View>
      ))}
      {done ? <Btn kind="ghost" label="İşaretleri temizle" onPress={() => commit(clearShop(data, k))} /> : null}
    </Card>
    <CustomShop data={data} commit={commit} k={k} />
    </>
  );
}

function Balance({ data, k }: { data: Data; k: string }) {
  const c = useTheme();
  const w = planWeekSummary(data, k);
  return (
    <Card title="Haftalık denge">
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ color: w.fish < FISH_MIN ? c.warn : c.leaf, fontSize: 22, fontWeight: '800' }}>{w.fish}</Text>
          <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>balık öğünü · hedef {w.fishCap} (en az {FISH_MIN})</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ color: c.text, fontSize: 22, fontWeight: '800' }}>{w.surplus > 0 ? '+' : ''}{fmt(w.surplus)}</Text>
          <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>kcal plan farkı (geçen günler)</Text>
        </View>
      </View>
      {w.messages.length ? <Bullets items={w.messages} />
        : <Text style={{ color: c.muted, fontSize: 12 }}>Hafta plana uygun gidiyor. Öğlen balık yer ya da plandan fazla yersen kalan günler kendiliğinden düzenlenir.</Text>}
    </Card>
  );
}

function CustomShop({ data, commit, k }: { data: Data; commit: (d: Data, msg?: string) => void; k: string }) {
  const c = useTheme();
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const list = customShop(data, k);
  const prev = customShop(data, addDays(weekStart(k), -7));
  const have = new Set(list.map((x) => x.name.toLocaleLowerCase('tr-TR')));
  const canCopy = prev.some((x) => !have.has(x.name.toLocaleLowerCase('tr-TR')));
  const add = () => {
    if (!name.trim()) return;
    commit(addShopCustom(data, k, name, qty));
    setName('');
    setQty('');
  };
  return (
    <Card title={`Kendi ürünlerim · ${list.filter((x) => x.done).length}/${list.length}`}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Input value={name} onChangeText={setName} placeholder="Ürün ekle" style={{ flex: 2 }} onSubmitEditing={add} returnKeyType="done" maxLength={60} />
        <Input value={qty} onChangeText={setQty} placeholder="Miktar" style={{ flex: 1 }} onSubmitEditing={add} maxLength={20} />
        <Btn label="Ekle" onPress={add} />
      </View>
      {list.length ? list.map((x) => (
        <View key={x.id} style={[s.row, { borderColor: c.line, gap: 10 }]}>
          <Check on={!!x.done} label={x.name} onPress={() => commit(toggleShopCustom(data, k, x.id))} />
          <Text style={{ flex: 1, color: x.done ? c.muted : c.text, textDecorationLine: x.done ? 'line-through' : 'none' }}>{x.name}</Text>
          {x.qty ? <Text style={{ color: c.text, fontWeight: '700' }}>{x.qty}</Text> : null}
          <Pressable hitSlop={10} onPress={() => commit(removeShopCustom(data, k, x.id))} accessibilityLabel={`${x.name} sil`}>
            <Text style={{ color: c.muted, fontSize: 16 }}>✕</Text>
          </Pressable>
        </View>
      )) : <Text style={{ color: c.muted, fontSize: 12 }}>Plan dışı ürünlerini buraya ekle; liste bu hafta için saklanır.</Text>}
      {canCopy ? <Btn kind="ghost" label={`Geçen haftanın ürünlerini ekle (${prev.length})`} onPress={() => commit(copyShopCustomFromLastWeek(data, k), 'Geçen haftanın ürünleri eklendi')} /> : null}
    </Card>
  );
}

function WeekView({ data, k, open }: { data: Data; k: string; open: (k: string) => void }) {
  const c = useTheme();
  const w = planWeekSummary(data, k);
  const stats: [string, string][] = [[fmt(w.avg), 'kcal ort.'], [fmt(w.tdee), 'tahmini harcama'], [fmt(w.deficit), 'günlük açık'], [fmt1(w.weeklyLoss), 'kg/hafta beklenen']];
  return (
    <>
      <Card title="Haftalık özet">
        <View style={[s.row, { borderColor: c.line }]}>
          {['Gün', 'Tür', 'kcal', 'P', 'Lif', '🐟'].map((h, j) => <Text key={h} style={[s.cell, j === 0 && { flex: 2 }, { color: c.muted, fontWeight: '700', fontSize: 12 }]}>{h}</Text>)}
        </View>
        {w.days.map((d) => (
          <Pressable key={d.key} onPress={() => open(d.key)} style={[s.row, { borderColor: c.line }]}>
            <Text style={[s.cell, { flex: 2, color: c.text }]}>{d.name}</Text>
            <Text style={[s.cell, { color: c.text }]}>{KIND_ICON[d.kind]} {LUNCH_SHORT[d.lunch]}</Text>
            <Text style={[s.cell, { color: c.text }]}>{fmt(d.k)}</Text>
            <Text style={[s.cell, { color: c.text }]}>{fmt(d.p)}</Text>
            <Text style={[s.cell, { color: c.text }]}>{fmt(d.l)}</Text>
            <Text style={[s.cell, { color: c.text }]}>{d.fish || ''}</Text>
          </Pressable>
        ))}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, marginTop: 6 }}>
          {stats.map(([n, l]) => (
            <View key={l} style={{ width: '50%', alignItems: 'center' }}>
              <Text style={{ color: c.text, fontSize: 20, fontWeight: '800' }}>{n}</Text>
              <Text style={{ color: c.muted, fontSize: 12 }}>{l}</Text>
            </View>
          ))}
        </View>
        <Text style={{ color: c.muted, fontSize: 12 }}>Satıra dokununca o günün planı açılır. Gün türü antrenman programından ve düzenli aktivitelerden gelir; harcama profilinden hesaplanır.</Text>
      </Card>
      <Balance data={data} k={k} />
      <Card title="Kurallar"><Bullets items={DIET_RULES} /></Card>
    </>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 24, fontWeight: '800' },
  week: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nav: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  rail: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 8, alignItems: 'center', gap: 2 },
  dot: { position: 'absolute', top: 4, right: 5, width: 6, height: 6, borderRadius: 3 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  check: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, gap: 8 },
  cell: { flex: 1, fontVariant: ['tabular-nums'] },
});
