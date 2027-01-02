import React, { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  ACTIVITY_TYPES, Activity, Data, FOCUS_LABEL, Focus, GYM_PROGRAMS, PROGRESSION_NOTES, activitiesOn, activityDone, activityKcal, activitySkipped,
  addDayActivity, addDays, burnedKcal, gymProgramOf, isDayActivity, removeDayActivity, setGymProgram,
  dayProgress, exKey, fmt, keyToDate, programFor, programWeek, resetWorkoutDay, todayKey, toggleActivity, toggleActivitySkip, toggleLiftSet, videoUrl,
  Exercise, GYM_NOTES, blockOrder, completeDay, exMeta, focusOn, holdPlan,
  weekProgress,
} from '../data';
import { GymOffer, startGymProgram } from './DayCard';
import { AltPicker, GymPhaseCard, GymSlotPicker, LiftRow } from './GymParts';
import HoldTimer, { HoldJob } from './HoldTimer';
import { Btn, Card, Input, Segmented, styles as ui, useTheme } from '../ui';

const ACT_DEFAULT_MIN: Record<Activity['type'], number> = { gym: 75, basketball: 90, football: 90, running: 40, cycling: 60, swimming: 45, walking: 40, other: 60 };
const GYM_OPTS: { value: 'A' | 'B' | 'free'; label: string }[] = [{ value: 'A', label: 'Salon A' }, { value: 'B', label: 'Salon B' }, { value: 'free', label: 'Serbest' }];

export interface RestTimer { end: number; total: number; label: string }
interface Props { data: Data; commit: (d: Data, msg?: string) => void; startTimer: (t: RestTimer | null) => void }

