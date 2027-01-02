<img src="app/icon-192.png" width="96" alt="Pazı simgesi: pazısı yaprak olan bir kol">

# Pazı: Kalori, Su, Antrenman ve Vücut Takibi

**Canlı adres:** https://yusuf-karakaya.github.io/kal-app/ (telefonda açıp "Ana ekrana ekle")

Günlük kalori, su, salon ve kettlebell antrenmanını takip eden, gün içinde hatırlatma bildirimleri gönderen uygulama.
İki sürümü var, ikisi de aynı veri biçimini kullanır. Sunucu ya da hesap gerekmez; veriler cihazında tutulur.

| Sürüm | Klasör | Bildirimler |
| --- | --- | --- |
| **Mobil uygulama** (React Native / Expo) | `mobile/` | Telefona planlanır, uygulama **kapalıyken de** gelir |
| **Web uygulaması** (PWA) | `app/` | Uygulama açıkken veya arka plandayken gelir |

<p><em>Ekran görüntüleri örnek verilerle alınmıştır.</em></p>
<p>
  <img src="docs/akilli-kayit.png" width="250" alt="Ne yediğini yazınca kalori ve makroları hesaplayan kayıt kutusu">
  <img src="docs/ilerleme.png" width="250" alt="Kilo trendi ve gerçek harcama tahmini">
  <img src="docs/koyu-tema.png" width="250" alt="Koyu tema">
</p>

Adı hem kol kasından hem de yeşil yapraklı sebzeden gelir: uygulamanın iki yarısı, antrenman ve yemek. Depo ve kod içindeki adı `kal`'dır.

## Özellikler

### Ne yediğini yaz, gerisini o hesaplasın
Sektördeki en hızlı kayıt yöntemi (Amy, PlateLens vb.): yemeği düz cümleyle yazarsın, uygulama
kalori, protein, karbonhidrat ve yağı hesaplar.

> *"kahvaltıda 2 haşlanmış yumurta, yarım simit, 1 dilim kaşar ve 2 bardak çay içtim"*
> → 4 kalem, 394 kcal, 23 g protein; öğün otomatik "Kahvaltı", çay su hedefine 180 ml olarak sayılır.

- **3900+ yemek ve içecek, 11.500+ ad**: kahvaltılıklar, çorbalar, ev ve yöresel yemekler (kuzu tandır, beyti,
  etli ekmek, keşkek, sini köftesi, çerkez tavuğu…), her sebzenin zeytinyağlısı/etlisi/kızartması/közü/çorbası/
  dolması, 50 balığın ızgara/tava/buğulama/fırın hâli, et ve tavuk parçalarının pişirme çeşitleri, "patatesli tavuk",
  "ayvalı kuzu" gibi ev yemekleri, iç×hamur çeşitleri (ıspanaklı su böreği, kıymalı gözleme, kaşarlı mantarlı tost…),
  pilav ve makarna çeşitleri, kebaplar, köfteler, tatlılar, meyveli içecek ve tatlılar, çaylar, sütlü kahveler.
  Değerler 100 g başına; TürKomp ve USDA FoodData Central temel alınarak tipik tariflerden hesaplanmış tahminlerdir.
- **Temel besinler resmî tablolardan**: et, tavuk, balık, sebze, bakliyat ve tahılların çiğ, haşlanmış, fırında ve ızgara
  hâlleri ayrı ayrı (*haşlanmış tavuk göğsü, buharda brokoli, çiğ pirinç, közlenmiş mısır*); peynirler, yağlar, baharatlar,
  kuruyemişler, içkiler. Alman BLS 4.0 ve USDA SR Legacy değerleri.
- **Türk markaları**: Ülker, Eti, Torku, Şölen, Tadım, Nestlé, Pınar, Sütaş, Namet, Uno, Dardanel… paket ürünleri
  ambalajdaki besin tablosuna göre (*1 eti tutku, 2 dilim uno tost ekmeği, 1 kutu dardanel ton*).
- **Zincir restoranlar**: Tavuk Dünyası, Usta Dönerci, Komagene, Sbarro ve Mado ürünleri
  (*tavuk dünyası kremantar, komagene dürüm*).
- **Sos ve niteleyiciler**: *körili, kremalı, kaşarlı, sucuklu, ballı, tereyağlı, kızarmış/pane* gibi ekler
  yemeğin üstüne eklenir ("körili tavuk sote" → tavuk sote + köri sosu). *-sız/-süz* yokluk bildirir (*misosuz*).
- **Yazım hatası toleransı**: *tavkk sote, mercimel çorbası, lahmacum, iskendr* doğru yemeğe eşleşir.
- **Her yemeğe bir değer**: veritabanında olmayan bir yemek türüne göre tahmin edilir (*alıç tatlısı* → tatlı
  ortalaması, "tahmini" etiketiyle). Hiçbir türe uymuyorsa ortalama bir porsiyon önerilir; doğrusunu yazarsan öğrenir.
