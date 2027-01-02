import React, { useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { ACTIVITY_TYPES, Activity, Data, Profile, Reminders, calcGoals, customFoodList, editCustomFood, fmt, isTime, migrate, removeCustomFood, setWeight, todayKey, updatePlanGoals, withoutSecrets, keepSecrets, bmrTdee } from '../data';
import { aiErrorText, loadAiKey, removeAiKey, saveAiKey } from '../claude';
import FatSecretCard from './FatSecretCard';
import { Btn, Card, Input, Segmented, styles as ui, useTheme } from '../ui';

interface Props {
  data: Data;
  permission: boolean;
  onSave: (next: Data, msg?: string) => void;
  onRequestPermission: () => void;
  onTest: () => void;
  onSync: () => void;
  syncing: boolean;
  syncError: string;
}

const ACTIVITY = [
  { value: 1.2, label: 'Hareketsiz' },
  { value: 1.375, label: 'Az' },
  { value: 1.55, label: 'Orta' },
  { value: 1.725, label: 'Çok' },
];
const GOALS = [
  { value: -500, label: 'Hızlı ver' },
  { value: -250, label: 'Yavaş ver' },
  { value: 0, label: 'Koru' },
  { value: 300, label: 'Kilo al' },
];
const DAYS = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
const INTERVALS = [
  { value: 30, label: '30 dk' },
  { value: 60, label: '1 sa' },
  { value: 90, label: '1,5 sa' },
  { value: 120, label: '2 sa' },
];

/** Fotoğraftan ya da yazarak öğretilen yemekler: düzeltme ve silme */
function FoodsCard({ data, onSave }: Pick<Props, 'data' | 'onSave'>) {
  const c = useTheme();
  const [open, setOpen] = useState('');
  const [v, setV] = useState({ grams: '', kcal: '', p: '', c: '', f: '' });
  const [err, setErr] = useState('');
  const list = customFoodList(data);
  if (!list.length) return null;
  const show = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
  const num = (s: string) => { const n = Number(s.replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : 0; };
  const toggle = (name: string, f: (typeof list)[number][1]) => {
    const o = typeof f === 'number' ? { kcal: f, p: 0, c: 0, f: 0, grams: 0 } : f;
    setErr('');
    setOpen(open === name ? '' : name);
    setV({ grams: o.grams ? show(o.grams) : '', kcal: show(o.kcal), p: show(o.p), c: show(o.c), f: show(o.f) });
  };
  const save = (name: string) => {
    const next = editCustomFood(data, name, { grams: num(v.grams), kcal: num(v.kcal), p: num(v.p), c: num(v.c), f: num(v.f) });
    if (!next) return setErr(num(v.grams) ? 'Değerler tutmuyor: makroların toplamı miktarı geçemez.' : 'Makro yazmak için miktarı da yaz.');
    setOpen('');
    onSave(next, 'Kayıt düzeltildi');
  };
  return (
    <Card title="Kaydettiğin yemekler">
      <Text style={{ color: c.muted, fontSize: 13 }}>Yanlış olanı düzelt ya da sil; günlüğündeki eski kayıtlar değişmez.</Text>
      {list.map(([name, f]) => (
        <View key={name} style={{ borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line, paddingVertical: 10, gap: 8 }}>
          <Text accessibilityRole="button" onPress={() => toggle(name, f)} style={{ color: c.text, fontSize: 15, minHeight: 24 }}>
            {name}{'  '}
            <Text style={{ color: c.muted, fontSize: 13 }}>{typeof f === 'number' ? `1 porsiyon · ${fmt(f)} kcal` : `${show(f.grams)} ${f.unit ?? 'g'} · ${fmt(f.kcal)} kcal`}</Text>
          </Text>
          {open === name && (
            <>
              {([['grams', 'Miktar (g/ml)'], ['kcal', 'kcal'], ['p', 'Protein (g)'], ['c', 'Karbonhidrat (g)'], ['f', 'Yağ (g)']] as const).map(([k, l]) => (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={{ color: c.muted, fontSize: 13, width: 120 }}>{l}</Text>
                  <Input value={v[k]} onChangeText={(t) => setV({ ...v, [k]: t })} keyboardType="decimal-pad" accessibilityLabel={l} style={{ flex: 1 }} />
                </View>
              ))}
              {!!err && <Text style={{ color: c.over, fontSize: 13 }}>{err}</Text>}
              <Btn label="Kaydet" onPress={() => save(name)} />
              <Btn kind="danger" label="Sil" onPress={() => Alert.alert('Kayıt silinsin mi?', name, [
                { text: 'Vazgeç', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: () => onSave(removeCustomFood(data, name), 'Kayıt silindi') },
              ])} />
            </>
          )}
        </View>
      ))}
    </Card>
  );
}

/** Claude anahtarı veriyle birlikte değil, telefonun güvenli deposunda durur */
function AiCard() {
  const c = useTheme();
  const [on, setOn] = useState(false);
  const [key, setKey] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { loadAiKey().then((k) => setOn(!!k)); }, []);
  const save = async () => {
    if (!key.trim()) return setMsg('Anahtarı yapıştır.');
    setMsg('Anahtar deneniyor…');
    try {
      await saveAiKey(key.trim());
      setKey('');
      setOn(true);
      setMsg('Anahtar kaydedildi.');
    } catch (e) {
      setMsg(aiErrorText(e) + ' Anahtar kaydedilmedi.');
    }
  };
  return (
    <Card title="Fotoğraf tanıma">
      <Text style={{ color: c.muted, fontSize: 13 }}>
        {msg || (on ? 'Claude açık: paketleri ve tabaktaki yemekleri tanır.' : 'Claude kapalı: şu an yalnızca barkod tanınıyor.')}
      </Text>
      <Input value={key} onChangeText={setKey} placeholder="sk-ant-..." accessibilityLabel="Claude API anahtarı" secureTextEntry autoCapitalize="none" autoCorrect={false} />
      <Btn label={on ? 'Anahtarı değiştir' : 'Kaydet ve dene'} onPress={save} />
      {on && <Btn kind="danger" label="Anahtarı sil" onPress={() => removeAiKey().then(() => { setOn(false); setMsg('Anahtar silindi.'); })} />}
      <Text style={{ color: c.muted, fontSize: 12, lineHeight: 17 }}>
        Anahtarı platform.claude.com adresinde oluşturursun; ücretlidir ve claude.ai aboneliğinden ayrıdır, fotoğraf başına birkaç sent tutar.
        Telefonun güvenli deposunda durur, yedeğe girmez. Fotoğraf yalnızca Claude'a, barkod numarası yalnızca Open Food Facts'e gönderilir.
      </Text>
    </Card>
  );
}

type NumKey = 'age' | 'height' | 'weight' | 'target' | 'kb' | 'cal' | 'water' | 'p' | 'c' | 'f';
const toNums = (d: Data): Record<NumKey, string> => ({
  age: String(d.profile.age), height: String(d.profile.height), weight: String(d.profile.weight),
  target: d.profile.targetWeight ? String(d.profile.targetWeight) : '', kb: String(d.kbWeight ?? 12),
  cal: String(d.goals.cal), water: String(d.goals.water), p: String(d.goals.p), c: String(d.goals.c), f: String(d.goals.f),
});

export default function SettingsScreen({ data, permission, onSave, onRequestPermission, onTest, onSync, syncing, syncError }: Props) {
  const c = useTheme();
  const [p, setP] = useState<Profile>(data.profile);
  const [num, setNum] = useState(toNums(data));
  const [r, setR] = useState<Reminders>(data.reminders);
  const [hint, setHint] = useState('');
  const [inPlan, setInPlan] = useState(!!data.target);
  const [boost, setBoost] = useState(data.trainingBoost !== false);
  const [importText, setImportText] = useState('');
  const [acts, setActs] = useState<Activity[]>(data.activities ?? []);
  const setAct = (i: number, patch: Partial<Activity>) => setActs((list) => list.map((a, j) => (j === i ? { ...a, ...patch } : a)));

  useEffect(() => {
    setP(data.profile);
    setInPlan(!!data.target);
    setR(data.reminders);
    setNum(toNums(data));
    setActs(data.activities ?? []);
    setBoost(data.trainingBoost !== false);
  }, [data]);

  const n = (k: NumKey) => Number(num[k].replace(',', '.'));
  const profile = (): Profile => ({
    ...p,
    age: n('age') || p.age,
    height: n('height') || p.height,
    weight: n('weight') || p.weight,
    targetWeight: n('target') || undefined,
  });
  const macroKcal = n('p') * 4 + n('c') * 4 + n('f') * 9;

  const calc = () => {
    const prof = profile();
    const res = inPlan ? { ...updatePlanGoals({ ...data, profile: prof, trainingBoost: boost }).goals, ...bmrTdee(prof) } : calcGoals(prof);
    setNum((x) => ({ ...x, cal: String(res.cal), water: String(res.water), p: String(res.p), c: String(res.c), f: String(res.f) }));
    setHint(`Bazal metabolizma ${fmt(res.bmr)} kcal, günlük harcama ${fmt(res.tdee)} kcal. Kaydetmeyi unutma.`);
  };

  const saveProfile = () => {
    const cal = n('cal'), water = n('water');
    if (!(cal >= 800 && cal <= 6000) || !(water >= 500 && water <= 8000)) {
      Alert.alert('Geçersiz hedef', 'Kalori 800–6000 kcal, su 500–8000 ml arasında olmalı.');
      return;
    }
    const prof = profile();
    const kb = n('kb');
    let next: Data = { ...data, profile: prof, trainingBoost: boost, kbWeight: kb >= 2 && kb <= 64 ? kb : data.kbWeight, goals: { cal, water, p: n('p'), c: n('c'), f: n('f') } };
    if (data.target) {
      if (!inPlan) delete next.target;
      // Profil ya da antrenman artışı değişti, kalori elle değiştirilmediyse plan hedefi yeniden hesaplanır
      else if (cal === data.goals.cal && (boost !== (data.trainingBoost !== false) || (['sex', 'age', 'height', 'activity'] as const).some((k) => prof[k] !== data.profile[k]))) next = updatePlanGoals(next);
    }
    if (prof.weight !== data.profile.weight) next = setWeight(next, todayKey(), prof.weight);
    onSave(next, 'Hedefler kaydedildi');
    setHint('');
  };

  const saveReminders = () => {
    const times = [r.start, r.end, r.breakfast, r.lunch, r.dinner, r.summary, r.weigh ?? '08:00'];
    if (!times.every(isTime)) {
      Alert.alert('Saat biçimi hatalı', 'Saatleri 09:30 gibi SS:DD biçiminde yaz.');
      return;
    }
    onSave({ ...data, reminders: r }, 'Hatırlatmalar yeniden planlandı');
    if (!permission) onRequestPermission();
  };

  const field = (label: string, key: NumKey) => (
    <View style={{ flex: 1 }}>
      <Text style={[ui.label, { color: c.muted }]}>{label}</Text>
      <Input value={num[key]} onChangeText={(t) => setNum((x) => ({ ...x, [key]: t }))} keyboardType="decimal-pad" />
    </View>
  );
  const time = (label: string, key: keyof Reminders) => (
    <View style={{ flex: 1 }}>
      <Text style={[ui.label, { color: c.muted }]}>{label}</Text>
      <Input
        value={String(r[key] ?? '')}
        onChangeText={(t) => setR((x) => ({ ...x, [key]: t }))}
        placeholder="SS:DD"
        keyboardType="numbers-and-punctuation"
        maxLength={5}
      />
    </View>
  );
  const toggle = (label: string, key: 'waterOn' | 'mealOn' | 'summaryOn' | 'weighOn' | 'planOn') => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ color: c.text, fontSize: 16 }}>{label}</Text>
      <Switch value={!!r[key]} onValueChange={(v) => setR((x) => ({ ...x, [key]: v }))} trackColor={{ true: c.leaf, false: c.line }} />
    </View>
  );

  return (
    <View style={{ gap: 14 }}>
      <Card title="Profil ve hedefler">
        <Segmented options={[{ value: 'f' as const, label: 'Kadın' }, { value: 'm' as const, label: 'Erkek' }]} value={p.sex} onChange={(v) => setP({ ...p, sex: v })} />
        <View style={ui.row}>{field('Yaş', 'age')}{field('Boy (cm)', 'height')}{field('Kilo (kg)', 'weight')}</View>
        <Text style={[ui.label, { color: c.muted }]}>Aktivite</Text>
        <Segmented options={ACTIVITY} value={p.activity} onChange={(v) => setP({ ...p, activity: v })} />
        <Text style={[ui.label, { color: c.muted }]}>Amaç</Text>
        <Segmented options={GOALS} value={inPlan ? NaN : p.goal} onChange={(v) => { setInPlan(false); setP({ ...p, goal: v }); }} />
        <Text style={{ color: c.muted, fontSize: 12 }}>
          {inPlan ? 'Tarihli hedef planın etkin; buradan bir amaç seçip kaydedersen plan biter.' : 'Belli bir sürede belli bir kiloya inmek için İlerleme sekmesindeki Hedef planını kullan.'}
        </Text>
        <View style={ui.row}>{field('Hedef kilo (kg)', 'target')}{field('Kettlebell (kg)', 'kb')}</View>
        <Btn kind="ghost" label="Hedefleri hesapla" onPress={calc} />
        <View style={ui.row}>{field('Kalori (kcal)', 'cal')}{field('Su (ml)', 'water')}</View>
        <View style={ui.row}>{field('Protein (g)', 'p')}{field('Karb. (g)', 'c')}{field('Yağ (g)', 'f')}</View>
        <Text style={{ color: c.muted, fontSize: 12 }}>
          Makrolar {fmt(macroKcal)} kcal ediyor{Math.abs(macroKcal - n('cal')) > 50 ? ` (hedeften ${fmt(Math.abs(macroKcal - n('cal')))} ${macroKcal > n('cal') ? 'fazla' : 'eksik'})` : ''}.
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text }}>Antrenman günlerinde hedefi artır</Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>Yakılanın yarısı kadar kalori, kilo başına +0,25 g protein</Text>
          </View>
          <Switch value={boost} onValueChange={setBoost} trackColor={{ true: c.leaf, false: c.line }} />
        </View>
        {hint ? <Text style={{ color: c.muted, fontSize: 13 }}>{hint}</Text> : null}
        <Btn label="Kaydet" onPress={saveProfile} />
      </Card>

      <Card title="Düzenli aktiviteler">
        <Text style={{ color: c.muted, fontSize: 13 }}>
          Basketbol, futbol, koşu gibi her hafta yaptığın aktiviteler. O gün Antrenman sekmesinde "gittim" diye işaretlersin; bacakları yoran aktivitelerde önceki gün bacak hacmi azalır, ertesi gün toparlanma eklenir.
        </Text>
        {acts.map((a, i) => (
          <View key={a.id} style={{ gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
            <View style={ui.row}>
              <Input value={a.name} onChangeText={(t) => setAct(i, { name: t })} placeholder="ör. Basketbol antrenmanı" style={{ flex: 1 }} />
              <Btn kind="danger" label="Sil" onPress={() => setActs((list) => list.filter((_, j) => j !== i))} />
            </View>
            <View style={ui.chips}>
              {(Object.keys(ACTIVITY_TYPES) as Activity['type'][]).map((t) => (
                <Btn key={t} kind={a.type === t ? 'primary' : 'ghost'} label={`${ACTIVITY_TYPES[t].icon} ${ACTIVITY_TYPES[t].label}`} onPress={() => setAct(i, { type: t })} />
              ))}
            </View>
            <Segmented options={DAYS.map((d, di) => ({ value: di, label: d }))} value={a.day} onChange={(v) => setAct(i, { day: v })} />
            <View style={ui.row}>
              <Input value={String(a.minutes)} onChangeText={(t) => setAct(i, { minutes: Number(t) || 0 })} keyboardType="number-pad" style={{ width: 90 }} />
              <Text style={{ color: c.muted, alignSelf: 'center' }}>dakika</Text>
            </View>
          </View>
        ))}
        <View style={ui.row}>
          <Btn kind="ghost" label="+ Aktivite ekle" style={{ flex: 1 }}
            onPress={() => setActs((list) => [...list, { id: 'a' + Date.now().toString(36), name: 'Basketbol antrenmanı', type: 'basketball', day: 1, minutes: 90 }])} />
          <Btn label="Kaydet" style={{ flex: 1 }}
            onPress={() => onSave({
              ...data,
              activities: acts.map((a) => ({ ...a, name: a.name.trim() || ACTIVITY_TYPES[a.type].label, minutes: Math.max(10, Math.min(300, a.minutes || 60)) })),
            }, 'Aktiviteler kaydedildi')} />
        </View>
      </Card>

      <Card title="Hatırlatmalar">
        <Text style={{ color: c.muted, fontSize: 13 }}>
          {permission ? 'Bildirimler açık. Uygulama kapalıyken de gelir.' : 'Hatırlatma alabilmek için bildirim izni ver.'}
        </Text>
        {!permission && <Btn label="Bildirimlere izin ver" onPress={onRequestPermission} />}
        {toggle('Su hatırlatıcısı', 'waterOn')}
        <Segmented options={INTERVALS} value={r.waterEvery} onChange={(v) => setR({ ...r, waterEvery: v })} />
        <View style={ui.row}>{time('Başlangıç', 'start')}{time('Bitiş', 'end')}</View>
        <Text style={{ color: c.muted, fontSize: 12 }}>Su içtikçe ertelenir, hedefe ulaşınca o gün için durur.</Text>
        {toggle('Öğün hatırlatıcısı', 'mealOn')}
        <View style={ui.row}>{time('Kahvaltı', 'breakfast')}{time('Öğle', 'lunch')}{time('Akşam', 'dinner')}</View>
        {toggle('Sabah günün programı, akşam yarının seçimi', 'planOn')}
        {toggle('Gün sonu özeti', 'summaryOn')}
        {toggle('Tartılma hatırlatıcısı', 'weighOn')}
        <View style={ui.row}>{time('Özet saati', 'summary')}{time('Tartılma saati', 'weigh')}</View>
        <Btn label="Kaydet" onPress={saveReminders} />
        <Btn kind="ghost" label="Test bildirimi gönder" onPress={onTest} />
      </Card>

      <AiCard />

      <FatSecretCard data={data} onSave={onSave} onSync={onSync} syncing={syncing} syncError={syncError} />

      <FoodsCard data={data} onSave={onSave} />

      <Card title="Yedek">
        <Text style={{ color: c.muted, fontSize: 13 }}>
          Yedek, web sürümüyle aynı biçimdedir. Web sürümünde “Yedek al” ile aldığın metni buraya yapıştırarak verilerini taşıyabilirsin.
        </Text>
        <Btn kind="ghost" label="Yedeği paylaş" onPress={() => Share.share({ message: JSON.stringify(withoutSecrets(data)) })} />
        <Input value={importText} onChangeText={setImportText} placeholder="Yedek metnini yapıştır" multiline style={{ minHeight: 70 }} />
        <Btn
          kind="ghost"
          label="Yedeği içe aktar"
          onPress={() => {
            try {
              const d = JSON.parse(importText);
              if (d && d.kalEnc === 1) {
                Alert.alert('Şifreli yedek', 'Bu yedek web sürümünde parola kilidiyle şifrelenmiş. Web sürümünde Ayarlar → Parola kilidi → "Kilidi kaldır" deyip yedeği yeniden kopyala, sonra buraya yapıştır.');
                return;
              }
              if (!d || !d.days) throw new Error();
              Alert.alert('Veriler değiştirilsin mi?', 'Mevcut veriler yedektekilerle değiştirilecek.', [
                { text: 'Vazgeç', style: 'cancel' },
                { text: 'Yükle', onPress: () => { onSave(migrate(keepSecrets(d, data)), 'Veriler yüklendi'); setImportText(''); } },
              ]);
            } catch {
              Alert.alert('Geçersiz yedek', 'Metnin tamamını kopyaladığından emin ol.');
            }
          }}
        />
        <Btn
          kind="danger"
          label="Tüm verileri sıfırla"
          onPress={() =>
            Alert.alert('Her şey silinsin mi?', 'Tüm kayıtlar ve ayarlar silinecek. Bu geri alınamaz.', [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Hepsini sil', style: 'destructive', onPress: () => onSave(migrate({}), 'Sıfırlandı') },
            ])
          }
        />
      </Card>
    </View>
  );
}