export default function WorkoutScreen({ data, commit, startTimer }: Props) {
  const c = useTheme();
  const tk = todayKey();
  const [key, setKey] = useState(tk);
  const [openTip, setOpenTip] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [addType, setAddType] = useState<Activity['type']>('gym');
  const [addMin, setAddMin] = useState('75');
  const [addGym, setAddGym] = useState<'A' | 'B' | 'free'>('A');
  const [job, setJob] = useState<HoldJob | null>(null);
  useEffect(() => setAdding(false), [key]);

  const kb = data.kbWeight ?? 12;
  const week = weekProgress(data, key);
  const p = programFor(key, data);
  const focus: Focus = data.programFocus ?? 'balanced';
  const changeFocus = (f: Focus) => {
    if (f === focus) return;
    if (f === 'gym') { startGymProgram(data, commit); return; }
    Alert.alert(
      f === 'upper' ? 'Üst vücut odaklı programa geçilsin mi?' : 'Dengeli programa dönülsün mü?',
      f === 'upper'
        ? 'Göğüs, sırt, omuz ve kollar haftada 12–22 sete çıkar; bacaklar 4–8 setle yalnızca korunur, büyümez. Önceki kayıtların silinmez.'
        : 'Bacak ve kalça çalışması yeniden artar. Önceki kayıtların silinmez.',
      [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Geç', onPress: () => commit({ ...data, programFocus: f }, `${FOCUS_LABEL[f]} programa geçildi`) }],
    );
  };
  const prog = dayProgress(data, key);
  const burn = burnedKcal(data, key);
  const sets = data.workouts?.[key] ?? {};

  const onSet = (ek: string, si: number, x: Exercise) => {
    const { rest, n: name, s: of } = x;
    const wasOn = !!sets[ek]?.[si];
    commit(toggleLiftSet(data, key, ek, si, x));
    if (!wasOn && rest && key === tk) startTimer({ end: Date.now() + rest * 1000, total: rest, label: `${name} · set ${si + 1}/${of}` });
  };

  const startHold = (ek: string) => {
    const [bi, ei] = ek.replace(/^(u|[gh][ABC]|gL)/, '').split('-').map(Number);
    const b = p.blocks![bi];
    startTimer(null);
    setJob({ k: key, ek, x: b.ex[ei], effort: b.effort });
  };

  return (
    <View style={{ gap: 14 }}>
      {job && <HoldTimer key={job.k + job.ek} job={job} data={data} commit={commit} onClose={() => setJob(null)} onNext={startHold} />}
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: c.text }]}>{focus === 'gym' ? 'Salon programı' : 'Kettlebell haftası'}</Text>
          <Text style={{ color: c.muted, fontSize: 13 }}>
            {focus === 'gym' ? '' : `Tek ${kb} kg kettlebell, `}bu hafta {week.sessions}/{week.planned} antrenman
            {week.activityPlanned ? ` · ${week.activityDone}/${week.activityPlanned} aktivite` : ''}
          </Text>
        </View>
        <View style={s.weekNav}>
          <Pressable onPress={() => setKey(addDays(key, -7))} style={[s.navBtn, { borderColor: c.line, backgroundColor: c.card }]} accessibilityLabel="Önceki hafta">
            <Text style={{ color: c.text, fontSize: 18 }}>‹</Text>
          </Pressable>
          <View style={{ alignItems: 'center', minWidth: 48 }}>
            <Text style={{ color: c.muted, fontSize: 10, letterSpacing: 1 }}>HAFTA</Text>
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{Math.round(week.ratio * 100)}%</Text>
          </View>
          <Pressable
            onPress={() => { const k = addDays(key, 7); const max = addDays(tk, 7); setKey(k > max ? max : k); }}
            disabled={addDays(week.monday, 7) > addDays(tk, 7)}
            style={[s.navBtn, { borderColor: c.line, backgroundColor: c.card, opacity: addDays(week.monday, 7) > addDays(tk, 7) ? 0.35 : 1 }]}
            accessibilityLabel="Sonraki hafta"
          >
            <Text style={{ color: c.text, fontSize: 18 }}>›</Text>
          </Pressable>
        </View>
      </View>

      <Segmented options={[{ value: 'gym' as Focus, label: 'Salon' }, { value: 'upper' as Focus, label: 'Evde, üst vücut' }, { value: 'balanced' as Focus, label: 'Evde, dengeli' }]} value={focus} onChange={changeFocus} />
      {focus !== 'gym' && !data.gymHide && <Card><GymOffer data={data} commit={commit} /></Card>}
      <GymPhaseCard data={data} commit={commit} k={key} />

      <View style={s.rail}>
        {programWeek(data, key).map((d, i) => {
          const k = addDays(week.monday, i);
          const dp = dayProgress(data, k);
          const on = k === key;
          return (
            <Pressable key={d.k} onPress={() => setKey(k)} style={[s.day, { borderColor: on ? c.text : c.line, backgroundColor: on ? c.text : c.card }]}
              accessibilityState={{ selected: on }}>
              {k === tk && <View style={[s.todayDot, { backgroundColor: c.warn }]} />}
              {activitiesOn(data, k).map((a) => (
                <Text key={a.id} style={[s.actBadge, { opacity: activityDone(data, k, a.id) ? 1 : 0.5 }]}>{ACTIVITY_TYPES[a.type].icon}</Text>
              ))}
              <Text style={{ color: on ? c.bg : c.text, fontWeight: '800', fontSize: 13 }}>{d.k}</Text>
              <Text style={{ color: on ? c.bg : c.muted, fontSize: 9 }}>{d.rest ? '—' : d.light ? 'hafif' : d.kp?.[0] === 'g' ? `salon ${d.kp[1]}` : d.kp?.[0] === 'h' ? 'evde' : `${dp.total} set`}</Text>
              <View style={[s.dayBar, { backgroundColor: c.line }]}>
                <View style={{ width: `${dp.ratio * 100}%`, height: '100%', backgroundColor: c.leaf }} />
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={s.dayHead}>
        <View style={{ flex: 1 }}>
          <Text style={[s.dayTitle, { color: c.text }]}>{p.name}</Text>
          <Text style={[s.focus, { color: c.muted, backgroundColor: c.sunk }]}>
            {p.focus.toLocaleUpperCase('tr-TR')} · {keyToDate(key).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}
          </Text>
          <Text style={{ color: c.muted, marginTop: 6 }}>{p.intro}</Text>
        </View>
        {!p.rest && (
          <View style={{ alignItems: 'center' }}>
            <ProgressRing ratio={prog.ratio} />
            <Text style={{ color: c.muted, fontSize: 11 }}>{prog.done}/{prog.total} set</Text>
            {burn > 0 && <Text style={{ color: c.warn, fontSize: 12, fontWeight: '700' }}>~{fmt(burn)} kcal</Text>}
          </View>
        )}
      </View>

      <GymSlotPicker data={data} commit={commit} k={key} />

      {activitiesOn(data, key).map((a) => {
        const ty = ACTIVITY_TYPES[a.type];
        const done = activityDone(data, key, a.id);
        const skipped = activitySkipped(data, key, a.id);
        const future = key > tk;
        const kcal = done ? activityKcal(data, key) : Math.round((ty.met * 3.5 * data.profile.weight) / 200 * a.minutes);
        return (
          <View key={a.id} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable
            disabled={future || skipped}
            onPress={() => {
              const next = toggleActivity(data, key, a.id);
              commit(next, activityDone(next, key, a.id) ? `${a.name} işaretlendi; program buna göre düzenlendi` : 'İşaret kaldırıldı');
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done, disabled: future }}
            style={[s.actCard, { flex: 1, borderColor: done ? c.leaf : c.line, borderStyle: done ? 'solid' : 'dashed', backgroundColor: done ? c.leafSoft : c.card, opacity: future || skipped ? 0.75 : 1 }]}
          >
            <View style={[s.actBox, { borderColor: done ? c.leaf : c.line, backgroundColor: done ? c.leaf : c.sunk }]}>
              <Text style={{ color: done ? c.card : 'transparent', fontWeight: '800' }}>✓</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: '700' }}>{ty.icon} {a.name}</Text>
              <Text style={{ color: c.muted, fontSize: 12 }}>
                {a.minutes} dk · {done ? `gittin, ~${fmt(kcal)} kcal yaktın`
                  : skipped ? (future ? 'gitmeyeceksin · program normal' : 'gitmedin · program normal')
                  : future ? 'planlı · o gün gelince işaretle' : `gittiysen işaretle (~${fmt(kcal)} kcal)`}
              </Text>
            </View>
          </Pressable>
          {isDayActivity(data, key, a.id) ? (
            <Btn kind="ghost" label="Sil" onPress={() => commit(removeDayActivity(data, key, a.id), 'Aktivite silindi')} />
          ) : !done && (
            <Btn kind="ghost" label={skipped ? 'Plana al' : future ? 'Gitmeyeceğim' : 'Gitmedim'}
              onPress={() => {
                const next = toggleActivitySkip(data, key, a.id);
                commit(next, activitySkipped(next, key, a.id) ? 'Bu hafta yok sayıldı; program normale döndü' : 'Plana geri alındı');
              }} />
          )}
          </View>
          {a.type === 'gym' && !skipped && focusOn(data, key) !== 'gym' && (() => {
            const gp = gymProgramOf(data, key, a.id);
            const prog = gp === 'free' ? null : GYM_PROGRAMS[gp];
            return (
              <Card style={{ borderWidth: 1, borderColor: c.line }}>
                <Segmented options={GYM_OPTS} value={gp} onChange={(v) => commit(setGymProgram(data, key, a.id, v))} />
                {prog ? (
                  <>
                    {prog.blocks.map(([t, list]) => (
                      <View key={t}>
                        <Text style={{ color: c.text, fontWeight: '700' }}>{t}</Text>
                        {list.map((x) => <Text key={x} style={{ color: c.text }}>• {x}</Text>)}
                      </View>
                    ))}
                    <Text style={{ color: c.muted, fontSize: 12 }}>{prog.note}</Text>
                  </>
                ) : <Text style={{ color: c.muted, fontSize: 12 }}>Kendi programını yaptın; kalori ve kas haritası süreye göre hesaplanır.</Text>}
              </Card>
            );
          })()}
          </View>
        );
      })}
      {!adding ? (
        <Btn kind="ghost" label="+ Bu güne aktivite ekle" onPress={() => { setAdding(true); setAddType('gym'); setAddMin('75'); setAddGym('A'); }} />
      ) : (
        <Card title="Bu güne aktivite ekle">
          <View style={ui.chips}>
            {(Object.keys(ACTIVITY_TYPES) as Activity['type'][]).map((t) => (
              <Btn key={t} kind={addType === t ? 'primary' : 'ghost'} label={`${ACTIVITY_TYPES[t].icon} ${ACTIVITY_TYPES[t].label}`}
                onPress={() => { setAddType(t); setAddMin(String(ACT_DEFAULT_MIN[t])); }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: c.muted }}>Süre (dk)</Text>
            <Input value={addMin} onChangeText={setAddMin} keyboardType="number-pad" style={{ width: 80 }} />
          </View>
          {addType === 'gym' && focusOn(data, key) !== 'gym' && <Segmented options={GYM_OPTS} value={addGym} onChange={setAddGym} />}
          <Text style={{ color: c.muted, fontSize: 12 }}>
            {key <= tk ? '"Gittim" olarak işaretlenir ve program buna göre düzenlenir.' : 'Gelecek gün: planlı eklenir, o gün gelince işaretlersin.'} Yalnızca bu güne eklenir; her hafta olacaksa Ayarlar → Düzenli aktiviteler.
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Ekle" style={{ flex: 1 }} onPress={() => {
              const label = ACTIVITY_TYPES[addType].label;
              commit(addDayActivity(data, key, addType, Number(addMin) || ACT_DEFAULT_MIN[addType], '', addType === 'gym' ? addGym : undefined),
                key <= tk ? `${label} eklendi ve işaretlendi` : `${label} o güne planlandı`);
              setAdding(false);
            }} />
            <Btn kind="ghost" label="Vazgeç" style={{ flex: 1 }} onPress={() => setAdding(false)} />
          </View>
        </Card>
      )}
      {(p.notes ?? []).map((n) => (
        <View key={n} style={[s.note, { backgroundColor: c.card, borderLeftColor: c.water }]}>
          <Text style={{ color: c.text, fontSize: 13, lineHeight: 19 }}>{n}</Text>
        </View>
      ))}
      {p.optional && <Text style={{ color: c.muted, fontSize: 12 }}>Programdaki antrenman bugün isteğe bağlı. Yaparsan 20–25 dakikada bitir.</Text>}

      {p.rest ? (
        <Card>
          <Text style={[ui.cardTitle, { color: c.text, textAlign: 'center' }]}>Bugün dinlen</Text>
          <Text style={{ color: c.muted, textAlign: 'center' }}>
            7–9 saat uyku · {fmt(data.goals.p)} g protein hedefin · {fmt(data.goals.water)} ml su
          </Text>
        </Card>
      ) : (
        blockOrder(p).map((bi) => ({ b: p.blocks![bi], bi })).map(({ b, bi }) => b.ex.every((x) => x.skip) ? null : (
          <View key={b.t} style={{ gap: 10 }}>
            <Text style={[s.blockT, { color: c.muted }]}>{b.t.toLocaleUpperCase('tr-TR')}</Text>
            {b.note ? <Text style={{ color: c.muted, fontSize: 13, lineHeight: 18 }}>{b.note}</Text> : null}
            {b.ex.map((x, ei) => {
              if (x.skip) return null;
              const ek = exKey(bi, ei, data, p);
              const arr = sets[ek] ?? [];
              const all = arr.filter(Boolean).length === x.s;
              const vid = videoUrl(x.n);
              return (
                <View key={ek} style={[s.ex, { backgroundColor: c.card, borderColor: all ? c.leaf : c.line }]}>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>{x.n}</Text>
                      <Text style={{ color: c.muted, fontSize: 12 }}>
                        <Text style={{ color: c.text, fontWeight: '700' }}>{exMeta(x)}</Text>{x.rest ? ` · ${x.rest} sn dinlenme` : ''}
                      </Text>
                    </View>
                    {vid ? (
                      <Pressable onPress={() => Linking.openURL(vid)} style={[s.mini, { borderColor: c.warn }]}>
                        <Text style={{ color: c.warn, fontSize: 12 }}>▶ Video</Text>
                      </Pressable>
                    ) : null}
                    <Pressable onPress={() => setOpenTip(openTip === ek ? null : ek)} style={[s.mini, { borderColor: c.line }]}>
                      <Text style={{ color: c.muted, fontSize: 12 }}>Form</Text>
                    </Pressable>
                  </View>
                  {openTip === ek && <><Text style={[s.tip, { backgroundColor: c.sunk, color: c.text }]}>{x.tip}</Text><AltPicker data={data} commit={commit} x={x} /></>}
                  {x.lift && <LiftRow data={data} commit={commit} k={key} x={x} ek={ek} />}
                  {x.hold && <Btn kind={all ? 'ghost' : 'primary'} style={{ marginTop: 10 }} onPress={() => startHold(ek)}
                    label={all ? 'Yeniden' : `▶ Başlat, ~${Math.max(1, Math.round(holdPlan(x, arr).reduce((a, q) => a + q.sec, 0) / 60))} dk`} />}
                  <View style={s.sets}>
                    {Array.from({ length: x.s }, (_, si) => {
                      const on = !!arr[si];
                      return (
                        <Pressable
                          key={si}
                          onPress={() => onSet(ek, si, x)}
                          accessibilityLabel={`Set ${si + 1}`}
                          accessibilityState={{ checked: on }}
                          style={[s.set, { borderColor: on ? c.leaf : c.line, borderStyle: on ? 'solid' : 'dashed', backgroundColor: on ? c.leafSoft : 'transparent' }]}
                        >
                          <Text style={{ color: on ? c.leaf : c.muted, fontWeight: '700' }}>{si + 1}</Text>
                        </Pressable>
                      );
                    })}
                    {!x.lift && !(x.met && !x.kg) && <Text style={{ marginLeft: 'auto', color: c.muted, fontSize: 12 }}>{x.kg ? `${kb} kg` : 'vücut ağırlığı'}</Text>}
                  </View>
                </View>
              );
            })}
          </View>
        ))
      )}

      {!p.rest && (p.blocks ?? []).some((bl) => bl.ex.some((x) => x.skip)) && (
        <Text style={{ color: c.muted, fontSize: 12 }}>
          Bugün atlanan: {(p.blocks ?? []).flatMap((bl) => bl.ex.filter((x) => x.skip).map((x) => x.n)).join(', ')}
        </Text>
      )}
      {!p.rest && key <= tk && prog.ratio < 1 && <Btn label="Hepsini yaptım" onPress={() => commit(completeDay(data, key), 'Antrenman tamamlandı 💪')} />}
      {!p.rest && (
        <Pressable
          onPress={() => Alert.alert('Günün setleri sıfırlansın mı?', undefined, [
            { text: 'Vazgeç', style: 'cancel' },
            { text: 'Sıfırla', style: 'destructive', onPress: () => commit(resetWorkoutDay(data, key), 'Gün sıfırlandı') },
          ])}
        >
          <Text style={{ color: c.muted, textDecorationLine: 'underline' }}>Günü sıfırla</Text>
        </Pressable>
      )}

      <Card title="Nasıl ilerlersin">
        {[...(focus === 'gym' ? GYM_NOTES : PROGRESSION_NOTES), 'Set kutusuna dokunduğunda dinlenme sayacı başlar. Antrenman yaptığın gün su hedefin 500 ml artar.'].map((n) => (
          <Text key={n} style={{ color: c.muted, fontSize: 13 }}>• {n}</Text>
        ))}
      </Card>

    </View>
  );
}