- **Türkçe anlama**: yazıyla sayılar (*iki, yarım, bir buçuk*), ölçüler (*su bardağı, yemek kaşığı, dilim,
  kase, 150 gr, 330 ml*), ekli kelimeler (*ekmeği, çayı*), Türkçe karaktersiz yazım (*corba, yogurt*),
  adetle yazım (*5 tane kanat, 10 adet zeytin, 3-4 tane badem, 2 adet 50 gramlık köfte*: her yemeğin parça ağırlığıyla),
  sonda yazılan miktar (*pizza 2 dilim, yulaf 40 gr süt 200 ml*), niteleyiciler (*peynirli tost* → tost).
- **Öğrenir**: tanımadığı yemeğin kalorisini bir kez yazarsın, bir dahaki sefere kendisi hesaplar.
- **Hızlı tekrar**: son yediklerin tek dokunuşla eklenir; dünkü öğünü "↻ Dün" ile tekrarlarsın.
- **Düzenleme**: kayda dokunup porsiyonu ½×, 1,5×, 2× yaparsın ya da başka öğüne taşırsın.

### Tek dokunuşla öğün
Bugün sekmesinin üstündeki kart o saatin öğününü sorar. Yazmadan seçersin: **Plandakini yedim**, **Dünkünün aynısı**,
**Her zamanki** (son 30 günde en az iki kez yenen) ya da ayrıntısız **Hafif / Orta / Ağır**. Porsiyon Az, Normal, Çok olarak ayarlanır,
yanlış basılırsa **Geri al** vardır. Girilmemiş öğünler kartın altında görünür. **Yapıştır** düğmesi panodaki metni yemek kutusuna alır.

### Fotoğraf, barkod ve paket
Listede olmayan bir şey yediğinde **Fotoğraf çek** ya da **Galeriden seç** dersin. Uygulama sırayla dener:

