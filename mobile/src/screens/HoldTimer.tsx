// Tendon setlerini baştan sona yürüten tam ekran sayaç: 2 metreden okunur, biten seti kendisi işaretler
import React, { useEffect, useReducer, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, Vibration, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Data, Exercise, HOLD_WORD, HoldPhase, holdAt, holdCount, holdPlan, holdSide, nextHold, toggleSet } from '../data';

export interface HoldJob { k: string; ek: string; x: Exercise; effort?: number }
interface Props { job: HoldJob; data: Data; commit: (d: Data, msg?: string) => void; onClose: () => void; onNext: (ek: string) => void }

const GAP = 4; // sayaç bu kadar saniye çalışmadıysa (ekran kapandı, uygulama değişti) kendini duraklatır
const TAG = 'kal-tendon';
const COLORS = { prep: '#232a33', on: '#1f7a46', off: '#232a33', rest: '#1b5a86', done: '#1f7a46', paused: '#4a4f57' };
const mmss = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;

export default function HoldTimer({ job, data, commit, onClose, onNext }: Props) {
  const { k, ek, x } = job;
  const { width, height } = useWindowDimensions();
  const [plan] = useState(() => holdPlan(x, data.workouts?.[k]?.[ek]));
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const live = useRef({ data, commit });
  live.current = { data, commit };
  const q = useRef({ t: 0, last: Date.now(), paused: false, over: false, phase: null as HoldPhase | null, saved: new Set<number>() }).current;
  const end = plan[plan.length - 1].at + plan[plan.length - 1].sec;

  const step = () => {
    const now = holdAt(plan, q.t);
    let d = live.current.data;
    for (const si of now.finished) {
      if (q.saved.has(si)) continue;
      q.saved.add(si);
      if (!d.workouts?.[k]?.[ek]?.[si]) d = toggleSet(d, k, ek, si);
    }
    if (d !== live.current.data) { live.current.data = d; live.current.commit(d); }
    if (now.over) { q.over = true; Vibration.vibrate([0, 300, 150, 300]); } else if (now.phase !== q.phase) {
      if (q.phase) Vibration.vibrate(now.phase.kind === 'on' ? 300 : 100);
      q.phase = now.phase;
    }
    draw();
  };

  useEffect(() => {
    step();
    const iv = setInterval(() => {
      const dt = (Date.now() - q.last) / 1000;
      q.last = Date.now();
      if (q.paused || q.over) return;
      if (dt > GAP || dt < 0) { q.paused = true; draw(); return; }
      q.t += dt;
      step();
    }, 100);
    return () => { clearInterval(iv); Vibration.cancel(); };
  }, []);
  const awake = !q.paused && !q.over;
  useEffect(() => {
    if (!awake) return;
    activateKeepAwakeAsync(TAG).catch(() => {});
    return () => { deactivateKeepAwake(TAG).catch(() => {}); };
  }, [awake]);

  const now = holdAt(plan, q.t);
  const p = now.phase;
  const next = q.over ? nextHold(data, k, ek) : null;
  const kind = q.over ? 'done' : q.paused ? 'paused' : p.kind;
  const canSkip = !q.over && (p.kind === 'prep' || p.kind === 'rest');
  const num = Math.min(width * 0.5, height * 0.3, 260);
  const main = () => {
    if (q.over) { if (next) onNext(next.ek); else onClose(); return; }
    q.paused = !q.paused;
    q.last = Date.now();
    draw();
  };
  const skip = () => { q.t = p.at + p.sec; q.paused = false; q.last = Date.now(); step(); };

  return (
    <Modal animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <SafeAreaProvider>
        <SafeAreaView style={[s.root, { backgroundColor: COLORS[kind] }]}>
          <View style={s.top}>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{x.n}</Text>
              {job.effort ? <Text style={s.sub}>Güç {job.effort}/10</Text> : null}
            </View>
            <Pressable onPress={onClose} style={s.close} accessibilityRole="button" accessibilityLabel="Sayacı kapat"><Text style={{ color: '#fff', fontSize: 18 }}>✕</Text></Pressable>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={[s.word, { fontSize: Math.min(width * 0.17, 100) }]} accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit>{q.over ? 'Bitti' : HOLD_WORD(p, x.hold!)}</Text>
            <Text style={[s.num, { fontSize: num, lineHeight: num * 1.1 }]} accessible={false}>{q.over ? '✓' : now.left}</Text>
            <Text style={[s.side, { fontSize: Math.min(width * 0.075, 40) }]}>{q.over ? (next ? `Sırada ${next.x.n}` : ' ') : holdSide(p, x.hold!) || ' '}</Text>
          </View>
          <View style={s.bottom}>
            <View style={s.row}>
              <Text style={s.info}>{q.over ? `${q.saved.size} set işaretlendi` : holdCount(plan, p, x.s)}</Text>
              <Text style={s.info}>{q.over ? '' : `kalan ${mmss(Math.ceil(end - q.t))}`}</Text>
            </View>
            <View style={s.bar}><View style={{ height: '100%', backgroundColor: '#fff', width: `${Math.min(1, q.t / end) * 100}%` }} /></View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={main} accessibilityRole="button" style={[s.btn, { flex: 2, backgroundColor: '#fff' }]}>
                <Text style={[s.btnT, { color: '#18201c' }]}>{q.over ? (next ? 'Sıradakine geç' : 'Kapat') : q.paused ? 'Devam et' : 'Duraklat'}</Text>
              </Pressable>
              {canSkip && <Pressable onPress={skip} accessibilityRole="button" style={[s.btn, { flex: 1, backgroundColor: 'rgba(255,255,255,0.18)' }]}><Text style={[s.btnT, { color: '#fff' }]}>Geç</Text></Pressable>}
            </View>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 14 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  name: { color: '#fff', fontSize: 18, fontWeight: '700' },
  sub: { color: '#fff', fontSize: 16, opacity: 0.85 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  word: { color: '#fff', fontWeight: '800' },
  num: { color: '#fff', fontWeight: '800', fontVariant: ['tabular-nums'] },
  side: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  bottom: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, minHeight: 24 },
  info: { color: '#fff', fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  bar: { height: 6, borderRadius: 3, marginTop: 10, marginBottom: 16, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  btn: { minHeight: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnT: { fontSize: 17, fontWeight: '700' },
});