/** Ekranın altına sabitlenen dinlenme sayacı (App içinde gösterilir) */
export function RestTimerBar({ timer, onChange }: { timer: RestTimer; onChange: (t: RestTimer | null) => void }) {
  const c = useTheme();
  const [, force] = useState(0);
  const buzzed = useRef(false);
  useEffect(() => {
    buzzed.current = false;
    const iv = setInterval(() => {
      force((x) => x + 1);
      if (Date.now() >= timer.end && !buzzed.current) {
        buzzed.current = true;
        Vibration.vibrate([0, 300, 150, 300]);
        setTimeout(() => onChange(null), 4000);
      }
    }, 250);
    return () => clearInterval(iv);
  }, [timer, onChange]);
  const remain = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000));
  const ratio = timer.total ? 1 - Math.max(0, timer.end - Date.now()) / (timer.total * 1000) : 0;
  return (
    <View style={[s.timer, { backgroundColor: c.text }]}>
      <View style={[s.tprog, { width: `${Math.min(1, ratio) * 100}%`, backgroundColor: c.warn }]} />
      <Text style={[s.clock, { color: remain === 0 ? c.warn : c.bg }]}>
        {remain === 0 ? 'Hazır' : `${Math.floor(remain / 60)}:${String(remain % 60).padStart(2, '0')}`}
      </Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.bg, fontWeight: '700' }}>Dinlenme</Text>
        <Text style={{ color: c.bg, opacity: 0.7, fontSize: 12 }} numberOfLines={1}>{timer.label}</Text>
      </View>
      <Pressable onPress={() => onChange({ ...timer, end: Math.max(timer.end, Date.now()) + 15000, total: timer.total + 15 })} style={[s.tbtn, { borderColor: c.muted }]}>
        <Text style={{ color: c.bg, fontSize: 12 }}>+15 sn</Text>
      </Pressable>
      <Pressable onPress={() => onChange(null)} style={[s.tbtn, { backgroundColor: c.warn, borderColor: c.warn }]}>
        <Text style={{ color: c.text, fontSize: 12, fontWeight: '700' }}>Geç</Text>
      </Pressable>
    </View>
  );
}

