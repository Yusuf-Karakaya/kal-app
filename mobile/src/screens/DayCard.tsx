// Günün özeti: bugünün antrenmanı, ev/ofis seçimi ve yarının hazırlığı
import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import {
  Data, EASY_COOK, LunchMode, activitiesOn, activityDone, activitySkipped, addDays, autoProgramNote, completeDay, dayProgress, focusOn, gymSlotOf, isEasyMenu,
  isGymShort, keyToDate, lunchModeOf, missedGym, moveGym, okAutoProgram, planDayMeals, setGymShort, setGymSlot, setLunchMode, startProgram, suppNames, suppNow, takeSupps, todayKey,
  tonightTodo, trainingLine, undoAutoProgram, weekdayOf,
} from '../data';
import { Btn, Card, Segmented, styles as ui, useTheme } from '../ui';

const PLACES: { value: LunchMode; label: string }[] = [{ value: 'box', label: 'Evdeyim' }, { value: 'office', label: 'Ofis' }, { value: 'out', label: 'Ofis, dışarıda' }];
export const dayName = (k: string) => keyToDate(k).toLocaleDateString('tr-TR', { weekday: 'long' });
type Commit = (d: Data, msg?: string) => void;

export const startGymProgram = (data: Data, commit: Commit) => Alert.alert(
  'Salon programı ve kolay menü başlasın mı?', 'Salon günleri Pazartesi, Perşembe ve Cumartesi; sonra değiştirebilirsin. Eski kayıtların silinmez.',
  [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Başlat', onPress: () => commit(startProgram(data), 'Program başladı') }],
);

export function GymOffer({ data, commit }: { data: Data; commit: Commit }) {
  const c = useTheme();
  const auto = autoProgramNote(data);
  if (auto) {
    return (
      <View style={{ gap: 8 }}>
        <Text style={{ color: c.text, fontWeight: '700' }}>{auto.title}</Text>
        <Text style={{ color: c.muted }}>{auto.text}</Text>
        <View style={ui.row}>
          <Btn label="Tamam" style={{ flex: 1 }} onPress={() => commit(okAutoProgram(data))} />
          <Btn kind="ghost" label="Eski programa dön" style={{ flex: 1 }} onPress={() => Alert.alert('Salon programı kapatılsın mı?', 'Önceki program ve menü geri gelir, kayıtların silinmez.', [
            { text: 'Vazgeç', style: 'cancel' }, { text: 'Geri dön', onPress: () => commit(undoAutoProgram(data), 'Önceki programa dönüldü') }])} />
        </View>
      </View>
    );
  }
  if (data.programFocus === 'gym' || data.gymHide) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: c.text, fontWeight: '700' }}>8 haftalık salon programın ve kolay menün hazır</Text>
      <Text style={{ color: c.muted }}>Haftada 3 gün salon, üst vücut ağırlıklı, bacak koruma düzeyinde. Menü haftada iki kısa pişirmeyle yürür.</Text>
      <View style={ui.row}>
        <Btn label="Programı başlat" style={{ flex: 1 }} onPress={() => startGymProgram(data, commit)} />
        <Btn kind="ghost" label="Şimdi değil" style={{ flex: 1 }} onPress={() => commit({ ...data, gymHide: true }, 'Antrenman sekmesindeki "Salon" düğmesinden başlatabilirsin')} />
      </View>
    </View>
  );
}

