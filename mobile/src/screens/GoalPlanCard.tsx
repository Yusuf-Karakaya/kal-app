// Tarihli hedef planı: kilo + süre -> günlük kalori, protein, diyet planı porsiyonları
import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import {
  Data, PLAN_LENGTHS, PLAN_RULES, PLAN_STATE_TEXT, addDays, addWalks, endPlan, fmt, fmt1, hasWalks, keyToDate, planPreviewText,
  planStatus, plannedWeight, previewPlan, setWeight, startPlan, todayKey, updatePlanGoals, walkKcal,
} from '../data';
import { Btn, Card, Input, styles as ui, useTheme } from '../ui';

const num = (s: string) => Number(s.replace(',', '.'));
const day = (k: string) => keyToDate(k).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
const r1 = (n: number) => Math.round(n * 10) / 10;

export default function GoalPlanCard({ data, commit }: { data: Data; commit: (d: Data, msg?: string) => void }) {
  return data.target ? <ActivePlan data={data} commit={commit} /> : <NewPlan data={data} commit={commit} />;
}

function Note({ tone = '', children }: { tone?: '' | 'good' | 'warn'; children: React.ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ borderRadius: 10, padding: 10, backgroundColor: tone === 'good' ? c.leafSoft : c.sunk, borderWidth: 1, borderColor: tone === 'warn' ? c.over : 'transparent' }}>
      <Text style={{ color: c.text, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

function Stats({ items }: { items: [string, string][] }) {
  const c = useTheme();
  return (
    <View style={ui.row}>
      {items.map(([v, l]) => (
        <View key={l} style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ color: c.text, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'center' }}>{v}</Text>
          <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>{l}</Text>
        </View>
      ))}
    </View>
  );
}

function NewPlan({ data, commit }: { data: Data; commit: (d: Data, msg?: string) => void }) {
  const c = useTheme();
  const [now, setNow] = useState(fmt1(data.profile.weight));
  const [target, setTarget] = useState('');
  const [days, setDays] = useState(61);
  const muted = { color: c.muted, fontSize: 13, lineHeight: 19 } as const;

  const preview = () => {
    if (!target) return <Text style={muted}>Hedefini yaz; günlük kalori, protein ve beklenen hızı hemen hesaplayayım.</Text>;
    const n = num(now), t = num(target);
    if (!(n >= 30 && n <= 300) || !(t >= 30)) return <Text style={muted}>Kiloları 30–300 kg arasında yaz.</Text>;
    if (n - t < 0.5) return <Text style={muted}>Hedef kilo şimdiki kilondan düşük olmalı. Kilo almak için Ayarlar → Amaç bölümünü kullan.</Text>;
    const d = n !== data.profile.weight ? setWeight(data, todayKey(), n) : data;
    const first = previewPlan(d, r1(n - t), days);
    const kg = typeof first === 'string' ? 0 : r1(first.from - t);
    const v = typeof first === 'string' ? first : previewPlan(d, kg, days);
    if (typeof v === 'string') return <Note tone="warn">{v}</Note>;
    return (
      <>
        <Stats items={[[fmt(v.avgCal), 'kcal/gün haftalık ort.'], [`${fmt(v.goals.p)} g`, 'protein (antrenman günü daha fazla)'], [`−${String(Math.round(v.weekly * 100) / 100).replace('.', ',')}`, 'kg/hafta']]} />
        <Note tone={v.level === 'capped' ? 'warn' : ''}>{planPreviewText(v)}</Note>
        <Text style={muted}>
          Harcaman {fmt(v.tdee)} kcal ({v.measured ? 'kayıtlarından ölçüldü' : 'profilinden hesaplandı'}), açık {fmt(v.deficit)} kcal. Dinlenme günü {fmt(v.goals.cal)} kcal, antrenman günleri daha yüksek.
        </Text>
        <Btn label="Planı başlat" onPress={() => commit(startPlan(d, kg, days), 'Plan başladı; hedeflerin ve diyet planın ayarlandı')} />
      </>
    );
  };

  return (
    <Card title="Hedef planı">
      <Text style={muted}>Ulaşmak istediğin kiloyu ve süreyi seç. Kalori ve protein hedefin, diyet planındaki porsiyonlar ve alışveriş listesi buna göre ayarlanır.</Text>
      <View style={ui.row}>
        <View style={{ flex: 1 }}>
          <Text style={[ui.label, { color: c.muted }]}>Şu anki kilon (kg)</Text>
          <Input value={now} onChangeText={setNow} keyboardType="decimal-pad" accessibilityLabel="Şu anki kilon" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[ui.label, { color: c.muted }]}>Hedef kilo (kg)</Text>
          <Input value={target} onChangeText={setTarget} keyboardType="decimal-pad" accessibilityLabel="Hedef kilo" />
        </View>
      </View>
      <Text style={[ui.label, { color: c.muted }]}>Süre</Text>
      <View style={ui.chips}>
        {PLAN_LENGTHS.map((x) => <Btn key={x.days} kind={x.days === days ? 'primary' : 'ghost'} label={x.label} onPress={() => setDays(x.days)} />)}
      </View>
      {preview()}
    </Card>
  );
}