function ProgressRing({ ratio }: { ratio: number }) {
  const c = useTheme();
  const r = 22, len = 2 * Math.PI * r;
  return (
    <View style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={56} height={56} viewBox="0 0 56 56" style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={28} cy={28} r={r} stroke={c.sunk} strokeWidth={5} fill="none" />
        <Circle cx={28} cy={28} r={r} stroke={c.leaf} strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - ratio)} />
      </Svg>
      <Text style={{ color: c.text, fontSize: 12, fontWeight: '700' }}>{Math.round(ratio * 100)}%</Text>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  title: { fontSize: 24, fontWeight: '800' },
  weekNav: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  navBtn: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  rail: { flexDirection: 'row', gap: 5 },
  day: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 7, alignItems: 'center', gap: 2 },
  todayDot: { position: 'absolute', top: 4, right: 5, width: 6, height: 6, borderRadius: 3 },
  dayBar: { width: '70%', height: 3, borderRadius: 2, overflow: 'hidden', marginTop: 2 },
  dayHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  dayTitle: { fontSize: 21, fontWeight: '800' },
  focus: { alignSelf: 'flex-start', fontSize: 10, letterSpacing: 0.6, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, marginTop: 4, overflow: 'hidden' },
  blockT: { fontSize: 11, letterSpacing: 1, marginTop: 6 },
  ex: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 4 },
  mini: { borderWidth: 1, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' },
  tip: { marginTop: 8, padding: 10, borderRadius: 8, fontSize: 13, overflow: 'hidden' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 10 },
  set: { minWidth: 44, height: 40, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  tprog: { position: 'absolute', left: 0, top: 0, height: 3 },
  clock: { fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'], minWidth: 70 },
  actCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: 14, padding: 12 },
  actBox: { width: 30, height: 30, borderRadius: 9, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  actBadge: { position: 'absolute', top: -7, left: -4, fontSize: 11 },
  note: { borderLeftWidth: 4, borderRadius: 12, padding: 12 },
  tbtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
});