export default function DayCard({ data, commit, open }: { data: Data; commit: Commit; open: (tab: 'workout' | 'plan') => void }) {
  const c = useTheme();
  const tk = todayKey(), tmr = addDays(tk, 1);
  const late = new Date().getHours() >= 15;
  const [pick, setPick] = useState<'today' | 'tomorrow' | null>(null);
  const when = pick ?? (late ? 'tomorrow' : 'today');
  const pk = when === 'today' ? tk : tmr;
  const t = trainingLine(data, tk);
  const pr = dayProgress(data, tk);
  const acts = activitiesOn(data, tk).filter((a) => a.type !== 'walking' && !activitySkipped(data, tk, a.id));
  const done = acts.length ? acts.every((a) => activityDone(data, tk, a.id)) : pr.total > 0 && pr.ratio >= 1;
  const miss = missedGym(data, tk);
  const sup = suppNow(data, tk, new Date().getHours());
  const cook = isEasyMenu(data) ? EASY_COOK.find((x) => x.day === weekdayOf(tk)) : undefined;
  const pt = trainingLine(data, pk);
  const slot = focusOn(data, pk) === 'gym' ? gymSlotOf(data, pk) : 'off';
  const gym = slot !== 'off' && !slot.startsWith('h');
  const short = gym && isGymShort(data, pk);
  const lunch = lunchModeOf(data, pk);
  const line = { borderTopWidth: 1, borderColor: c.line, paddingTop: 12, gap: 8 } as const;
  return (
    <Card>
      <GymOffer data={data} commit={commit} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ fontSize: 26 }}>{done ? '✅' : t.icon}</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>{t.text}</Text>
          <Text style={{ color: c.muted, fontSize: 13 }}>{done ? 'Tamamlandı' : pr.done && !acts.length ? `${pr.done}/${pr.total} set yapıldı` : t.min ? `Bugün, ~${t.min} dk` : 'Bugün toparlan'}</Text>
        </View>
        {t.min > 0 && <Btn kind={done ? 'ghost' : 'primary'} label={done ? 'Aç' : pr.done ? 'Devam et' : 'Başla'} onPress={() => open('workout')} />}
      </View>
      {miss && (
        <View style={line}>
          <Text style={{ color: c.text, fontWeight: '700' }}>{dayName(miss.key)} salonu işaretli değil</Text>
          <View style={ui.chips}>
            <Btn kind="ghost" label="Yapmıştım" onPress={() => commit(completeDay(data, miss.key), `${dayName(miss.key)} tamamlandı olarak işaretlendi`)} />
            {miss.canToday && <Btn kind="ghost" label="Bugüne al" onPress={() => { const r = moveGym(data, miss.key, tk); if (r) commit(r.data, 'Salon bugüne alındı'); }} />}
            <Btn kind="ghost" label="Atla" onPress={() => commit(setGymSlot(data, miss.key, 'off'), 'Atlandı; haftanın kalanı düzenlendi')} />
          </View>
        </View>
      )}
      {cook && <Btn kind="ghost" label={`🍳 Bugün pişirme günü, ~${cook.min} dk`} onPress={() => open('plan')} />}
      {sup && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ flex: 1, color: c.text }}>💊 <Text style={{ fontWeight: '700' }}>{sup.title}:</Text> {suppNames(sup)}</Text>
          <Btn kind="ghost" label="Aldım" onPress={() => commit(takeSupps(data, tk, sup.items.map((s) => s.id)), 'Takviyeler işaretlendi')} />
        </View>
      )}
      {late && tonightTodo(data, tmr).map((x) => <Text key={x} style={{ color: c.text }}>🌙 {x}.</Text>)}
      <View style={line}>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {(['today', 'tomorrow'] as const).map((v) => (
            <Pressable key={v} onPress={() => setPick(v)} hitSlop={8} accessibilityRole="button" accessibilityState={{ selected: when === v }}
              style={{ paddingVertical: 4, borderBottomWidth: 2, borderColor: when === v ? c.leaf : 'transparent' }}>
              <Text style={{ color: when === v ? c.text : c.muted, fontWeight: '600' }}>{v === 'today' ? 'Bugün' : `Yarın (${dayName(tmr)})`}</Text>
            </Pressable>
          ))}
        </View>
        <Segmented options={PLACES} value={lunch} onChange={(v) => commit(setLunchMode(data, pk, v), v === 'box' ? 'Evdesin: öğle evden' : 'Ofis günü: program buna göre düzenlendi')} />
        <Text style={{ color: c.text, lineHeight: 22 }}>
          {when === 'tomorrow' ? `${pt.icon} ${pt.text}${pt.min ? ` · ~${pt.min} dk` : ''}\n` : ''}🍽️ Öğle: {lunch === 'office' ? 'yemekhane' : planDayMeals(data, pk)[1].name.toLocaleLowerCase('tr-TR')}
        </Text>
        {gym && (
          <View style={ui.chips}>
            <Btn kind="ghost" label={short ? 'Tam antrenman yapacağım' : 'Vaktim az, kısalt'} onPress={() => commit(setGymShort(data, pk, !short), short ? 'Tam antrenman' : 'Kısa sürüm: ana hareketler kaldı')} />
            <Btn kind="ghost" label="Salonu başka güne al" onPress={() => {
              const r = moveGym(data, pk);
              if (r) commit(r.data, `Salon ${dayName(r.to)} gününe alındı`); else Alert.alert('Bu hafta uygun boş gün yok');
            }} />
          </View>
        )}
      </View>
    </Card>
  );
}