function ActivePlan({ data, commit }: { data: Data; commit: (d: Data, msg?: string) => void }) {
  const c = useTheme();
  const [open, setOpen] = useState(false);
  const t = data.target!;
  const s = planStatus(data)!;
  const [tone, msg] = PLAN_STATE_TEXT[s.state];
  const fin = s.state === 'finished';
  const ratio = Math.max(0, Math.min(1, (t.from - (s.now ?? s.expected)) / (t.from - t.to)));
  const in7 = addDays(todayKey(), 7);
  const next = in7 > t.end ? t.end : in7;
  const muted = { color: c.muted, fontSize: 13, lineHeight: 19 } as const;
  const end = () => commit(endPlan(data, true), fin ? 'Kilo koruma kalorisine geçildi' : 'Plan bitti');
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={[ui.cardTitle, { color: c.text }]}>Hedef planı</Text>
        <Text style={{ color: c.muted }}>{fin ? 'bitti' : `${Math.min(s.day + 1, s.total)}. gün / ${s.total}`}</Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: c.muted }}>{fmt1(t.from)} kg</Text>
        {s.now != null && <Text style={{ color: c.text, fontWeight: '700' }}>şimdi ~{fmt1(s.now)} kg</Text>}
        <Text style={{ color: c.muted }}>{fmt1(t.to)} kg</Text>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.line, overflow: 'hidden' }}>
        <View style={{ height: '100%', width: `${ratio * 100}%`, backgroundColor: c.leaf, borderRadius: 4 }} />
      </View>
      <Note tone={tone}>{msg}</Note>
      {!fin && <Stats items={[[`${fmt(s.low)}–${fmt(s.high)}`, 'kcal: dinlenme – yoğun gün'], [`${fmt(data.goals.p)} g`, 'protein (antrenmanda +)'], [fmt1(plannedWeight(t, next)), `kg, ${day(next)} beklenen`]]} />}
      {!fin && t.wish < t.to - 0.1 && <Text style={muted}>Güvenli tempoyla bu sürede {fmt1(t.to)} kg; {fmt1(t.wish)} kg için bitince yeni plan kur.</Text>}
      {s.suggest && (
        <>
          <Btn label={`Hedefi ${fmt(s.suggest.cal)} kcal yap (şu an ${fmt(data.goals.cal)})`} onPress={() => commit(updatePlanGoals(data), 'Hedefler güncellendi')} />
          <Text style={muted}>{s.measured ? 'Gerçek harcaman ve tartıların' : 'Profilin ve tartıların'} bunu gösteriyor. Dinlenme günü değeridir; antrenman günü artışı ayrıca eklenir.</Text>
        </>
      )}
      {!fin && !hasWalks(data) && (
        <>
          <Btn kind="ghost" label={`Haftada 4 gün 40 dk yürüyüş ekle (~${fmt(walkKcal(data.profile.weight))} kcal/gün)`} onPress={() => commit(addWalks(data), 'Yürüyüşler eklendi')} />
          <Text style={muted}>Bacağı kalınlaştırmaz, toparlanmayı bozmaz. Yaktığı, hedefe eklenmez, doğrudan açığa yazılır.</Text>
        </>
      )}
      <Btn kind="ghost" label={open ? 'Kuralları gizle' : 'Fit ve kaslı kalmak için'} onPress={() => setOpen(!open)} />
      {open && PLAN_RULES.map((r) => <Text key={r} style={{ color: c.text, fontSize: 14, lineHeight: 20 }}>• {r}</Text>)}
      {fin ? <Btn label="Kilo koruma kalorisine geç" onPress={end} /> : (
        <Btn kind="danger" label="Planı bitir" onPress={() => Alert.alert('Plan bitsin mi?', 'Kalori hedefin kilo koruma değerine döner.', [
          { text: 'Vazgeç', style: 'cancel' }, { text: 'Planı bitir', style: 'destructive', onPress: end },
        ])} />
      )}
    </Card>
  );
}