1. **Barkod**: önce daha önce kaydettiğin ürünler, sonra [Open Food Facts](https://world.openfoodfacts.org).
2. **Claude**: tabaktaki yemeği ya da paketi tanır, porsiyonu ve makroları tahmin eder. claude.ai sayfasında kendi
   hesabınla, web sitesinde ve mobilde Ayarlar'a yazdığın kendi API anahtarınla çalışır. Anahtar yoksa bu adım atlanır.
3. **Besin tablosu** (web): paketin arkasındaki tablo cihazda okunur, fotoğraf hiçbir yere gitmez. Okuyucu ilk kullanımda
   bir kez iner (yaklaşık 11 MB) ve sonra internetsiz çalışır. Tablo yan dursa, koyu zeminli ya da iki sütunlu olsa da 100 g
   değerleri alınır; kalori ile makrolar (ve varsa porsiyon sütunu) birbirini tutmuyorsa uyarı çıkar. Tablonun kesilmiş
   görüntüsü rakamların üstünde durur.
4. **Elle**: hiçbiri olmazsa değerleri yazarsın.

Sonuç kaydedilmeden önce her zaman düzenlenebilir; miktarı değiştirince kalori ve makrolar birlikte değişir.
Barkodla bulunan ya da daha önce kaydedilen ürünün fotoğrafında besin tablosu da görünüyorsa ikisi karşılaştırılır; farklıysa
paketteki değerler yazılır. Kaydettiğin yemekleri Ayarlar'daki **Kaydettiğin yemekler** bölümünden düzeltebilir ya da silebilirsin.

"Bir dahaki sefere tanı" açıksa ürün adıyla ve barkoduyla kişisel listene eklenir. Mobilde barkod canlı kamerayla okunur.
API anahtarı yedeğe girmez; mobilde telefonun güvenli deposunda durur.

### FatSecret bağlantısı
FatSecret uygulamasına yazdığın yemekler kalori ve makrolarıyla günlüğe aktarılır. Ayarlar → **FatSecret** bölümündeki adımlarla
bir kez kurulur; anahtarlar kendi ücretsiz Cloudflare hesabında duran küçük aracıda kalır (bkz. [`worker/`](worker/README.md)).

- Bağlanınca son 14 gün okunur. Sonrası kendiliğinden gelir: Pazı açılınca ya da Pazı'ya dönünce hemen, 15 saniye sonra bir kez daha,
  açık kaldıkça dakikada bir. Pazı kapalıyken okunamaz (iPhone ana ekran uygulamalarını arka planda çalıştırmaz).
- **Bugün** sekmesinde, kalori halkasının altında kaç kayıt geldiği ve son bakış saati yazar; **Şimdi al** ile beklemeden bakılır.
  Ulaşılamazsa, izin geçersiz olursa ya da iki hafta hiç kayıt gelmezse (başka hesap açık olabilir) orada söylenir.
- FatSecret'te düzeltilen ya da silinen kayıt burada da düzelir. Burada değiştirdiğin porsiyon ve öğün korunur, sildiğin geri gelmez.
- Aynı yemeği iki uygulamaya da yazma; iki kez sayılır.
- Bağlantı bilgileri yedeğe girmez. FatSecret kuralı gereği aktarılan günler her gün yeniden okunur.
- Ücretsiz planda FatSecret'in arama veritabanı yalnızca ABD ürünlerini içerir, bu yüzden arama eklenmedi; kendi günlüğün ise
  Türkçe kayıtlarla birlikte gelir. Bağlamadan da tanınmayan yemekte **FatSecret'te ara** bağlantısı çıkar; oradaki
  "her 100 g - Kaloriler: 179kcal | Yağ: …" satırını yemek kutusuna yapıştırınca değerler okunur.

### Yeni simgeye geçiş (iPhone)
iPhone, ana ekrana eklenmiş bir uygulamanın adını ve simgesini değiştirmez; yeniden eklenen uygulamanın kayıt alanı da ayrıdır.
Eski simgeyle açınca **Bugün** sekmesinde bir kart çıkar: **Yeni simgeye geç** bütün kayıtları (FatSecret bağlantısıyla; parola kilidi açıksa
şifreli) panoya koyar ve Safari'yi açar, Safari ana ekrana ekleme adımlarını gösterir, yeni simgede **Yapıştır** kayıtları alır ve panoyu temizler.
Eski simge, kayıtlar yenisinde görülmeden silinmemelidir. Ertelenirse aynı düğme Ayarlar'ın en altında durur.

### Hızlı bağlantılar
`https://yusuf-karakaya.github.io/kal-app/app/` adresinin sonuna eklenenler doğrudan ilgili yeri açar: `#foto` fotoğraf penceresi, `#yaz` yemek kutusu, `#yaz=2%20yumurta` metni yazılmış kutu, `#kahvalti` `#ogle` `#aksam` o öğünün kartı, `#su-250` 250 ml su ekler.
iPhone'da bağlantılar Safari'de açılır ve Safari'nin kayıtları ana ekrandaki Pazı'dan ayrıdır; orada hiç kayıt yoksa sayfa bunu söyler.
`widget/` klasöründeki iPhone widget'ı (Claude uygulaması için) o günün antrenmanını, kolay menünün öğünlerini, saati gelen
takviyeyi ve "Bugün/Yarın neredesin?" seçimini gösterir; hepsi tek dokunuşla işaretlenir. Ofis seçilince salon kısalır, öğle yemekhaneye
döner. "Başka" plan dışı yiyecekleri, salon adına dokunmak o günün hareketlerini açar. Kayıtlar widget'ta durur; Foto ya da Yaz
bağlantısı açılınca uygulamaya aktarılır, aynı kayıt iki kez yazılmaz. Menü, kalori ve program başlangıcı `widget.js`'in
başındaki sabitlerdedir; uygulamada menüyü değiştirirsen widget bunu bilmez.

### Makrolar ve hedefler
- Mifflin-St Jeor ile günlük harcama; amaca göre kalori hedefi (hızlı/yavaş kilo verme, koruma, alma).
- Protein kilo başına 1,6–1,8 g, yağ kalorinin %28'i, kalanı karbonhidrat. Hepsi elle de değiştirilebilir.
- **Antrenman günü artışı:** Kettlebell, salon, basketbol gibi antrenman günlerinde kalori hedefine yakılan tahmini kalorinin
  yarısı (150–450 kcal), proteine kilo başına +0,25 g (en fazla 30 g) eklenir; ek kalorinin kalanı karbonhidrata gider.
  Yakılanın tamamını geri yemek açığı siler; yarısı toparlanmayı ve performansı korurken kilo kaybını sürdürür.
  Bugün ve sonrası için planlanan, geçmiş günler için yapılan antrenman sayılır; "Gitmedim" denince artış kalkar.
  Bugün halkasında "antrenman +X" olarak görünür; Ayarlar'dan kapatılabilir.
- Su hedefi kilo başına 35 ml + aktivite payı.

### Su ve içecekler
- +200 / +330 / +500 ml düğmeleri ve çay, kahve, ayran, süt, meyve suyu, kola gibi içecekler.
- Her içecek sıvı dengesine **hidrasyon oranıyla** sayılır (su %100, çay %90, kahve %80, alkol %0);
  kalorisi varsa kaloriye de eklenir.

### İlerleme
- **Hedef planı**: şu anki kilon, hedef kilon ve süre -> günlük kalori, protein ve haftalık beklenen kilo. En fazla haftada vücut
  ağırlığının %1'i ve günde 1000 kcal açık; istenen daha hızlıysa plan güvenli sınırda kurulur ve gerçekçi tarih yazılır.
  Protein kilo başına 2 g. Diyet planındaki porsiyonlar, alışveriş listesi ve pazar hazırlığı o günün hedefine göre ayarlanır.
  İki haftadan sonra plan çizgisinden sapınca gerçek harcamana göre yeni hedef önerir; bitince koruma kalorisine geçirir.
- **Kilo trendi**: günlük tartılar üstel hareketli ortalamayla yumuşatılır (su/tuz dalgalanması gizlenir),
  haftalık değişim hızı ve hedef kiloya tahmini varış tarihi gösterilir.
- **Gerçek harcama (uyarlanır hedef)**: MacroFactor'daki yöntem. Son 3 haftanın kayıtları ve kilo trendinden
  gerçek günlük harcaman hesaplanır, kalori hedefini tek dokunuşla buna göre günceller.
- 7 günlük kalori ve su grafikleri, ortalamalar, **seriler** (su hedefi ve kayıt).

### Öneriler ve hatırlatmalar
- Günlük öneriler: su planının gerisinde misin, protein eksik mi (kalan kaloriye uyan yüksek proteinli
  yemekler önerilir), hedef aşıldı mı, kilo çok mu hızlı gidiyor.
- Su hatırlatıcısı son içtiğin andan itibaren sayar ve hedefe ulaşınca susar; öğün hatırlatıcısı
  yalnızca o öğün girilmemişse gelir; gün sonu özeti ve tartılma hatırlatıcısı.
- Sabah bildirimi günün antrenmanını ve kahvaltıyı, 20:30 bildirimi yarının antrenmanını, ofis/ev seçimini ve buzluktan
  çıkarılacakları söyler (Ayarlar'dan kapatılır). Web sürümünde bildirim yalnızca uygulama açıkken gelir.
- Su bildirimindeki **"+200 ml içtim"** butonu uygulamayı açmadan su ekler.

### Günün kartı (Bugün sekmesi)
- Bugünün antrenmanı ve süresi, **Başla** düğmesi, kaçan salon günü (Yapmıştım / Bugüne al / Atla), pişirme günü hatırlatması.
- **Bugün / Yarın** için **Evdeyim / Ofis / Ofis, dışarıda** seçimi: ofis gününde öğle yemekhaneye ya da dışarı menüsüne döner,
  salon antrenmanı kısa sürüme geçer. "Tam antrenman yapacağım" ve "Salonu başka güne al" ile değiştirilir.

### Salon programı (Antrenman sekmesi)
- Pazı'yı önceden kullanıyorsan program ve kolay menü bir kez kendiliğinden kurulur (Perşembe ve sonrasında gelecek Pazartesi için);
  Bugün sekmesindeki karttan **Eski programa dön** ile geri alınır. Yeni kurulumda yalnızca sorulur.
- 8 haftalık, haftada 3 gün (2–4 seçilebilir): **A** göğüs ve sırt (bacak yok), **B** tendon, omuz ve sırt + 2 set RDL,
  **C** tendon, üst vücut ve kol + 2 set yavaş leg press. Üst vücut ağırlıklı; bacak koruma düzeyinde. Kilo verirken kası ve kuvveti korumak için kurulmuştur.
- 1. hafta alışma (2 set), 5. hafta hafif, diğerleri yükleme. Basketbol gibi bir aktiviteden önceki güne bacaksız seans gelir.
- Her harekette kilo ve tekrar yazılır; uygulama sonraki hedefi söyler (tekrar aralığı dolunca ağırlık artar, takılınca azalır).
- **Tam / Kısa** sürüm, makine doluysa alternatif hareket, salona gidilemeyen gün için evde tek kettlebell sürümü.
- Yaklaşım Ağırsağlam'ın herkese açık ilkelerinden (temel hareketler, düzenli artış) ve ACSM 2026 direnç antrenmanı
  önerilerinden yararlanır; hareket seçimi ve metin bu projeye aittir, kanalın hazır programı değildir.

### Tendon çalışması (salon programının içinde)
- **B ve C** seanslarının başında, ısınmadan hemen sonra: **Aşil İtişi** (5 set, bacak başına 6 × 3 sn) ve **Diz Tendonu İtişi** (3 set).
  Sabit bir ağırlığa karşı kısa ve çok güçlü itişlerdir. Dirsek B'de, omuz A ve C'de tutulur; C'nin ısınmasında Cossack bekleme,
  yürüyüş günlerinde 7 dakikalık kalça ve duruş çalışması vardır.
- Doz artar: 1. hafta 3 set ve 10 üzerinden 7 güç, 2. hafta 4 set ve 8 güç, 3. haftadan itibaren 5 set ve 9 güç. 5. hafta hafiftir,
  12. haftadan sonra 3 set yeter. Ağrı 10 üzerinden 3'ü geçerse güç yarıya iner.
- Aşil ve diz çalışması basketbol gibi bir aktiviteden önceki gün, o gün ve ertesi gün çıkar; iki ağır seans arasında en az 48 saat kalır.
- **Başlat** tam ekran sayacı açar: hazırlan, it, bırak, dinlen. Sıradaki bacağı söyler, biten seti işaretler, sonraki bekleme
  hareketine geçer. Ekran açık kalır; uygulamadan çıkılınca sayaç durur, set boşuna yazılmaz.
- Haftanın kartı Aşil, diz, dirsek ve omuz setlerini sayar. "Tendon çalışması: neden böyle" bölümü kaynakları ve kanıtın sınırlarını anlatır.

### Kettlebell Haftası (Antrenman sekmesi)
- Tek kettlebell ile 7 günlük program: alt vücut, üst vücut, aktif dinlenme, tüm vücut güç,
  ön kol & core, metcon, tam dinlenme. Kettlebell ağırlığı ayarlardan değiştirilebilir.
- Her set için dokun-işaretle; set işaretlenince o hareketin dinlenme sayacı başlar (sesli/titreşimli).
- Form ipuçları ve her hareket için YouTube Shorts video araması.
- Haftalık ilerleme, geçmiş haftalara gezinme, yakılan kalori tahmini (MET tabanlı).
- **Su ve yemekle bağlantılı:** antrenman yapılan gün su hedefi 500 ml artar; antrenman ve protein önerileri gelir.
- **İki program, tek dokunuşla geçiş:**
  - *Dengeli:* orijinal program; alt vücut ağırlıklı (ön/arka bacak ve kalça haftada 20+ set).
  - *Üst vücut odaklı:* göğüs, sırt, omuz ve kollar haftada 12–22 sete çıkar; bacaklar 4–8 setle yalnızca
    korunur (büyümez). Bacak kalınlaşsın istemeyen ama üst vücudu geliştirmek isteyenler için.
    Bacaklar toplam yağ oranı düştükçe incelir; bölgesel yağ yakmak mümkün değildir.
  - Program değişince önceki kayıtlar silinmez; kas haritası her iki programın setlerini de sayar.
- **Salon ve güne özel aktiviteler:** Antrenman sekmesinde **+ Bu güne aktivite ekle** ile o güne salon, basketbol, koşu,
  yüzme vb. eklenir. Bugün ya da geçmiş bir güne eklenen aktivite "gittim" olarak işaretlenir. Yalnızca o güne eklenir, haftaya
  tekrar etmez ve **Sil** ile kaldırılır. Salon kartında **Salon A / Salon B / Serbest** programı seçilir. Seçilmezse haftanın
  ilk salonu A, ikincisi B olur. Salon günü kettlebell isteğe bağlı olur, bacak ve sıçramalı hareketler çıkar. Ertesi gün
  toparlanma hareketleri eklenir. Plan sekmesinde antrenman sonrası whey + muz eklenir; kalori ve kas haritası buna göre
  hesaplanır. Her hafta tekrarlanan salon günü için Ayarlar → Düzenli aktiviteler'den "Salon" türü seçilir.
- **Düzenli aktiviteler (ör. Salı basketbol antrenmanı):** Ayarlar → Düzenli aktiviteler'den ad, tür (basketbol,
  futbol, koşu, bisiklet, yüzme, diğer), gün ve süre düzenlenir. Antrenman sekmesinde o günün kartında
  **Gittim** (tik) ve **Gitmedim / Gitmeyeceğim** düğmeleri var. Aktivitenin performansını korumak için
  (yorgunluk şut isabetini ve sıçramayı düşürür; kas hasarı sprint/yön değiştirmeyi 48 saate kadar etkiler):
  - *Önceki gün:* bacak hareketleri yarıya iner, sıçramalı hareketler çıkar; basketbolda triseps ve kavrama
    hareketlerinden birer set düşer. Hiçbir sette tükenişe gidilmez (2–3 tekrar yedek).
  - *Aktivite günü:* kettlebell yalnızca aktiviteden **sonra** ve isteğe bağlı; bacak, sıçrama, kavrama/ön kol ve
    triseps hareketleri çıkar; başa 10 dk basketbol öncesi ısınma eklenir.
  - *Sonraki gün (gidildiyse):* bacak/sıçrama hareketleri çıkar, toparlanma hareketleri eklenir.
  - O hafta gidildiyse üst vücut programındaki bacak koruma squat'ı atlanır.
  - "Gitmedim / Gitmeyeceğim" seçilirse önceki gün, o gün ve sonraki gün normal programa döner.
  - Kalori (MET), su hedefi ve kas haritası yalnızca "Gittim" işaretlenince hesaba katılır; ileri bir tarih "gittim"
    olarak işaretlenemez.

### Haftalık diyet planı (Plan sekmesi)
Önceki "Haftalık diyet planı" uygulamasındaki özellikler bu uygulamaya taşındı:
- **Kolay menü / Çeşitli menü:** Kolay menü altı yemekle döner; Pazar ~50 dk ve Çarşamba ~30 dk pişirme yeter. Her yemeğin kısa
  tarifi öğün kartında, pişirme miktarları Hazırlık'tadır. Porsiyonlar günün hedefine göre ayarlanır.
- **Gün:** 7 günlük öğün planı; her öğünün malzemeleri gram/adet olarak, kcal, protein, karbonhidrat, yağ ve **lif** değeriyle.
  "Yedim" kutusu öğünü Bugün sekmesindeki kayıtlara ekler (işaret kaldırılınca çıkarır). Takviyeler
  (kreatin, Omega-3, D vitamini, magnezyum; isteğe bağlı folik asit ve bromelain) alınma saatine göre gruplanır; sırası gelen
  Bugün kartında tek dokunuşla "Aldım" denir. Hangilerinin kullanıldığı aynı kartta seçilir.
- **Gün türü:** Antrenman programından ve düzenli aktivitelerden gelir. Antrenman günü whey + muz, basketbol günü öncesi
  muz + hurma, sonrası whey + süt eklenir.
- **Ofis günleri ve öğle yemeği:** "Her hafta ofis" işaretli günlerde öğle varsayılan olarak yemekhanede (tabak kuralıyla); diğer
  öğle ve akşamlar pazar hazırlığı kutularından. Öğle kartındaki **Kutu / Yemekhane / Dışarıda** seçimiyle o gün için değiştirilir.
  **Dışarıda** seçilince plana uyan menülerden biri seçilir (ızgara + salata + ayran, çorba + ızgara + yarım pilav, tavuk dürüm,
  esnaf lokantası, ızgara balık…); miktarlar, kalori ve dışarıda yerken kuralları gösterilir. Öğle değişince eski öğle kaydı
  günlükten çıkarılır; dışarıda ya da yemekhanede yenen öğünler alışveriş listesine girmez.
- **Haftalık denge:** Plan yenenlere göre kalan günleri düzenler. Öğlen balık yendiyse (dışarıda balık menüsü ya da Bugün'e
  yazılan balık) akşamki balık kutusu haftanın ileriki bir gününün tavuk kutusuyla yer değiştirir; pişmiş kutular boşa gitmez.
  Hafta boyunca balık, planın kendi balık sayısını (en az 3) aşarsa kalan balık kutusu tavuğa döner (balık kutusu dondurucuda
  kalır). Geçen günlerde plandan fazla yendiyse fark kalan günlere bölünür: akşam ve evden öğle kutularındaki karbonhidrat
  azaltılır (en fazla %50, günde en fazla 300 kcal). Değişiklikler öğün kartında ve "Haftalık denge" kartında yazar.
- **Hazırlık:** Pazar günü pişirilecek miktarlar (çiğ ağırlık), hangi kutunun hangi gün yeneceği ve buzdolabı/dondurucu
  ayrımı, adım adım akış, saklama kuralları.
- **Alışveriş:** **Listeyi paylaş** ile Notlar'a ya da mesaja gönderilir; gelecek haftanın listesi de açılır. Haftalık liste (7 günlük toplam, gruplu; haftalık dengeye göre güncel); işaretler o hafta için
  saklanır. **Kendi ürünlerim** bölümüne plan dışı ürünler (ad + miktar) eklenir, işaretlenir, silinir; geçen haftanın
  ürünleri tek dokunuşla bu haftaya kopyalanır.
- **Hafta:** Günlük kcal/protein/lif, haftalık ortalama, tahmini harcama, açık ve beklenen kilo kaybı
  ve diyet kuralları.

### Vücut: kas haritası ve vücut prototipi (Vücut sekmesi)
- **Hangi kasları geliştiriyorsun:** her kettlebell hareketi çalıştırdığı kaslara eşlenir (ana kas 1,
  yardımcı kas 0,5). Yaptığın setlerden 15 kas grubu için haftalık **etkili set** hesaplanır ve kas
  gelişimi için önerilen 10–20 set/hafta aralığıyla karşılaştırılır.
- **Vücut prototipi:** önden ve arkadan çizilen bir vücut. Kaslar bu haftaki çalışmana göre renklenir;
  omuz, bel, kol ve bacak genişliği yağ oranına ve son 4 haftadaki antrenmanlarına göre değişir.
  Bir kasa dokununca o hafta kaç set yaptığını ve hangi hareketlerin çalıştırdığını görürsün.
- **Hedef görünümü:** hedef kilona yağsız kütleni koruyarak indiğinde ve programı eksiksiz yaptığında
  vücudunun nasıl görüneceğini gösterir.
- **Vücut ölçüleri:** bel, boyun, kalça, göğüs, pazı, uyluk. Yağ oranı ABD Donanması yöntemiyle (ölçü
  yoksa boy-kilodan kaba tahmin), yağsız kütle, beden kitle indeksi, FFMI ve bel/boy oranı hesaplanır.
- **Program analizi:** mevcut kettlebell programı baldırı neredeyse hiç, bisepsi az çalıştırıyor; uygulama
  bunlar için ek hareket önerir.
- **Kilo değişimi çizime yansır:** bel ölçüsü yoksa yağ oranı boy-kilodan; varsa ölçüden hesaplanır ve son
  ölçüden sonraki kilo değişimi (yağsız kütle korunarak) yağ olarak sayılır. Yeni bel ölçüsü girilince kesinleşir.
- Erkek ve kadın için ayrı anatomik çizimler (önden/arkadan, kas kas ayrılmış). Prototip temsilidir; gerçek vücut
  şeklini değil, ölçülerden ve antrenmanlardan çıkan eğilimi gösterir.

### Gizlilik ve parola kilidi
- **Kod herkese açık, verilerin değil.** Yediklerin, kilon, antrenmanların ve profilin yalnızca kendi
  cihazında (tarayıcının yerel depolaması / telefonun uygulama alanı) tutulur; hiçbir sunucuya,
  GitHub'a ya da başka bir yere gönderilmez. Tek istisna senin başlattığın sorgular: okuttuğun barkodun numarası
  Open Food Facts'e, Claude'u açtıysan çektiğin fotoğraf Claude'a gider. Uygulamada analiz, reklam ya da izleme kodu yoktur.
- **Parola kilidi (web):** Ayarlar → Parola kilidi ile açılır. Cihazdaki tüm kayıtlar ve aldığın yedekler
  AES-256-GCM ile şifrelenir; anahtar paroladan PBKDF2-SHA256 (300.000 tur) ile türetilir. Parola hiçbir
  yere kaydedilmez, uygulama her açılışta sorar. Parolayı unutursan veriler açılamaz.
- Mobil uygulamada veriler işletim sisteminin uygulamaya özel korumalı alanında durur.

### Diğer
- Hesap ve sunucu yok. Web ve mobil arasında yedek metniyle taşınır.
- Çevrimdışı çalışır, açık/koyu tema.

## Mobil uygulama (Expo)

Bildirimler telefonun kendi zamanlayıcısına önceden planlanır (bugün ve yarın için). Her su/yemek
kaydında ve uygulama her açıldığında yeniden hesaplanır. Böylece uygulama kapalıyken de:

- su hatırlatması, son içtiğin sudan itibaren seçtiğin aralıkla gelir, hedefe ulaşınca o gün durur;
- öğün hatırlatması, o öğünü henüz girmediysen gelir;
- gün sonu özeti, o ana kadarki toplamlarla gelir.

Su bildirimindeki **“+200 ml içtim” / “+500 ml içtim”** butonları suyu doğrudan ekler.

### Telefonda denemek (en hızlısı: Expo Go)

1. Telefona **Expo Go** uygulamasını kur (App Store / Google Play).
2. Bilgisayarda:
   ```bash
   cd mobile
   npm install
   npx expo start
   ```
3. Ekrandaki QR kodu telefonla okut (Android: Expo Go içinden, iPhone: Kamera ile).
4. Ayarlar sekmesinden hedeflerini gir ve **Bildirimlere izin ver**.

### Kalıcı kurulum (APK / App Store)

Expo Go'ya bağlı kalmadan telefona kurmak için EAS Build kullan (ücretsiz Expo hesabı gerekir):

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview   # indirilebilir APK verir
```

iPhone'a kurulum için Apple Developer hesabı gerekir (`--platform ios`).

Bilgisayarda tarayıcıda önizlemek için: `npx expo start --web` (bildirimler web'de çalışmaz).

### Kod yapısı

```
mobile/
  src/core/                  web ve mobilin ORTAK çekirdeği (TypeScript, platformdan bağımsız)
    foods.ts                 yemek/içecek veritabanı (temel)
    foods_ext.ts             genişletilmiş veritabanı: yöresel, dünya mutfağı, markalar, ek adlar
    foods_brands.ts          Türk markalarının paket ürünleri (Open Food Facts verisiyle)
    foods_chains.ts          zincir restoran ürünleri (zincirlerin besin değeri tabloları)
    foods_basic.ts           temel besinler, resmî tablolardan (tools/gen_basics.py ile üretilir, elle düzenlenmez)
    foods_pieces.ts          "tane/adet" için parça ağırlıkları
    foods_gen.ts             tarif şablonlarından üretilmiş ~2500 yemek (tools/gen_foods.py ile yeniden üretilir)
    plan.ts                  haftalık diyet planı: öğünler, kutular, alışveriş listesi, takviyeler
    parse.ts                 Türkçe doğal dil ayrıştırıcı
    model.ts                 veri modeli, hedef ve makro hesapları, kayıt işlemleri
    insights.ts              kilo trendi, harcama tahmini, seriler, öneriler
    menu.ts                  kolay menü: yemekler, tarifler, pişirme günleri
    supps.ts                 takviyeler: saatleri, notları, işaretleme
    gym.ts                   salon programı: seanslar, dönemler, ağırlık önerisi
    tendon.ts                tendon hareketleri, haftalık doz, bekleme sayacının akışı, kaynaklar
    workout.ts               Kettlebell Haftası programı ve antrenman takibi
    start.ts                 programın ve kolay menünün birlikte başlaması, kendiliğinden başlatma ve geri alma
    fatsecret.ts             FatSecret günlüğünü alma ve kendiliğinden eşitleme (web ve mobil ortak)
    body.ts                  kas haritası, vücut kompozisyonu, vücut prototipi (SVG)
    core.test.ts             testler: npm run test:core
  App.tsx                    sekmeler, veri akışı, bildirim butonlarının işlenmesi
  src/data.ts                AsyncStorage + çekirdeğin dışa aktarımı
  src/notifications.ts       bildirim izinleri, kanal/buton tanımları, planlama
  src/ui.tsx                 tema (açık/koyu) ve ortak bileşenler
  src/screens/               Bugün, Antrenman, Vücut, İlerleme, Ayarlar ekranları
app/
  core.js                    çekirdeğin derlenmiş hali (elle düzenlenmez)
  index.html, app.js, day.js, hold.js (bekleme sayacı), goal.js, quick.js, scan.js, fs.js, style.css, sw.js
  move.js                    yeni simgeye geçiş kartı, ad ve sürüm satırı
  icon.svg, icon-*.png       simge; tools/icons.mjs çizer, elle düzenlenmez
tools/
  check.sh                   bütün hızlı denetimler aynı anda
  release.sh                 herkese açık depoya aktarma ve yayın; sonucu doğrular
  icons.mjs                  simgenin çizimi, web ve telefon boyutları
  build_single.py            tek dosyalık sürüm
tools/checks/                tarayıcıda çalışan denetimler (Playwright ister)
  app.mjs                    bütün sekmeler, kayıt akışı, antrenman, tek dosyalık sürüm, internetsiz açılış
  fatsecret.mjs              FatSecret kaydı kendiliğinden geliyor mu (gerçek aracı kodu + sahte FatSecret)
  start.mjs                  programın kendiliğinden başlaması ve geri alınması
  move.mjs                   eski simgeden yenisine geçiş, ad ve simge dosyaları
  mobile.mjs <klasör>        telefon uygulamasının `npx expo export --platform web` çıktısı
  widget.py <klasör>         widget, haftanın farklı anlarında
```

Barkod ve etiket okuma kitaplıkları `app/vendor/` içindedir; `cd tools/scan-lib && npm install && npm run build` ile yeniden üretilir.
Yazıyı PP-OCRv6 modeli (PaddleOCR, Apache-2.0) ONNX Runtime Web (MIT) üzerinde okur (`tools/scan-lib/label-ocr.mjs`); satırları tabloya
çevirip sınayan kısım `mobile/src/core/label.ts` içindedir.

Bir değişiklikten sonra `tools/check.sh` çekirdeği derler, testleri ve bütün tarayıcı denetimlerini koşar.
Yayınlamadan önce `app/sw.js` içindeki `CACHE` sürümünü bir artır.

## Web uygulaması (PWA)

Özellikler mobil sürümle aynıdır ve aynı çekirdeği kullanır. Çevrimdışı çalışır.

```bash
cd app
python3 -m http.server 8080   # http://localhost:8080
```

Telefonda kullanmak için `app/` klasörünü HTTPS veren bir statik barındırmaya (Netlify, Vercel,
herkese açık bir repoda GitHub Pages) yükle, adresi aç ve **“Ana ekrana ekle”** de.
iPhone'da bildirimler yalnızca ana ekrana eklenmiş uygulamada çalışır (iOS 16.4+).

Web sürümünde bildirimler uygulama açıkken ya da arka planda çalışırken gelir. Bildirim izni yoksa
hatırlatmalar sayfanın üstünde kart olarak çıkar.

`python3 tools/build_single.py dist/kal.html` komutu, uygulamayı service worker gerektirmeyen tek
bir HTML dosyasına dönüştürür (claude.ai Artifact sayfası olarak yayınlamak için kullanıldı).

## Lisanslar ve kaynaklar

- Vücut prototipindeki anatomik çizimler (`mobile/src/core/anatomy.ts`) [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter)
  paketinden alınmıştır — MIT Lisansı, © 2022 ELABBASSI Hicham. Yollar `tools/extract_anatomy.py` ile veri olarak aktarılır.
- Yağ oranı: ABD Donanması çevre yöntemi (Hodgdon & Beckett, 1984); ölçü yoksa Deurenberg (1991) BMI tahmini.
- Besin değerleri: TürKomp (Ulusal Gıda Kompozisyon Veri Tabanı) ve USDA FoodData Central (CC0, kamu malı)
  ham malzeme değerleri üzerinden tipik tariflerle hesaplanıp yuvarlanmıştır; markalı ürünlerde ambalaj ortalamaları.
- Temel besinler (`tools/gen_basics.py` → `foods_basic.ts`): Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut,
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), DOI [10.25826/Data20251217-134202-0](https://doi.org/10.25826/Data20251217-134202-0);
  USDA SR Legacy değerleri: Food nutrition data from TempoLife (tempolife.app), CC-BY-4.0. Değerler yuvarlandı, adlar Türkçeleştirildi;
  tabloda olmayan yöresel yemeklerin değerleri tipik tariften tahmindir.
- Markalı paket ürünler: [Open Food Facts](https://world.openfoodfacts.org) (ODbL) ambalaj kayıtları; tutarsız kayıtlar
  ambalaj ortalamalarıyla düzeltildi.
- Zincir restoranlar: Tavuk Dünyası resmî besin tablosu; Sbarro ve Usta Dönerci için neyediginibil.com. Zincirin porsiyon
  ağırlığı vermediği ürünlerde ağırlık tahminidir (porsiyon kalorisi tablodaki değerdir).
- Şablondan üretilen yemekler (`tools/gen_foods.py` → `foods_gen.ts`): ham malzeme değerlerinden pişirme kurallarıyla
  hesaplanır (ızgarada su kaybı, kızartmada un ve yağ, zeytinyağlıda yağ ve soğan, hamur işinde hamur/iç oranı);
  tarifler değiştikçe değerler ±%20 sapabilir.
- Tendon çalışması: hareket fikirleri herkese açık dört videodan ([Joey Bergles](https://youtu.be/mJ4sXPhdZwc),
  [Jeremy Ethier](https://youtu.be/GSwL3Lgw6zI), [Ağırsağlam](https://youtu.be/I7mkd97ren0), [Insider Physical Therapy](https://youtu.be/tbrcpoyLJqc));
  yük, açı ve doz araştırmalardan: [Mersmann 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5717808/), [Bohm 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4532714/),
  [Tsai 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10960029/), [Lambrianides 2024](https://pubmed.ncbi.nlm.nih.gov/38671559/). Anlatım metinleri bu projeye aittir. Tıbbi öneri değildir.
- Günlük harcama: Mifflin-St Jeor. Yakılan kalori: Compendium of Physical Activities MET değerleri.

## Yedeği taşımak

Web sürümünde **Ayarlar → Yedek al**, mobil sürümde **Ayarlar → Yedeği paylaş** ile alınan
metin, diğer sürümde **Yedeği içe aktar** alanına yapıştırılarak veriler taşınabilir.
## Bu repo hakkında

Bu repo GitHub Pages ile yayınlanır:

| Adres | İçerik |
| --- | --- |
| [`/kal-app/`](https://yusuf-karakaya.github.io/kal-app/) | Uygulamaya yönlendirir |
| [`/kal-app/app/`](https://yusuf-karakaya.github.io/kal-app/app/) | Pazı web uygulaması (PWA) |
| [`/kal-app/plan/`](https://yusuf-karakaya.github.io/kal-app/plan/) | Önceki şifreli plan sayfası (token ile açılır, içeriği şifreli) |
