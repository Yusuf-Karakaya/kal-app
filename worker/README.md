# Kal ↔ FatSecret aracısı

FatSecret'in API'si gizli anahtarın tarayıcıda durmasına izin vermez. Bu küçük Cloudflare Worker istekleri imzalar ve kendi
FatSecret günlüğünü Kal'a aktarır. Hiçbir şey saklamaz: hesap onayı şifrelenip uygulamaya verilir, uygulama her istekte geri gönderir.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Yusuf-Karakaya/kal-app/tree/main/worker)

## Kurulum
1. [platform.fatsecret.com](https://platform.fatsecret.com/register) adresinde ücretsiz (Basic) hesap aç. API Keys sayfasından
   **OAuth 1.0** Consumer Key ve Consumer Secret değerlerini al (OAuth 2.0 olanlar çalışmaz).
2. Kal → Ayarlar → FatSecret bölümünde **Kod üret**.
3. Yukarıdaki düğmeyle kur ya da bu klasörde `npx wrangler deploy` çalıştır. Gizli değişkenler:

| Ad | Değer |
| --- | --- |
| `FS_KEY` | Consumer Key |
| `FS_SECRET` | Consumer Secret |
| `APP_CODE` | Kal'ın ürettiği kod (en az 12 karakter) |
| `ALLOW_ORIGIN` | İsteğe bağlı: yalnızca bu adresteki sayfa kullanabilsin |

4. Çıkan `…workers.dev` adresini Kal'a yapıştır, FatSecret'te izin ver, gösterilen kodu gir.

Tarayıcıda aracının adresini açınca `"ready": true` görünüyorsa ayarlar tamamdır. Testler: `npm test`.
