import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { aiErrorText, askClaude, loadAiKey, lookupBarcode } from '../claude';
import {
  Data, MEALS, MEAL_ORDER, Meal, Per100, ScanItem, ScanResult, ScanSource, addScanItems, emptyScanItem, fatsecretUrl, fmt,
  parseFatsecret, parseMealText, setScanGrams, setScanValue, validBarcode,
} from '../data';
import { Btn, Card, Chip, Input, Segmented, styles as ui, useTheme } from '../ui';

export type ScanStart = 'barcode' | 'camera' | 'library' | ScanResult;
interface Props { data: Data; dayKey: string; meal: Meal; start: ScanStart; onClose: () => void; commit: (next: Data, msg?: string) => void }

const START = 'Barkodu okut ya da yemeğin fotoğrafını çek.';
const FIELDS: [keyof Per100, string][] = [['kcal', 'kcal'], ['p', 'Protein'], ['c', 'Karb.'], ['f', 'Yağ']];
const show = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const readNum = (s: string) => { const n = Number(s.replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : 0; };
/** Yemek listede tam karşılığıyla varsa kişisel listeye yeniden yazmaya gerek yok */
const knownFood = (name: string) => { const r = parseMealText(name); return r.items.length === 1 && !r.items[0].estimate && !r.unknown.length; };

export default function ScanSheet({ data, dayKey, meal: firstMeal, start, onClose, commit }: Props) {
  const c = useTheme();
  const [permission, askPermission] = useCameraPermissions();
  const [live, setLive] = useState(false);
  const [photo, setPhoto] = useState('');
  const [status, setStatus] = useState(START);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<ScanItem[]>([]);
  const [base, setBase] = useState<number[]>([]);
  const [source, setSource] = useState<ScanSource>('manual');
  const [meal, setMeal] = useState(firstMeal);
  const [learn, setLearn] = useState(true);
  // Yazılmakta olan kutu ham metniyle gösterilir ("1," gibi ara durumlar kaybolmasın)
  const [draft, setDraft] = useState<{ key: string; text: string } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const pending = useRef<{ code?: string; name?: string }>({});

  const begin = () => {
    abort.current?.abort();
    abort.current = new AbortController();
    setLive(false);
    setItems([]);
    setBusy(true);
    return abort.current.signal;
  };
  const showResult = (r: ScanResult, msg = '') => {
    const p = pending.current;
    const list = r.items.length === 1
      ? [{ ...r.items[0], name: r.items[0].name || p.name || '', ...(p.code ? { barcode: r.items[0].barcode ?? p.code } : {}) }]
      : r.items;
    setItems(list);
    setBase(list.map((i) => i.grams));
    setSource(r.source);
    setLearn(true);
    setBusy(false);
    setDraft(null);
    setStatus(msg + (r.check ? ' Kalori ile makrolar birbirini tam tutmuyor, kontrol et.' : ''));
  };
  const manual = (msg: string) => showResult({ source: 'manual', items: [emptyScanItem()] }, msg);

  const openLive = async () => {
    abort.current?.abort();
    setBusy(false);
    setItems([]);
    setPhoto('');
    const ok = permission?.granted || (await askPermission()).granted;
    if (!ok) return manual('Kamera izni kapalı. Telefonun ayarlarından açabilir ya da değerleri aşağıya yazabilirsin.');
    setStatus('Barkodu çerçeveye getir.');
    setLive(true);
  };

  const onCode = async (code: string) => {
    if (!live || !validBarcode(code)) return;
    const signal = begin();
    pending.current = { code };
    setStatus(`Barkod ${code} aranıyor…`);
    try {
      const { result, name } = await lookupBarcode(data, code, signal);
      if (signal.aborted) return;
      pending.current.name = name;
      if (result) return showResult(result, result.source === 'own' ? 'Bu ürünü daha önce kaydetmiştin.' : 'Barkoddan bulundu (Open Food Facts).');
      manual(`Barkodu okudum (${code}) ama ürün veritabanında ${name ? `“${name}” için besin değeri` : 'bu ürün'} yok. Besin tablosunun fotoğrafını çek ya da değerleri yaz.`);
    } catch {
      if (!signal.aborted) manual(`Barkodu okudum (${code}) ama ürün veritabanına ulaşamadım. Besin tablosunun fotoğrafını çek ya da değerleri yaz.`);
    }
  };

  const pick = async (from: 'camera' | 'library') => {
    setLive(false);
    if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      return manual('Kamera izni kapalı. Telefonun ayarlarından açabilir ya da değerleri aşağıya yazabilirsin.');
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const res = await (from === 'camera' ? ImagePicker.launchCameraAsync(opts) : ImagePicker.launchImageLibraryAsync(opts));
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    const signal = begin();
    setPhoto(a.uri);
    setStatus('Claude fotoğrafa bakıyor. Bir dakika kadar sürebilir…');
    const key = await loadAiKey();
    if (signal.aborted) return;
    if (!key) return manual('Fotoğraftan tanımak için Ayarlar\'dan Claude\'u aç. Barkod anahtarsız çalışır. Değerleri aşağıya da yazabilirsin.');
    try {
      const r = await askClaude(key, a.uri, a.width, a.height, signal);
      if (signal.aborted) return;
      if (r.items.length) showResult(r, `${r.read ? 'Claude tablodan okudu.' : 'Claude\'un tahmini.'} ${r.note ?? ''}`.trim());
      else manual('Claude fotoğrafta yiyecek göremedi. Başka bir fotoğraf çek ya da değerleri aşağıya yaz.');
    } catch (e) {
      if (!signal.aborted) manual(aiErrorText(e));
    }
  };

  useEffect(() => {
    if (start === 'barcode') openLive();
    else if (start === 'camera' || start === 'library') pick(start);
    else showResult(start, start.note);
    return () => abort.current?.abort();
    // Yalnızca açılışta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const edit = (i: number, next: ScanItem) => setItems((l) => l.map((x, j) => (j === i ? next : x)));
  const editName = (i: number, name: string) => {
    const pasted = parseFatsecret(name);
    if (pasted) showResult(pasted, pasted.note);
    else edit(i, { ...items[i], name });
  };
  const num = (i: number, f: keyof Per100 | 'grams') => {
    const key = `${i}.${f}`;
    return {
      value: draft?.key === key ? draft.text : show(items[i][f]),
      onChangeText: (text: string) => {
        setDraft({ key, text });
        edit(i, f === 'grams' ? setScanGrams(items[i], readNum(text)) : setScanValue(items[i], f, readNum(text)));
      },
      onBlur: () => setDraft(null),
      keyboardType: 'decimal-pad' as const,
    };
  };
  const ready = items.length > 0 && items.every((i) => i.name.trim() && i.grams > 0);
  const kcal = items.reduce((s, i) => s + i.kcal, 0);
  const add = () => {
    if (!ready) return;
    let next = data;
    for (const it of items) next = addScanItems(next, dayKey, [it], meal, learn && source !== 'own' && !(source === 'claude' && knownFood(it.name)));
    onClose();
    commit(next, `Eklendi: ${fmt(kcal)} kcal`);
  };

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.head}>
            <Text style={{ color: c.text, fontSize: 20, fontWeight: '800' }}>Fotoğraftan ekle</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Kapat">
              <Text style={{ color: c.text, fontSize: 20 }}>✕</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 12 }} keyboardShouldPersistTaps="handled">
            {live ? (
              <CameraView
                style={s.media}
                barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
                onBarcodeScanned={({ data: code }) => { onCode(code); }}
              />
            ) : photo ? <Image source={{ uri: photo }} style={s.media} resizeMode="cover" /> : null}
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              {busy && <ActivityIndicator color={c.leaf} />}
              <Text style={{ color: c.text, flex: 1, lineHeight: 20 }} accessibilityLiveRegion="polite">{status}</Text>
            </View>

            {items.map((it, i) => (
              <Card key={i}>
                <View style={ui.row}>
                  <Input value={it.name} onChangeText={(v) => editName(i, v)} placeholder="Yemeğin adı" accessibilityLabel="Yemeğin adı" style={{ flex: 1 }} />
                  {items.length > 1 && (
                    <Pressable
                      hitSlop={10} accessibilityLabel="Çıkar" style={{ justifyContent: 'center', paddingHorizontal: 6 }}
                      onPress={() => { setItems((l) => l.filter((_, j) => j !== i)); setBase((l) => l.filter((_, j) => j !== i)); setDraft(null); }}
                    >
                      <Text style={{ color: c.muted, fontSize: 16 }}>✕</Text>
                    </Pressable>
                  )}
                </View>
                <Text style={{ color: c.muted, fontSize: 13 }}>Miktar ({it.unit})</Text>
                <View style={[ui.row, { alignItems: 'center' }]}>
                  <Input {...num(i, 'grams')} accessibilityLabel={`Miktar (${it.unit})`} style={{ flex: 1 }} />
                  {([[0.5, '½'], [1, '1×'], [2, '2×']] as const).map(([m, l]) => (
                    <Chip key={l} label={l} onPress={() => { setDraft(null); edit(i, setScanGrams(it, base[i] * m)); }} />
                  ))}
                </View>
                <View style={ui.row}>
                  {FIELDS.map(([f, l]) => (
                    <View key={f} style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[ui.label, { color: c.muted }]}>{l}</Text>
                      <Input {...num(i, f)} accessibilityLabel={l} />
                    </View>
                  ))}
                </View>
              </Card>
            ))}

            {items.length > 0 && (
              <>
                {source === 'manual' && (
                  <Pressable accessibilityRole="link" onPress={() => Linking.openURL(fatsecretUrl(items[0].name))}>
                    <Text style={{ color: c.leaf, fontWeight: '600', textDecorationLine: 'underline' }}>FatSecret'te ara, bulduğun satırı ad kutusuna yapıştır</Text>
                  </Pressable>
                )}
                <Segmented options={MEAL_ORDER.map((m) => ({ value: m, label: MEALS[m] }))} value={meal} onChange={setMeal} />
                {source !== 'own' && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: c.text }}>Bir dahaki sefere tanı</Text>
                    <Switch value={learn} onValueChange={setLearn} trackColor={{ true: c.leaf }} />
                  </View>
                )}
                <Btn label={ready ? `${fmt(kcal)} kcal ekle` : 'Önce yemeğin adını yaz'} onPress={add} style={{ opacity: ready ? 1 : 0.5 }} />
              </>
            )}
            <View style={ui.row}>
              <Btn kind="ghost" label="Barkod" onPress={openLive} style={{ flex: 1 }} />
              <Btn kind="ghost" label="Fotoğraf" onPress={() => pick('camera')} style={{ flex: 1 }} />
              <Btn kind="ghost" label="Galeri" onPress={() => pick('library')} style={{ flex: 1 }} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  media: { width: '100%', height: 240, borderRadius: 14, overflow: 'hidden' },
});
