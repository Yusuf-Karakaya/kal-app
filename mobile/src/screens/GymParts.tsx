// Salon programının Antrenman ekranındaki parçaları: dönem kartı, seans seçimi, kilo/tekrar satırı
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import {
  Data, Exercise, GYM_WEEKS, GYM_WHY, GymSlot, TENDON_RULE, TENDON_SOURCES, TENDON_VIDEOS, TENDON_WHY, dayMinutes, focusOn, gymDaysOf, gymPhase, gymSlotOf, isGymShort, keyToDate, liftProgress, logLift,
  nextGymSession, programFor, setGymShort, setGymSlot, startGym, suggestLift, swapExercise, tendonWeek, todayKey, toggleGymDay,
} from '../data';
import { Btn, Card, Input, Segmented, styles as ui, useTheme } from '../ui';

type Props = { data: Data; commit: (d: Data, msg?: string) => void; k: string };
const SHORT = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
const kgT = (x: number) => (Math.round(x * 100) / 100).toLocaleString('tr-TR');

export function GymPhaseCard({ data, commit, k }: Props) {
  const c = useTheme();
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState(false);
  if (focusOn(data, k) !== 'gym') return null;
  const ten = tendonWeek(data, k);
  const ph = gymPhase(data, k);
  const days = gymDaysOf(data);
  const before = !!data.gymStart && data.gymStart > k;
  const top = liftProgress(data).slice(0, 5);
  return (
    <Card title={before ? `Isınma günleri · 1. hafta ${keyToDate(data.gymStart!).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}` : `${ph.week}. hafta: ${ph.name.toLocaleLowerCase('tr-TR')}`}>
      {!before && (
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {Array.from({ length: GYM_WEEKS }, (_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, opacity: i + 1 < ph.week ? 0.45 : 1, backgroundColor: i + 1 <= ph.week ? c.leaf : c.line }} />)}
        </View>
      )}
      <Text style={{ color: c.text, lineHeight: 21 }}>{ph.text} <Text style={{ fontWeight: '700' }}>{ph.rir}.</Text></Text>
      {ten.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 10 }} accessibilityLabel="Haftanın tendon setleri">
          {ten.map((t) => (
            <View key={t.id} style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: c.muted, fontSize: 12 }}>{t.label}</Text>
                <Text style={{ color: c.text, fontSize: 12, fontWeight: '700' }}>{t.done}/{t.total}</Text>
              </View>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: c.line, overflow: 'hidden' }}><View style={{ height: '100%', width: `${Math.min(1, t.done / t.total) * 100}%`, backgroundColor: c.leaf }} /></View>
            </View>
          ))}
        </View>
      )}
      <Btn kind="ghost" label={open ? 'Kapat' : 'Salon günleri ve program'} onPress={() => setOpen(!open)} />
      {open && (
        <>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {SHORT.map((n, i) => {
              const on = days.includes(i);
              return (
                <Pressable key={n} onPress={() => { const d = toggleGymDay(data, i); if (d !== data) commit(d, 'Salon günleri güncellendi'); }} accessibilityState={{ selected: on }}
                  style={{ flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderColor: on ? c.leaf : c.line, backgroundColor: on ? c.leafSoft : c.card }}>
                  <Text style={{ color: on ? c.leaf : c.muted, fontWeight: '700' }}>{n}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={{ color: c.muted, fontSize: 12 }}>Haftada 2–4 gün seç; arada en az bir gün boşluk bırak.</Text>
          {GYM_WHY.map((x) => <Text key={x} style={{ color: c.text, fontSize: 13, lineHeight: 19 }}>• {x}</Text>)}
          {top.length > 0 && <Text style={{ color: c.text, fontWeight: '700', marginTop: 6 }}>Kuvvetin nasıl gidiyor</Text>}
          {top.map((x) => <Text key={x.n} style={{ color: c.text, fontSize: 13 }}>{x.n}: {kgT(x.from.kg)}×{x.from.r} → {kgT(x.to.kg)}×{x.to.r} ({x.pct > 0 ? '+' : ''}{x.pct}%)</Text>)}
          <Btn kind="ghost" label="Programı 1. haftadan başlat" onPress={() => commit(startGym(data, todayKey(), true), 'Program yeniden başladı')} />
        </>
      )}
      <Btn kind="ghost" label={why ? 'Kapat' : 'Tendon çalışması: neden böyle'} onPress={() => setWhy(!why)} />
      {why && (
        <>
          <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>{TENDON_RULE}</Text>
          {TENDON_WHY.map((x) => <Text key={x} style={{ color: c.text, fontSize: 13, lineHeight: 19 }}>• {x}</Text>)}
          <Text style={{ color: c.text, fontWeight: '700', marginTop: 6 }}>Videolardan alınanlar</Text>
          {TENDON_VIDEOS.map((x) => <Text key={x.u} style={{ color: c.text, fontSize: 13, lineHeight: 19 }}>• <Text style={{ color: c.leaf, textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => Linking.openURL(x.u)}>{x.t}</Text>: {x.use}</Text>)}
          <Text style={{ color: c.text, fontWeight: '700', marginTop: 6 }}>Araştırmalar</Text>
          {TENDON_SOURCES.map((x) => <Text key={x.u} style={{ color: c.leaf, fontSize: 13, lineHeight: 22, textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => Linking.openURL(x.u)}>{x.t}</Text>)}
        </>
      )}
    </Card>
  );
}

export function GymSlotPicker({ data, commit, k }: Props) {
  const c = useTheme();
  if (focusOn(data, k) !== 'gym') return null;
  const slot = gymSlotOf(data, k);
  const cur = slot === 'off' ? 'off' : slot.startsWith('h') ? 'home' : slot;
  const pick = (v: string) => {
    const next = (v === 'home' ? 'h' + (slot === 'off' ? nextGymSession(data, k) : slot.slice(-1)) : v) as GymSlot;
    if (next !== slot) commit(setGymSlot(data, k, next), v === 'off' ? 'Salon yok; haftanın kalanı düzenlendi' : v === 'home' ? 'Evde kettlebell sürümü' : `Salon ${v} seçildi`);
  };
  const mins = (v: boolean) => dayMinutes(programFor(k, setGymShort(data, k, v)));
  return (
    <View style={{ gap: 8 }}>
      <Segmented options={[['A', 'A'], ['B', 'B'], ['C', 'C'], ['home', 'Evde'], ['off', 'Yok']].map(([value, label]) => ({ value, label }))} value={cur as string} onChange={pick} />
      {cur !== 'off' && cur !== 'home' && (
        <Segmented options={[{ value: 0, label: `Tam, ~${mins(false)} dk` }, { value: 1, label: `Kısa, ~${mins(true)} dk` }]} value={isGymShort(data, k) ? 1 : 0} onChange={(v) => commit(setGymShort(data, k, v === 1))} />
      )}
      {cur !== 'off' && cur !== 'home' && isGymShort(data, k) && data.gymShort?.[k] == null && <Text style={{ color: c.muted, fontSize: 12 }}>Ofis günü olduğu için kısa sürüm seçildi.</Text>}
    </View>
  );
}

export function LiftRow({ data, commit, k, x, ek }: Props & { x: Exercise; ek: string }) {
  const c = useTheme();
  const g = suggestLift(data, x.n, x.lift!, k);
  const e = data.lifts?.[k]?.[ek];
  const kg0 = e ? e.kg : g.kg, r0 = e ? e.r : g.r;
  const [kg, setKg] = useState('');
  const [r, setR] = useState('');
  useEffect(() => { setKg(kg0 == null ? '' : kgT(kg0)); setR(String(r0)); }, [kg0, r0, x.n, k]);
  const num = (t: string) => Number(t.trim().replace(',', '.'));
  const save = () => { if (kg.trim() === '') { if (e) commit(logLift(data, k, ek, null)); } else if (num(kg) >= 0 && num(r) >= 1 && (num(kg) !== e?.kg || num(r) !== e?.r)) commit(logLift(data, k, ek, { n: x.n, kg: num(kg), r: num(r) })); };
  const box = { width: 72, textAlign: 'center' as const, fontWeight: '700' as const };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 8 }}>
      <View><Text style={{ color: c.muted, fontSize: 12 }}>{x.lift!.bw ? 'Ek kg' : 'Kilo'}</Text><Input value={kg} onChangeText={setKg} onBlur={save} placeholder="kg" keyboardType="decimal-pad" style={box} selectTextOnFocus /></View>
      <View><Text style={{ color: c.muted, fontSize: 12 }}>Tekrar</Text><Input value={r} onChangeText={setR} onBlur={save} keyboardType="number-pad" style={box} selectTextOnFocus /></View>
      <Text style={{ flex: 1, color: c.muted, fontSize: 12, lineHeight: 17 }}>{g.text}</Text>
    </View>
  );
}

export function AltPicker({ data, commit, x }: { data: Data; commit: Props['commit']; x: Exercise }) {
  const c = useTheme();
  if (!x.alt?.length) return null;
  const base = x.base ?? x.n;
  return (
    <View style={{ gap: 6, marginTop: 8 }}>
      <Text style={{ color: c.muted, fontSize: 12 }}>Makine doluysa ya da rahat değilse:</Text>
      <View style={ui.chips}>{[base, ...x.alt.map((a) => a.n)].map((n) => <Btn key={n} kind={n === x.n ? 'primary' : 'ghost'} label={n} onPress={() => commit(swapExercise(data, base, n), `Artık ${n}`)} />)}</View>
    </View>
  );
}
