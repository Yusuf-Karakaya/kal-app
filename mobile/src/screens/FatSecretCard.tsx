// FatSecret günlüğünü bağlama (aracı sunucu: worker/ klasörü)
import React, { useState } from 'react';
import { Linking, Share, Text, View } from 'react-native';
import { Data, FsLink, fmt, fsConnected, fsCount, fsEmpty, fsFinish, fsNewCode, fsStale, fsStart, fsUrl } from '../data';
import { Btn, Card, Input, styles as ui, useTheme } from '../ui';

const DEPLOY = 'https://deploy.workers.cloudflare.com/?url=https://github.com/Yusuf-Karakaya/kal-app/tree/main/worker';

export function FsAttribution() {
  const c = useTheme();
  return (
    <Text accessibilityRole="link" onPress={() => Linking.openURL('https://platform.fatsecret.com')} style={{ color: c.leaf, fontSize: 12, textDecorationLine: 'underline' }}>
      Powered by fatsecret Platform API
    </Text>
  );
}

export default function FatSecretCard({ data, onSave, onSync, syncing, syncError }: {
  data: Data; onSave: (d: Data, msg?: string) => void; onSync: () => void; syncing: boolean; syncError: string;
}) {
  const c = useTheme();
  const f = data.fs;
  const [url, setUrl] = useState(f?.url ?? '');
  const [code, setCode] = useState(f?.code ?? '');
  const [verifier, setVerifier] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const muted = { color: c.muted, fontSize: 13, lineHeight: 19 } as const;
  const save = (fs: FsLink, text?: string) => onSave({ ...data, fs }, text);
  const step = async (fn: () => Promise<FsLink>, done?: string) => {
    if (busy) return;
    setBusy(true);
    setMsg('');
    try { save(await fn(), done); } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };
  const connected = fsConnected(data);
  const error = msg || syncError;
  const err = error ? <Text accessibilityRole="alert" style={{ color: c.over, fontSize: 13 }}>{error}</Text> : null;

  if (f && connected) {
    return (
      <Card title="FatSecret · bağlı">
        <Text style={muted}>
          FatSecret'e yazdıkların kendiliğinden gelir: Pazı'yı açınca hemen, açık kaldıkça dakikada bir bakılır. Aynı yemeği iki uygulamaya da yazma, iki kez sayılır.
          {f.last ? ` Son bakış: ${new Date(f.last).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.` : ''} {fmt(fsCount(data))} kayıt.
        </Text>
        {err}
        {fsEmpty(data) && <Text style={{ color: c.over, fontSize: 13, lineHeight: 19 }}>Son iki haftada hiç kayıt gelmedi. FatSecret uygulamasında hangi hesapla giriş yaptığına bak. Burada izin verdiğin hesap değilse bağlantıyı kes ve o hesapla yeniden izin ver.</Text>}
        <Btn label={syncing ? 'Alınıyor…' : 'Şimdi eşitle'} onPress={onSync} />
        <Btn kind="danger" label="Bağlantıyı kes" onPress={() => save({ url: f.url, code: f.code, skip: f.skip }, 'Bağlantı kesildi')} />
        <FsAttribution />
      </Card>
    );
  }
  if (f?.state) {
    return (
      <Card title="FatSecret">
        <Text style={muted}>Son adım: FatSecret'te kendi hesabınla giriş yapıp izin ver. Sayfada çıkan kodu buraya yaz.</Text>
        {err}
        <Btn label="FatSecret'te izin ver" onPress={() => { if (fsStale(f)) setMsg('İzin bağlantısının süresi dolmuş. Önce yenisini al.'); else Linking.openURL(f.authUrl!); }} />
        <Btn kind="ghost" label={busy ? 'Alınıyor…' : 'Yeni izin bağlantısı al'} onPress={() => { setVerifier(''); step(() => fsStart(f), 'Yeni bağlantı hazır, şimdi izin ver'); }} />
        <View style={ui.row}>
          <Input value={verifier} onChangeText={setVerifier} placeholder="Onay kodu" accessibilityLabel="Onay kodu" keyboardType="number-pad" style={{ flex: 1 }} />
          <Btn label={busy ? '…' : 'Bağla'} onPress={() => { if (verifier.trim()) step(() => fsFinish(f, verifier), 'FatSecret bağlandı').then(onSync); }} />
        </View>
        <Btn kind="ghost" label="Baştan başla" onPress={() => { setMsg(''); save({ url: f.url, code: f.code, skip: f.skip }); }} />
      </Card>
    );
  }
  if (f?.lost && f.url && f.code) {
    return (
      <Card title="FatSecret">
        <Text style={muted}>FatSecret'teki iznin geçersiz olmuş, yeni kayıtlar gelmiyor. Kurulum duruyor; yalnızca yeniden izin vermen yeterli.</Text>
        {err}
        <Btn label={busy ? 'Hazırlanıyor…' : 'Yeniden bağlan'} onPress={() => step(() => fsStart(f), 'Bağlantı hazır, şimdi izin ver')} />
        <Btn kind="ghost" label="Kurulumu baştan yap" onPress={() => { setMsg(''); save({ url: f.url, code: f.code, skip: f.skip }); }} />
      </Card>
    );
  }
  return (
    <Card title="FatSecret">
      <Text style={muted}>FatSecret uygulamasına yazdığın yemekler, kalori ve makrolarıyla günlüğüne aktarılır. Bir kez kurulur, ücretsizdir.</Text>
      {err}
      <Text style={{ color: c.text, lineHeight: 20 }}>1. platform.fatsecret.com adresinde ücretsiz (Basic) hesap aç; API Keys sayfasından OAuth 1.0 Consumer Key ve Consumer Secret değerlerini al.</Text>
      <Btn kind="ghost" label="FatSecret geliştirici sayfası" onPress={() => Linking.openURL('https://platform.fatsecret.com/register')} />
      <Text style={{ color: c.text, lineHeight: 20 }}>2. Uygulama kodu üret (web sürümünde kurduysan oradaki kodu yapıştır).</Text>
      <View style={ui.row}>
        <Input value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} accessibilityLabel="Uygulama kodu" style={{ flex: 1 }} />
        <Btn kind="ghost" label={code ? 'Paylaş' : 'Kod üret'} onPress={() => { if (code) Share.share({ message: code }); else { const k = fsNewCode(); setCode(k); save({ url: '', ...f, code: k }); } }} />
      </View>
      <Text style={{ color: c.text, lineHeight: 20 }}>3. Aracıyı Cloudflare'e kur; sorulan FS_KEY, FS_SECRET ve APP_CODE alanlarına anahtarı, gizli anahtarı ve bu kodu yaz.</Text>
      <Btn kind="ghost" label="Aracıyı Cloudflare'e kur" onPress={() => Linking.openURL(DEPLOY)} />
      <Text style={{ color: c.text, lineHeight: 20 }}>4. Cloudflare'in verdiği adresi yapıştır.</Text>
      <View style={ui.row}>
        <Input value={url} onChangeText={setUrl} placeholder="kal-fatsecret.….workers.dev" accessibilityLabel="Aracı adresi" autoCapitalize="none" autoCorrect={false} keyboardType="url" style={{ flex: 1 }} />
        <Btn label={busy ? '…' : 'Devam'} onPress={() => {
          const u = fsUrl(url);
          if (code.trim().length < 12) setMsg('Önce 2. adımdaki uygulama kodunu üret.');
          else if (!u) setMsg('Adresi Cloudflare\'de göründüğü gibi yapıştır (…workers.dev).');
          else step(() => fsStart({ ...f, url: u, code: code.trim() }));
        }} />
      </View>
      <Text style={{ color: c.muted, fontSize: 12, lineHeight: 17 }}>Anahtarlar yalnızca senin Cloudflare hesabında durur. Aracı hiçbir kaydı saklamaz.</Text>
    </Card>
  );
}
