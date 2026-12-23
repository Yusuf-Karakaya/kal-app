#!/usr/bin/env python3
"""Temel besinler: aynı besinin çiğ, haşlanmış, fırın, ızgara hâlleri → mobile/src/core/foods_basic.ts

Değerler iki açık besin tablosundan aynen alınır (100 g başına):
  B:<ad>  Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut, CC BY 4.0
  U:<ad>  USDA FoodData Central, SR Legacy, kamu malı (CC0)
  =kcal,p,k,y  tabloda karşılığı olmayan yerel besinler (TürKomp/ambalaj ortalaması)

Kullanım: python3 tools/gen_basics.py <bls.json> <usda.json> <mevcut.json>
  bls.json    [{en,kcal,p,c,f}]   (BLS 4.0'dan)
  usda.json   [{name,kcal_per_100g,protein_g,carbs_g,fat_g,source}]
  mevcut.json [{id,name,aliases,group}] — bu dosyanın satırları hariç veritabanı
Aynı adlı üretilmiş (g-) yemek varsa yeni satır açılmaz, değeri tablodaki değerle güncellenir.
"""
import json
import re
import sys



def key(n):
    return ' '.join(re.sub(r'[,\s]+', ' ', n).split())


BLS = {}
for x in json.load(open(sys.argv[1], encoding='utf-8')):
    BLS.setdefault(key(x['en']), (x['kcal'], x['p'], x['c'], x['f']))
USDA = {}
for x in json.load(open(sys.argv[2], encoding='utf-8')):
    if x['source'] == 'usda_sr_legacy':
        USDA.setdefault(key(x['name']), (x['kcal_per_100g'], x['protein_g'], x['carbs_g'], x['fat_g']))
EXIST = json.load(open(sys.argv[3], encoding='utf-8'))

F = {'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u'}


def lower(s):
    return s.replace('I', 'ı').replace('İ', 'i').lower()


def fold(s):
    return ' '.join(re.sub(r'[^a-z0-9.,/\s]', ' ', ''.join(F.get(c, c) for c in lower(s))).split())


def cap(s):
    return ('İ' if s[0] == 'i' else 'I' if s[0] == 'ı' else s[0].upper()) + s[1:]


# Aynı yemeğin eski satırı: kimliği (kullanıcı kayıtları ve widget için) korunur, adı ve değeri yenisiyle değişir
MERGE = {
    'Haşlanmış tavuk': 'tavuk-haslama', 'Haşlanmış tavuk göğsü': 'g-tavuk-gogus-haslama', 'Haşlanmış tavuk but': 'g-tavuk-but-haslama',
    'Haşlanmış tavuk baget': 'g-tavuk-baget-haslama', 'Haşlanmış tavuk kanat': 'g-tavuk-kanat-haslama',
    'Haşlanmış hindi göğsü': 'g-hindi-gogus-haslama', 'Hindi but (fırın)': 'g-firinda-hindi-but', 'Dana bonfile (fırın)': 'g-firinda-dana-bonfile',
    'Morina': 'g-morina-izgara', 'Pangasius': 'g-pangasius-izgara', 'Tilapia': 'g-tilapia-izgara', 'Dil balığı': 'g-dil-baligi-izgara',
    'Kalkan': 'g-kalkan-izgara', 'Kefal': 'g-kefal-izgara', 'Sazan': 'g-sazan-izgara', 'Yayın balığı': 'g-yayin-baligi-izgara',
    'Turna balığı': 'g-turna-baligi-izgara', 'Mercan balığı': 'g-mercan-izgara', 'Istakoz': 'g-istakoz-izgara', 'Yengeç': 'g-yengec-izgara',
    'Lagos': 'g-lahos-izgara', 'Orfoz': 'g-orfoz-izgara', 'Kılıç balığı (fırın)': 'g-firinda-kilic',
    'Bıldırcın yumurtası': 'g-haslanmis-bildircin-yumurtasi', 'Haşlanmış brokoli': 'brokoli', 'Köz soğan': 'g-kozlenmis-sogan',
    'Köz biber': 'g-kozlenmis-kirmizi-biber', 'Haşlanmış kuru bakla': 'g-haslanmis-bakla-kuru', 'Yulaf lapası (suyla)': 'g-sulu-yulaf',
    'Galeta / grissini': 'susamli-cubuk', 'Yaban mersini': 'yaban-mersini', 'Yenidünya (malta eriği)': 'yenidunya',
    'Rokfor': 'g-rokfor', 'Yağsız lor': 'g-lor-light', 'Et suyu / kemik suyu': 'kemik-suyu', 'Fırında tatlı patates': 'tatli-patates',
    'Kuru nohut (çiğ)': 'g-cig-nohut', 'Kuru mercimek (çiğ)': 'g-cig-yesil-mercimek', 'Kuru fasulye (çiğ)': 'g-cig-kuru-fasulye',
    'Kuru kuskus': 'g-cig-kuskus', 'Lokma tatlısı': 'lokma-tatli', 'Mısır ekmeği (sade)': 'misir-ekmegi', 'Kraker': 'g-kraker-tuzlu',
    'Izgara hamsi': 'g-hamsi-izgara', 'Çeri domates': 'g-cherry-domates', 'Elmalı turta': 'g-elmali-tart',
    'Tel kadayıf (cevizli, şerbetli)': 'kadayif-tatli', 'Güveç (sebzeli)': 'g-sebze-guvec', 'Yaprak (salamura asma)': 'g-asma-yapragi',
    'Çiğ köfte dürüm': 'cig-kofte', 'Izgara tavuk kanat': 'tavuk-kanat', 'Kuzu şiş': 'g-kuzu-sis-kebap',
    'Turp': 'turp', 'Papaya': 'papaya', 'Domates suyu': 'domates-suyu', 'Havuç suyu': 'havuc-suyu', 'Haşlanmış siyah pirinç / yabani pirinç': 'g-haslanmis-siyah-pirinc',
}
BYID = {e['id']: e for e in EXIST}
NAME = {}
for e in EXIST:
    NAME.setdefault(fold(e['name']), e)
ROWS, VALUES, MORE, SEEN, OLD, missing = [], {}, {}, set(), [], []


def val(src):
    if src[0] == '=':
        return tuple(float(v) for v in src[1:].split(','))
    t = BLS if src[0] == 'B' else USDA
    if key(src[2:]) not in t:
        missing.append(src)
        return (0, 0, 0, 0)
    return t[key(src[2:])]


def num(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')


def add(name, aliases, src, unit, grams, units, group):
    k, p, c, f = val(src)
    al = []
    for a in ([] if re.search('[,%]', name) else [lower(name)]) + [a.strip() for a in aliases.split('|') if a.strip()]:
        # Başka bir yemeğin tam adı olan sözcük alınmaz ("fırında hamsi" kendi satırında kalır)
        own = NAME.get(fold(a))
        if own and a != lower(name) and own['id'] not in MERGE.values() and fold(own['name']) != fold(name):
            continue
        if fold(a) not in SEEN:
            SEEN.add(fold(a))
            al.append(a)
    if not al:
        return
    old = None if name in MERGE else NAME.get(fold(name))
    if old:
        if old['id'].startswith('g-'):
            VALUES[old['id']] = (k, p, c, f)
        have = {fold(a) for a in old['aliases']}
        new = [a for a in al if fold(a) not in have]
        # Kendi adı dışındaki takma adlar da bu yemeğe geçer
        MORE[old['id']] = al if new else [a for a in al]
        return
    fid = MERGE.get(name) or 'b-' + re.sub(r'[^a-z0-9]+', '-', fold(name)).strip('-')
    if name in MERGE:
        have = {fold(a) for a in al}
        OLD.append((len(ROWS), [a for a in BYID[fid]['aliases'] if fold(a) not in have]))
    hyd = ", { hydration: %s }" % (1 if k == 0 else 0.9) if group == 'icecek' else ''
    q = lambda s: "'" + s.replace("'", "\\'") + "'"
    ROWS.append(f"  [{q(fid)}, {q(name)}, @{q('|'.join(al))[1:-1]}@, {round(k)}, {num(p)}, {num(c)}, {num(f)}, {q(unit)}, {grams}, {q(units)}, {q(group)}{hyd}],")


def boiled(n):
    return f'haşlanmış {n}|{n} haşlama|haşlama {n}'  # buharda, kaynamış… ayrıştırıcıda "haşlanmış" olur


def oven(n):
    return f'fırında {n}|{n} fırın|fırın {n}|{n} fırında'


def grill(n):
    return f'ızgara {n}|{n} ızgara'


# ---------------------------------------------------------------- Tavuk, hindi, kümes hayvanları
P = 'porsiyon'
CH = 'U:Chicken, '
add('Haşlanmış tavuk', boiled('tavuk') + '|haşlanmış tavuk eti|söğüş tavuk|tavuk söğüş|didiklenmiş tavuk|didilmiş tavuk|tavuk didiği|haşlanmış piliç|piliç haşlama|derisiz haşlanmış tavuk|haşlanmış derisiz tavuk|yağsız haşlanmış tavuk', CH + 'meat only, cooked, stewed', P, 150, 'adet:150,parça:80,kase:140,avuç:50', 'et')
add('Haşlanmış tavuk (derili)', 'derili haşlanmış tavuk|haşlanmış derili tavuk|haşlanmış bütün tavuk|bütün haşlanmış tavuk', CH + 'meat and skin, cooked, stewed', P, 150, 'adet:900,parça:90', 'et')
add('Haşlanmış tavuk göğsü', boiled('tavuk göğsü') + '|' + boiled('tavuk göğüs') + '|haşlanmış göğüs|haşlanmış tavuk göğüs eti|haşlanmış tavuk fileto|haşlanmış tavuk bonfile|tavuk bonfile haşlama', CH + 'breast, meat only, cooked, stewed', P, 150, 'adet:150,parça:80', 'et')
add('Haşlanmış tavuk but', boiled('tavuk but') + '|' + boiled('tavuk butu') + '|haşlanmış but|but haşlama|haşlanmış piliç but', CH + 'leg, meat only, cooked, stewed', 'adet', 110, 'porsiyon:180,parça:110', 'et')
add('Haşlanmış tavuk but (derili)', 'derili haşlanmış tavuk but|haşlanmış derili tavuk but|haşlanmış derili but', CH + 'leg, meat and skin, cooked, stewed', 'adet', 140, 'porsiyon:200', 'et')
add('Haşlanmış tavuk baget', boiled('tavuk baget') + '|haşlanmış baget|baget haşlama|haşlanmış tavuk inciği', CH + 'drumstick, meat only, cooked, stewed', 'adet', 55, 'porsiyon:165', 'et')
add('Haşlanmış tavuk pirzola (üst but)', 'haşlanmış tavuk pirzola|haşlanmış üst but|haşlanmış tavuk kalça|tavuk pirzola haşlama', CH + 'thigh, meat only, cooked, stewed', 'adet', 70, 'porsiyon:180', 'et')
add('Haşlanmış tavuk kanat', boiled('tavuk kanat') + '|haşlanmış kanat|kanat haşlama', CH + 'wing, meat and skin, cooked, stewed', 'adet', 35, 'porsiyon:200', 'et')
add('Bütün tavuk (fırın, derili)', 'bütün tavuk|çevirme tavuk|piliç çevirme|tavuk çevirme|kızarmış tavuk|nar gibi tavuk|fırın piliç|köz tavuk|derili fırın tavuk', CH + 'meat and skin, cooked, roasted', P, 200, 'adet:900,parça:120', 'et')
add('Fırında tavuk (derisiz)', 'derisiz fırın tavuk|fırında derisiz tavuk|derisiz tavuk|derisiz tavuk eti|tavuk eti|piliç eti|piliç', CH + 'meat only, cooked, roasted', P, 150, 'parça:80', 'et')
add('Tavuk göğsü (derili, fırın)', 'derili tavuk göğsü|derili tavuk göğüs|fırında derili tavuk göğsü', CH + 'breast, meat and skin, cooked, roasted', 'adet', 170, 'porsiyon:170', 'et')
add('Tavuk derisi', 'tavuk derisi|kızarmış tavuk derisi|çıtır tavuk derisi', CH + 'skin only, cooked, roasted', 'adet', 20, 'porsiyon:40', 'et')
add('Tavuk ayağı (haşlama)', 'tavuk ayağı|tavuk paça|haşlanmış tavuk ayağı', CH + 'feet, boiled', 'adet', 35, 'porsiyon:150', 'et')
add('Tavuk yüreği', 'tavuk yüreği|tavuk yürek|haşlanmış tavuk yüreği|tavuk kalbi', CH + 'heart, all classes, cooked, simmered', P, 120, 'adet:8', 'et')
add('Haşlanmış tavuk ciğeri', boiled('tavuk ciğeri') + '|haşlanmış tavuk ciğer', CH + 'liver, all classes, cooked, simmered', P, 120, 'adet:35', 'et')
add('Tavuk ciğeri (tavada)', 'tavuk ciğeri|tavuk ciğer', CH + 'liver, all classes, cooked, pan-fried', P, 150, 'adet:35', 'et')
add('Tavuk taşlık haşlama', 'haşlanmış tavuk taşlık|haşlanmış taşlık|taşlık|tavuk taşlığı|tavuk katısı', CH + 'gizzard, all classes, cooked, simmered', P, 120, 'adet:22', 'et')
add('Tavuk kıyması (pişmiş)', 'tavuk kıyma|tavuk kıyması|kavrulmuş tavuk kıyma', CH + 'ground, crumbles, cooked, pan-browned', P, 120, 'yemek kaşığı:15', 'et')
add('Tavuk konservesi', 'konserve tavuk|tavuk konserve', CH + 'canned, no broth', 'kutu', 120, 'porsiyon:120', 'et')
for n, a, s, u, g, m in [
    ('Çiğ tavuk göğsü', 'çiğ tavuk göğüs|çiğ tavuk fileto|çiğ tavuk bonfile', 'B:Chicken breast fillet, raw', P, 150, 'adet:200'),
    ('Çiğ tavuk', 'çiğ tavuk eti|çiğ piliç', CH + 'meat only, raw', P, 150, ''),
    ('Çiğ tavuk but', 'çiğ but|çiğ tavuk butu', CH + 'leg, meat only, raw', 'adet', 150, ''),
    ('Çiğ tavuk baget', 'çiğ baget', CH + 'drumstick, meat and skin, raw', 'adet', 100, ''),
    ('Çiğ tavuk kanat', 'çiğ kanat', 'B:Chicken wings, with skin, raw', 'adet', 50, ''),
    ('Çiğ tavuk ciğeri', 'çiğ tavuk ciğer', CH + 'liver, all classes, raw', P, 150, 'adet:45'),
    ('Çiğ tavuk kıyma', 'çiğ tavuk kıyması', CH + 'ground, raw', P, 150, ''),
    ('Haşlanmış hindi', boiled('hindi') + '|haşlanmış hindi eti|söğüş hindi', 'B:Turkey meat, without skin, boiled', P, 150, 'parça:80'),
    ('Haşlanmış hindi göğsü', boiled('hindi göğsü') + '|haşlanmış hindi göğüs|hindi göğüs haşlama', 'B:Turkey breast, without skin, boiled', P, 150, 'parça:80'),
    ('Fırında hindi', oven('hindi') + '|hindi dolması|yılbaşı hindisi|hindi kızartma|hindi rosto', 'U:Turkey, whole, meat and skin, cooked, roasted', P, 180, 'parça:100'),
    ('Izgara hindi', grill('hindi'), 'B:Turkey meat, without skin, grilled', P, 150, ''),
    ('Hindi but (fırın)', 'hindi but|hindi butu|hindi baget', 'U:Turkey, drumstick, from whole bird, meat only, roasted', P, 200, 'adet:250'),
    ('Hindi kanat', 'hindi kanadı', 'B:Turkey wings, with skin, fried without fat (oven)', 'adet', 150, ''),
    ('Hindi kıyma (pişmiş)', 'hindi kıyma|hindi kıyması', 'U:Turkey, Ground, cooked', P, 120, 'yemek kaşığı:15'),
    ('Çiğ hindi göğsü', 'çiğ hindi|çiğ hindi göğüs|çiğ hindi eti', 'B:Turkey breast, without skin, raw', P, 150, ''),
    ('Ördek eti (derisiz)', 'derisiz ördek|ördek eti', 'U:Duck, domesticated, meat only, cooked, roasted', P, 150, ''),
    ('Haşlanmış ördek', boiled('ördek'), 'B:Duck meat, with skin, boiled', P, 150, ''),
    ('Ördek göğsü', 'ördek göğüs', 'B:Duck breast, with skin, fried without fat (pan)', P, 180, ''),
    ('Kaz eti (derisiz)', 'kaz|kaz eti|derisiz kaz', 'B:Goose meat, without skin, fried without fat (oven)', P, 150, ''),
    ('Haşlanmış kaz', boiled('kaz') + '|haşlanmış kaz eti', 'B:Goose meat, with skin, boiled', P, 150, ''),
    ('Bıldırcın', 'bıldırcın eti', 'B:Quail meat, without skin, fried without fat (oven)', 'adet', 110, ''),
    ('Keklik', 'keklik eti', 'B:Partridge meat, fried without fat (oven)', 'adet', 200, ''),
    ('Sülün', 'sülün eti', 'B:Pheasant meat, with skin, fried without fat (oven)', P, 150, ''),
    ('Güvercin', 'güvercin eti', 'B:Pigeon meat, with skin, fried without fat (oven)', 'adet', 150, ''),
    ('Beç tavuğu', 'beç tavuğu eti', 'B:Guineafowl meat, with skin, fried without fat (oven)', P, 150, ''),
    ('Tavşan eti', 'tavşan|ada tavşanı', 'B:Domestic rabbit meat, fried without fat (oven)', P, 150, ''),
    ('Geyik eti', 'geyik|karaca eti', 'B:Venison meat, fried without fat (oven)', P, 150, ''),
    ('Yaban domuzu eti', 'yaban domuzu', 'B:Wild boar meat, fried without fat (oven)', P, 150, ''),
    ('Keçi eti', 'keçi|oğlak|oğlak eti|teke eti', 'B:Goat meat, fried without fat (oven)', P, 150, ''),
    ('Manda eti', 'manda|camız eti', 'U:Game meat, buffalo, water, cooked, roasted', P, 150, ''),
]:
    add(n, a, s, u, g, m, 'et')

# ---------------------------------------------------------------- Kırmızı et ve sakatat
BV, LV = 'U:Beef, variety meats and by-products, ', 'U:Lamb, variety meats and by-products, '
for n, a, s, u, g, m in [
    ('Haşlanmış dana eti', boiled('dana eti') + '|haşlanmış et|haşlanmış dana|haşlanmış kırmızı et|haşlanmış kuşbaşı|söğüş et|et söğüş|söğüş dana|haşlanmış sığır eti', 'B:Beef neck/chuck, boiled', P, 150, 'parça:30,kase:150'),
    ('Haşlanmış yağsız dana eti', 'yağsız haşlanmış et|yağsız haşlanmış dana', 'B:Beef meat for boiling (shoulder), boiled', P, 150, 'parça:30'),
    ('Haşlanmış kuzu eti', boiled('kuzu eti') + '|haşlanmış kuzu|söğüş kuzu', 'U:Lamb, cubed for stew or kabob (leg and shoulder), cooked, braised', P, 150, 'parça:30'),
    ('Haşlanmış koyun eti', boiled('koyun eti') + '|koyun haşlama|haşlanmış koyun', 'B:Sheep foreshank, medium fat, boiled', P, 150, 'parça:30'),
    ('Haşlanmış kıyma', boiled('kıyma'), 'B:Beef mince, boiled', P, 120, 'yemek kaşığı:15'),
    ('Haşlanmış dana kemikli et', 'kemikli et haşlama|kemikli haşlama|haşlanmış kaburga', 'B:Beef forerib/prime rib, boiled', P, 180, ''),
    ('Dana biftek (ızgara, yağsız)', 'yağsız biftek|dana biftek|sığır biftek', 'B:Beef steak (loin), grilled', P, 150, 'adet:150'),
    ('Dana bonfile (fırın)', 'fırında bonfile|fırın bonfile', 'B:Beef fillet (tenderloin) fried in the oven without fat', P, 150, ''),
    ('Rozbif', 'roastbeef|roast beef|rozbif dilimi', 'B:Beef roastbeef (loin), fried without fat (oven)', P, 120, 'dilim:25'),
    ('Dana gerdan', 'haşlanmış dana gerdan|dana gerdan haşlama|gerdan', 'B:Beef neck/chuck, braised without fat', P, 180, ''),
    ('Dana kuyruk haşlama', 'kuyruk haşlama|dana kuyruğu|öküz kuyruğu|kuyruk', 'B:Beef oxtail, braised without fat', P, 200, 'parça:50'),
    ('Süt danası eti', 'süt danası|dana süt', 'B:Veal loin, fried without fat (oven)', P, 150, ''),
    ('Süt danası pirzola', 'süt dana pirzola', 'B:Veal chop (loin), grilled', 'adet', 130, 'porsiyon:130'),
    ('Kıyma (yağsız, pişmiş)', 'yağsız kıyma|az yağlı kıyma|yağsız pişmiş kıyma', 'B:Beef mince, lean, fried without fat (pan)', P, 100, 'yemek kaşığı:15'),
    ('Dana köfte (ızgara)', 'dana köfte|dana köftesi|sığır köfte', 'B:Beef patty, grilled', 'adet', 30, 'porsiyon:150'),
    ('Kuzu külbastı', 'kuzu biftek|kuzu sırt|kuzu fileto|kuzu lokum', 'U:Lamb, loin, cooked, broiled', P, 150, 'adet:75'),
    ('Kuzu eti', 'kuzu|kuzu eti ızgara', 'U:Lamb, leg, whole (shank and sirloin), cooked, roasted', P, 150, 'parça:30'),
    ('Koyun eti', 'koyun', 'B:Sheep leg, medium fat, fried without fat (oven)', P, 150, 'parça:30'),
    ('Koyun pirzola', 'koyun pirzolası', 'B:Sheep chop (loin), grilled', 'adet', 60, 'porsiyon:200'),
    ('Kuyruk yağı', 'kuyruk yağ|iç yağı|don yağı', 'B:Mutton tallow/fat', 'yemek kaşığı', 13, ''),
    ('Haşlanmış dana dili', 'dana dili|dil haşlama|haşlanmış dil|dil söğüş|söğüş dil|sığır dili', BV + 'tongue, cooked, simmered', P, 120, 'dilim:20'),
    ('Haşlanmış kuzu dili', 'kuzu dili|kuzu dil', LV + 'tongue, cooked, braised', P, 120, 'adet:80'),
    ('Haşlanmış beyin', 'beyin|beyin haşlama|beyin salatası|dana beyni', BV + 'brain, cooked, simmered', P, 120, ''),
    ('Haşlanmış kuzu beyni', 'kuzu beyni|kuzu beyin', LV + 'brain, cooked, braised', 'adet', 90, 'porsiyon:120'),
    ('Beyin tava', 'kızarmış beyin|tavada beyin', BV + 'brain, cooked, pan-fried', P, 120, ''),
    ('Haşlanmış işkembe', 'işkembe haşlama', BV + 'tripe, cooked, simmered', P, 150, ''),
    ('Haşlanmış dana yüreği', 'dana yürek|dana yüreği|yürek haşlama|haşlanmış yürek|yürek', BV + 'heart, cooked, simmered', P, 120, ''),
    ('Haşlanmış kuzu yüreği', 'kuzu yürek|kuzu yüreği', LV + 'heart, cooked, braised', P, 120, 'adet:100'),
    ('Haşlanmış dana böbreği', 'böbrek|dana böbrek|dana böbreği|haşlanmış böbrek', BV + 'kidneys, cooked, simmered', P, 120, ''),
    ('Haşlanmış kuzu böbreği', 'kuzu böbrek|kuzu böbreği', LV + 'kidneys, cooked, braised', P, 120, 'adet:50'),
    ('Dana ciğeri (haşlama)', 'haşlanmış ciğer|ciğer haşlama|haşlanmış dana ciğeri', BV + 'liver, cooked, braised', P, 120, ''),
    ('Dana ciğeri (yağsız tavada)', 'dana ciğer|dana ciğeri|sığır ciğeri', BV + 'liver, cooked, pan-fried', P, 150, ''),
    ('Kuzu ciğeri', 'kuzu ciğer|kuzu ciğeri tava', LV + 'liver, cooked, pan-fried', P, 150, ''),
    ('Haşlanmış kuzu ciğeri', 'kuzu ciğeri haşlama', LV + 'liver, cooked, braised', P, 120, ''),
    ('Akciğer', 'ak ciğer|haşlanmış akciğer', BV + 'lungs, cooked, braised', P, 120, ''),
    ('Dalak', 'dana dalağı|haşlanmış dalak', BV + 'spleen, cooked, braised', P, 120, ''),
    ('Uykuluk', 'ızgara uykuluk|uykuluk ızgara|kuzu uykuluk', LV + 'pancreas, cooked, braised', P, 150, ''),
    ('Çiğ dana eti', 'çiğ et|çiğ dana|çiğ kuşbaşı|çiğ dana kuşbaşı', 'B:Beef goulash (shoulder), raw', P, 150, ''),
    ('Çiğ dana kıyma', 'çiğ kıyma|çiğ yağlı kıyma', 'B:Beef mince, raw', P, 150, 'yemek kaşığı:20'),
    ('Çiğ yağsız kıyma', 'çiğ az yağlı kıyma', 'B:Beef mince, lean, raw', P, 150, 'yemek kaşığı:20'),
    ('Çiğ bonfile', 'çiğ dana bonfile', 'B:Beef fillet (tenderloin), raw', P, 180, ''),
    ('Çiğ biftek', 'çiğ dana biftek|çiğ antrikot', 'B:Beef steak (loin), raw', P, 180, 'adet:180'),
    ('Çiğ kuzu eti', 'çiğ kuzu|çiğ kuzu kuşbaşı', 'B:Sheep leg, medium fat, raw', P, 150, ''),
    ('Çiğ kuzu pirzola', 'çiğ pirzola', 'B:Lamb chop (loin), raw', 'adet', 70, ''),
    ('Çiğ dana ciğeri', 'çiğ ciğer|çiğ dana ciğer', BV + 'liver, raw', P, 150, ''),
    ('Haşlanmış sosis', boiled('sosis') + '|kaynamış sosis|suda sosis', 'B:Vienna sausage', 'adet', 40, 'porsiyon:120'),
    ('Tavuk sosis (haşlanmış)', 'haşlanmış tavuk sosis', 'B:Poultry Vienna sausage, poached', 'adet', 40, ''),
    ('Jambon', 'domuz jambonu|dana jambon|pişmiş jambon|jambon dilimi', 'U:Ham, honey, smoked, cooked', 'dilim', 20, ''),
    ('Bacon (domuz pastırması)', 'bacon|beykın|domuz pastırması', 'U:Pork, cured, bacon, pre-sliced, cooked', 'dilim', 9, ''),
    ('Domuz pirzola', 'domuz eti|domuz|domuz biftek', 'B:Pork chop (loin), grilled', 'adet', 130, 'porsiyon:150'),
    ('Mortadella', 'mortadela', 'B:Mortadella/Ham bologna finely minced', 'dilim', 20, ''),
    ('Salami', 'İtalyan salamı|kuru salam|pepperoni dilimi', 'B:Salami', 'dilim', 7, ''),
]:
    add(n, a, s, u, g, m, 'et')

# ---------------------------------------------------------------- Balık ve deniz ürünleri
DH = ', cooked, dry heat'
for n, a, s, u, g, m in [
    ('Haşlanmış balık', boiled('balık') + '|balık buğulama sade|poşe balık', '=95,21.5,0,0.9', P, 180, 'adet:180,parça:90'),
    ('Haşlanmış somon', boiled('somon') + '|poşe somon', 'B:Salmon, poached', P, 150, 'dilim:150'),
    ('Fırında somon', oven('somon'), 'B:Salmon, fried without fat (oven)', P, 150, 'dilim:150'),
    ('Çiğ somon', 'somon çiğ somon fileto', 'B:Salmon, raw', P, 150, 'dilim:20'),
    ('Somon konservesi', 'konserve somon', 'B:Salmon, canned, drained', 'kutu', 120, ''),
    ('Levrek ızgara', 'levrek|' + grill('levrek') + '|levrek fileto|deniz levreği', 'U:Fish, sea bass, mixed species' + DH, 'adet', 200, 'porsiyon:200,parça:100'),
    ('Levrek buğulama', 'levrek buğulama|haşlanmış levrek|buharda levrek', '=100,17,1.5,2.8', 'adet', 200, 'porsiyon:250'),
    ('Çipura ızgara', 'çipura|çupra|' + grill('çipura') + '|çipura fileto', 'U:Fish, scup' + DH, 'adet', 200, 'porsiyon:200'),
    ('Alabalık ızgara', 'alabalık|' + grill('alabalık') + '|dere alabalığı|gökkuşağı alabalığı', 'U:Fish, trout, mixed species' + DH, 'adet', 180, 'porsiyon:200'),
    ('Palamut', 'palamut balığı|çingene palamudu', 'B:Atlantic bonito, fried without fat (pan)', P, 200, 'dilim:100,adet:300'),
    ('Lüfer', 'lüfer balığı', 'U:Fish, bluefish' + DH, 'adet', 180, 'porsiyon:180'),
    ('Mezgit', 'mezgit balığı|mezgit fileto|bakalyaro', 'U:Fish, whiting, mixed species' + DH, P, 180, 'adet:60'),
    ('Morina', 'morina balığı|cod|morina fileto', 'U:Fish, cod, Atlantic' + DH, P, 180, ''),
    ('Pangasius', 'panga|panga balığı|panga fileto|pangasius fileto', 'B:Striped catfish, fried without fat (pan)', P, 180, 'adet:150'),
    ('Tilapia', 'tilapya|çipura tilapya', 'U:Fish, tilapia' + DH, P, 180, ''),
    ('Dil balığı', 'dil balığı fileto|dilbalığı', 'B:Sole, fried without fat (pan)', P, 180, 'adet:120'),
    ('Kalkan', 'kalkan balığı', 'U:Fish, turbot, european' + DH, P, 200, ''),
    ('Halibut', 'pisi balığı fileto', 'U:Fish, halibut, Atlantic and Pacific' + DH, P, 180, ''),
    ('Lagos', 'lahos|lagos balığı', 'U:Fish, grouper, mixed species' + DH, P, 200, ''),
    ('Orfoz', 'orfoz balığı|grouper', 'U:Fish, grouper, mixed species' + DH, P, 200, ''),
    ('Kefal', 'kefal balığı|haskefal', 'U:Fish, mullet, striped' + DH, P, 200, 'adet:180'),
    ('Sazan', 'sazan balığı', 'U:Fish, carp' + DH, P, 200, ''),
    ('Yayın balığı', 'yayın|kedi balığı', 'B:European catfish, fried without fat (pan)', P, 200, ''),
    ('Turna balığı', 'turna', 'U:Fish, pike, northern' + DH, P, 200, ''),
    ('Tatlı su levreği', 'sudak|uzun levrek', 'U:Fish, pike, walleye' + DH, P, 180, ''),
    ('Mercan balığı', 'mercan|kırmızı balık|snapper', 'U:Fish, snapper, mixed species' + DH, 'adet', 180, 'porsiyon:200'),
    ('Mersin balığı', 'mersin balık', 'U:Fish, sturgeon, mixed species' + DH, P, 180, ''),
    ('Barbun', 'barbunya balığı|barbun balığı|tekir balığı|tekir', 'B:Goatfish, fried without fat (pan)', P, 180, 'adet:35'),
    ('İstavrit', 'istavrit balığı|kraça', 'B:Atlantic horse mackerel, fried without fat (pan)', P, 180, 'adet:25'),
    ('Yılan balığı', 'yılanbalığı', 'U:Fish, eel, mixed species' + DH, P, 150, ''),
    ('Fener balığı', 'fener', 'U:Fish, monkfish' + DH, P, 180, ''),
    ('Kılıç balığı (fırın)', 'kılıç fırın', 'U:Fish, swordfish' + DH, P, 180, ''),
    ('Taze ton balığı', 'ton balığı biftek|ton balığı steak|orkinos', 'B:Tuna, grilled', P, 180, ''),
    ('Füme uskumru', 'uskumru füme|isli uskumru|tütsülenmiş uskumru', 'B:Mackerel, smoked', P, 80, 'dilim:20'),
    ('Füme alabalık', 'alabalık füme', 'B:Trout, smoked', P, 80, 'dilim:20'),
    ('Ringa balığı', 'ringa|herring', 'U:Fish, herring, Atlantic' + DH, P, 150, 'adet:100'),
    ('Ringa turşusu', 'marine ringa|matjes', 'B:Herring pickled, semi-preserved, drained', P, 80, ''),
    ('Hamsi konservesi', 'konserve hamsi|ançüez|anchovy|hamsi tuzlaması', 'B:Anchovy in oil, canned, drained', 'adet', 4, 'porsiyon:40'),
    ('Sardalya konservesi', 'konserve sardalya|sardalya konserve', 'B:Sardine in oil, canned, drained', 'kutu', 90, 'adet:12'),
    ('Uskumru konservesi', 'konserve uskumru', 'B:Mackerel in oil, canned, drained', 'kutu', 90, ''),
    ('Lakerda', 'palamut lakerda|torik lakerda', '=170,22,0,9', P, 80, 'dilim:20'),
    ('Havyar (siyah)', 'havyar|siyah havyar', 'B:Caviar (sturgeon)', 'tatlı kaşığı', 10, ''),
    ('Somon havyarı', 'kırmızı havyar|balık yumurtası', 'B:Salmon roe salted', 'tatlı kaşığı', 10, ''),
    ('Haşlanmış karides', boiled('karides') + '|sade karides', 'U:Crustaceans, shrimp, cooked', P, 150, 'adet:8'),
    ('Haşlanmış midye', boiled('midye') + '|sade midye|midye buğulama', 'U:Mollusks, mussel, blue, cooked, moist heat', P, 120, 'adet:8'),
    ('Haşlanmış ahtapot', boiled('ahtapot'), 'U:Mollusks, octopus, common, cooked, moist heat', P, 150, ''),
    ('Mürekkep balığı', 'sübye|haşlanmış kalamar|kalamar haşlama', 'U:Mollusks, cuttlefish, mixed species, cooked, moist heat', P, 150, ''),
    ('Istakoz', 'lobster|haşlanmış ıstakoz', 'U:Crustaceans, lobster, northern, cooked, moist heat', P, 150, 'adet:250'),
    ('Yengeç', 'yengeç eti|haşlanmış yengeç', 'U:Crustaceans, crab, blue, cooked, moist heat', P, 120, 'adet:80'),
    ('Kerevit', 'tatlı su ıstakozu|haşlanmış kerevit', 'U:Crustaceans, crayfish, mixed species, farmed, cooked', P, 120, 'adet:12'),
    ('Deniz tarağı', 'tarak|scallop', 'B:Scallop, grilled', P, 120, 'adet:20'),
    ('İstiridye', 'oyster|çiğ istiridye', 'B:European oyster, raw', 'adet', 15, 'porsiyon:90'),
    ('Kum midyesi / vongole', 'kum midyesi|vongole|akivades', 'U:Mollusks, clam, mixed species, cooked, moist heat', P, 120, 'adet:6'),
    ('Salyangoz', 'escargot', 'B:Snails edible/escargots, boiled', P, 80, 'adet:8'),
    ('Çiğ karides', 'ayıklanmış karides', 'U:Crustaceans, shrimp, raw', P, 150, 'adet:10'),
    ('Çiğ levrek', 'çiğ balık|çiğ çipura', 'B:Pike-perch, raw', P, 200, ''),
    ('Balık yağı', 'balık yağı kapsülü|morina karaciğeri yağı', 'B:Cod-liver oil', 'tatlı kaşığı', 5, 'adet:1'),
]:
    add(n, a, s, u, g, m, 'et')

# ---------------------------------------------------------------- Yumurta
for n, a, s, u, g, m in [
    ('Bıldırcın yumurtası', 'haşlanmış bıldırcın yumurtası|bıldırcın yumurta', 'B:Quail egg, boiled', 'adet', 10, 'porsiyon:50'),
    ('Ördek yumurtası', 'ördek yumurta', 'B:Duck egg, boiled', 'adet', 70, ''),
    ('Kaz yumurtası', 'kaz yumurta', 'B:Goose egg, boiled', 'adet', 140, ''),
    ('Hindi yumurtası', 'hindi yumurta', 'B:Turkey egg, boiled', 'adet', 80, ''),
    ('Poşe yumurta', 'poche yumurta|suda yumurta|çırpılmadan haşlanmış yumurta', 'B:Chicken egg, poached', 'adet', 50, ''),
    ('Yağsız sahanda yumurta', 'yağsız yumurta|yağsız tavada yumurta|yağsız omlet', 'B:Chicken egg, fried without fat (pan)', 'adet', 48, 'porsiyon:100'),
    ('Çiğ yumurta', 'çiğ yumurta', 'B:Chicken egg, raw', 'adet', 53, ''),
    ('Haşlanmış yumurta akı', 'yumurta akı haşlama|haşlanmış yumurta beyazı', 'B:Chicken egg white, boiled', 'adet', 33, ''),
    ('Haşlanmış yumurta sarısı', 'yumurta sarısı haşlama', 'B:Chicken egg yolk, boiled', 'adet', 17, ''),
    ('Yumurta tozu', 'toz yumurta', 'B:Chicken egg powder', 'yemek kaşığı', 7, ''),
]:
    add(n, a, s, u, g, m, 'kahvalti')

# ---------------------------------------------------------------- Sebzeler: çiğ + pişirme biçimleri
# ad, ek adlar, BLS adı, bir adet (g), porsiyon (g), çiğ satırı da eklensin mi
VEG = [
    ('ıspanak', '', 'Spinach', 0, 150, 1), ('pazı', '', 'Chard/leaf beet', 0, 150, 1), ('karnabahar', 'karnıbahar', 'Cauliflower', 25, 150, 1),
    ('brokoli', 'brokoli çiçeği', 'Broccoli', 25, 150, 1), ('lahana', 'beyaz lahana|kapuska lahanası', 'White cabbage', 0, 150, 1),
    ('kırmızı lahana', 'mor lahana', 'Red cabbage', 0, 100, 1), ('karalahana', 'kara lahana', 'Curly kale', 0, 150, 1),
    ('çin lahanası', '', 'Chinese white cabbage', 0, 150, 1), ('pak choi', 'pakçoy|bok choy', 'Pak choi', 100, 150, 1),
    ('alabaş', 'kohlrabi', 'Kohlrabi', 150, 150, 1), ('brüksel lahanası', '', 'Brussels sprouts', 18, 150, 0),
    ('enginar', 'enginar kalbi', 'Artichokes', 120, 150, 1), ('rezene', 'arapsaçı', 'Fennel/Florence fennel', 200, 150, 1),
    ('kuşkonmaz', '', 'Asparagus', 16, 150, 1), ('semizotu', '', 'Purslane', 0, 150, 0), ('pırasa', '', 'Leek', 100, 150, 1),
    ('soğan', 'kuru soğan', 'Onion', 100, 100, 0), 
    ('arpacık soğan', 'arpacık soğanı|şalot', 'Shallot', 15, 50, 1), ('patlıcan', '', 'Aubergine', 200, 150, 1),
    ('bamya', '', 'Okra', 8, 150, 1), ('yeşil biber', 'dolmalık biber', 'Sweet pepper green', 60, 100, 0),
    ('sarı biber', 'sarı dolmalık biber', 'Sweet pepper yellow', 120, 100, 1), ('kırmızı biber', 'kapya biber', 'Sweet pepper red', 120, 100, 0),
    ('acı biber', 'jalapeno taze|süs biberi', 'Chilli pepper green', 15, 30, 1), ('domates', '', 'Tomato', 120, 150, 0),
    ('mısır', 'koçan mısır|mısır koçanı', 'Sweetcorn', 150, 150, 0), ('balkabağı', 'bal kabağı', 'Pumpkin (C. pepo)', 0, 150, 1),
    ('kabak', 'sakız kabağı|yeşil kabak', 'Courgette', 180, 150, 1), ('pancar', 'kırmızı pancar', 'Beetroot', 90, 120, 0),
    ('şalgam', 'beyaz şalgam', 'Turnip', 120, 150, 1), ('havuç', '', 'Carrot', 70, 120, 0),
    ('kereviz', 'kök kereviz', 'Celeriac', 250, 150, 0), ('kereviz sapı', 'sap kereviz', 'Stalk celery', 40, 80, 1),
    ('yaban havucu', 'parsnip', 'Parsnip', 100, 150, 1), ('taze fasulye', 'yeşil fasulye|çalı fasulye|ayşe kadın fasulye', 'Bean green', 6, 150, 1),
    ('taze bakla', 'iç bakla|taze iç bakla', 'Broad bean immature', 0, 150, 1), ('bezelye', 'taze bezelye', 'Pea green', 0, 150, 1),
    ('sultani bezelye', 'yassı bezelye|sugar snap', 'Sugar pea', 3, 100, 1), ('soya filizi', 'fasulye filizi|bean sprouts', 'Mung bean sprouts', 0, 80, 1),
    ('mantar', 'kültür mantarı|beyaz mantar|şampiyon mantarı', 'Button mushroom', 18, 120, 1), ('istiridye mantarı', 'kayın mantarı', 'Oyster mushroom', 15, 120, 1),
    ('shiitake mantarı', 'şitake|şitaki mantarı|shiitake', 'Shiitake mushroom', 15, 100, 1), ('porçini mantarı', 'çörek mantarı|ayı mantarı', 'Porcini mushroom', 40, 100, 1),
    ('kanlıca mantarı', 'çıntar|melki mantarı', 'Saffron milk cap (red pine mushroom)', 40, 100, 1), ('kuzu göbeği mantarı', 'kuzugöbeği', 'Morel', 15, 80, 1),
    ('yer elması', 'yerelması', 'Jerusalem artichoke/topinambur', 40, 150, 0), ('tatlı patates', '', 'Batata/sweet potato', 150, 150, 0),
    ('manyok', 'cassava|yuka', 'Manioc/cassava', 200, 150, 1), ('ısırgan otu', 'ısırgan', 'Stinging nettle', 0, 150, 0),
    ('karışık sebze', 'sebze karışımı|donuk sebze|garnitür sebze', 'Mixed vegetables (carrots, cauliflower and broccoli florets)', 0, 150, 1),
    ('uzak doğu sebze karışımı', 'wok sebze|asya sebzeleri', 'Mixed vegetables Asian style', 0, 150, 1),
]
for n, a, b, piece, por, raw in VEG:
    alts = [n] + [x for x in a.split('|') if x]
    u = (f'adet:{piece}' if piece else '')
    many = lambda f: '|'.join(f(x) for x in alts)
    if raw:
        add('Çiğ ' + n, '|'.join('çiğ ' + x for x in alts), f'B:{b}, raw', P, por, u, 'sebze')
    if key(f'{b}, boiled') in BLS:
        add('Haşlanmış ' + n, many(boiled), f'B:{b}, boiled', P, por, u + (',' if u else '') + 'kase:150', 'sebze')
    elif key(f'{b}, stewed') in BLS:
        add('Haşlanmış ' + n, many(boiled), f'B:{b}, stewed', P, por, u + (',' if u else '') + 'kase:150', 'sebze')
    if key(f'{b}, baked') in BLS and n not in ('mantar', 'tatlı patates', 'soğan', 'mısır'):
        add('Fırında ' + n + ' (yağsız)', many(oven), f'B:{b}, baked', P, por, u, 'sebze')
    if key(f'{b}, grilled') in BLS:
        add('Izgara ' + n, many(grill), f'B:{b}, grilled', P, por, u, 'sebze')

for n, a, s, u, g, m in [
    ('Köz patlıcan', 'közlenmiş patlıcan|patlıcan közleme|patlıcan köz', 'B:Aubergine, grilled', P, 150, 'adet:150'),
    ('Köz biber', 'közlenmiş biber|biber közleme|közlenmiş kırmızı biber|köz kırmızı biber', 'B:Sweet pepper red, grilled', P, 100, 'adet:90'),
    ('Köz domates', 'közlenmiş domates|ızgara domates', 'B:Tomato, grilled', P, 100, 'adet:100'),
    ('Köz soğan', 'közlenmiş soğan|ızgara soğan', 'B:Onion, grilled', P, 80, 'adet:80'),
    ('Kavrulmuş soğan', 'soğan kavurma|karamelize soğan|sote soğan', 'U:Onions, yellow, sauteed', 'yemek kaşığı', 20, 'porsiyon:80'),
    ('Kızarmış soğan (hazır)', 'çıtır soğan|kuru soğan kızartma', 'B:Fried onions (ready-made product)', 'yemek kaşığı', 7, ''),
    ('Haşlanmış sarımsak', 'sarımsak haşlama', 'B:Garlic, boiled', 'diş', 4, ''),
    ('Marul', 'kıvırcık|kıvırcık marul|göbek marul|yedikule marulu|marul yaprağı', 'B:Cos lettuce/Romaine lettuce, raw', P, 80, 'yaprak:10,adet:300,avuç:20'),
    ('Aysberg marul', 'iceberg|aysberg|buzdağı marul', 'B:Iceberg lettuce, raw', P, 80, 'yaprak:15'),
    ('Roka', 'roka yaprağı', 'B:Rocket, raw', 'avuç', 20, 'demet:60,porsiyon:50,yaprak:3'),
    ('Maydanoz', 'maydonoz|taze maydanoz', 'U:Parsley, fresh', 'yemek kaşığı', 4, 'demet:50,avuç:15'),
    ('Dereotu', 'dere otu|taze dereotu', 'U:Dill weed, fresh', 'yemek kaşığı', 3, 'demet:40,avuç:10'),
    ('Nane', 'taze nane|nane yaprağı', 'U:Spearmint, fresh', 'yemek kaşığı', 3, 'demet:40,yaprak:0.3'),
    ('Tere', 'tere otu', 'B:Garden cress, raw', 'avuç', 20, 'demet:60'),
    ('Fesleğen', 'reyhan|taze fesleğen|basil', 'U:Basil, fresh', 'yemek kaşığı', 3, 'demet:30,yaprak:0.5'),
    ('Biberiye', 'taze biberiye|kuşdili', 'U:Rosemary, fresh', 'tatlı kaşığı', 1, ''),
    ('Kişniş', 'taze kişniş|coriander', 'U:Coriander (cilantro) leaves, raw', 'yemek kaşığı', 3, 'demet:40'),
    ('Hindiba', 'karahindiba|radika otu|acı marul', 'B:Dandelion, raw', 'avuç', 30, 'porsiyon:80'),
    ('Endivyen', 'endive|acı hindiba', 'B:Endive/escarole, raw', P, 80, ''),
    ('Radicchio', 'kırmızı hindiba', 'B:Radicchio/red Italian chicory, raw', P, 80, ''),
    ('Kuzu marulu', 'kuzukulağı marulu|lambs lettuce', "B:Lamb's lettuce, raw", 'avuç', 20, ''),
    ('Su teresi', 'suteresi', 'U:Watercress, raw', 'avuç', 20, 'demet:60'),
    ('Kırmızı turp', 'fındık turp|turp dilimi', 'B:Small red radish, raw', 'adet', 15, 'dilim:3,demet:150'),
    ('Beyaz turp', 'daikon|bayır turpu|siyah turp', 'B:Radish, raw', P, 80, 'adet:250'),
    ('Yaban turpu', 'acırga|horseradish', 'B:Horseradish, raw', 'tatlı kaşığı', 5, ''),
    ('Salsifi', 'teke sakalı|iskorçina', 'B:Black salsify, boiled', P, 150, ''),
    ('Şeker kamışı', 'şeker kamışı suyu', '=58,0.2,14,0.1', P, 100, ''),
    ('Bambu filizi', 'bamboo', 'B:Bamboo shoots, canned, drained', P, 80, ''),
    ('Palmiye kalbi', 'palm heart', 'B:Palm heart, canned, drained', P, 80, 'adet:30'),
    ('Yonca filizi', 'alfalfa', 'B:Lucerne/alfalfa sprouts, raw', 'avuç', 15, ''),
    ('Edamame', 'taze soya|yeşil soya fasulyesi', 'U:Soybeans, green, cooked, boiled, drained', 'kase', 100, 'avuç:40'),
    ('Bebek mısır', 'baby corn|cin mısır|bebek mısır turşusu|mini mısır|kokteyl mısır', '=26,2.5,4.7,0.2', 'adet', 10, 'porsiyon:80'),
    ('Konserve mısır', 'mısır konservesi|salata mısırı|süt mısır', 'B:Sweetcorn, canned, drained', 'yemek kaşığı', 20, 'kase:150,kutu:285,bardak:150'),
    ('Közlenmiş mısır', 'közde mısır|köz mısır|ızgara mısır|süt mısır közleme', 'B:Sweetcorn, grilled', 'adet', 150, ''),
    ('Konserve mantar', 'mantar konservesi', 'B:Button mushroom, canned, drained', P, 100, 'kutu:200'),
    ('Konserve bezelye', 'bezelye konservesi', 'B:Pea green, canned, drained', 'kase', 150, 'yemek kaşığı:20,kutu:400'),
    ('Konserve domates', 'domates konservesi|soyulmuş domates', 'B:Tomato peeled, canned', 'kase', 200, 'kutu:400'),
    ('Domates rendesi', 'domates püresi|rende domates|passata', 'B:Tomato puree', 'yemek kaşığı', 15, 'kase:200,su bardağı:220'),
    ('Kuru domates', 'kurutulmuş domates|güneşte kurutulmuş domates', 'U:Tomatoes, sun-dried', 'adet', 4, 'yemek kaşığı:8'),
    ('Yağda kuru domates', 'zeytinyağlı kuru domates|kuru domates yağda', 'B:Tomato dried, in oil, canned, drained', 'adet', 6, 'yemek kaşığı:12'),
    ('Kapari', 'gebre otu', 'B:Capers pickled, canned, drained', 'tatlı kaşığı', 5, ''),
    ('Jalapeno turşusu', 'jalapeno|halapenyo', 'B:Chilli pepper pickled, drained', 'yemek kaşığı', 10, 'dilim:2'),
    ('Salatalık turşusu', 'kornişon|kornişon turşu|hıyar turşusu', 'B:Gherkin lactic acid fermented, drained', 'adet', 20, 'porsiyon:60'),
    ('Lahana turşusu', 'sauerkraut|lahana turşu', 'B:Sauerkraut drained, raw', P, 60, 'kase:150'),
    ('Kimchi', 'kimçi', 'U:Cabbage, kimchi', P, 60, ''),
    ('Nori yosunu', 'nori|yosun|deniz yosunu', 'B:Sushi nori (toasted)', 'yaprak', 3, 'adet:3'),
    ('Haşlanmış patates (kabuklu)', 'kabuklu haşlanmış patates|kabuğuyla haşlanmış patates', 'B:Potatoe unpeeled, boiled', 'adet', 150, 'porsiyon:200'),
    ('Fırın patates (sade)', 'fırın patates|fırında patates|fırınlanmış patates|sade fırın patates|airfryer patates', 'B:Potatoe unpeeled, baked', 'adet', 150, 'porsiyon:200,dilim:15'),
    ('Çiğ patates', 'patates (çiğ)|çiğ patates', 'B:Potatoe peeled, raw', 'adet', 150, ''),
    ('Fırında tatlı patates', oven('tatlı patates') + '|tatlı patates', 'U:Sweet potato, cooked, baked in skin, flesh, without salt', 'adet', 140, 'porsiyon:150'),
    ('Ajvar', 'ajvar sos|kırmızı biber ezmesi', 'B:Ajvar, canned', 'yemek kaşığı', 15, ''),
]:
    add(n, a, s, u, g, m, 'sebze')

# ---------------------------------------------------------------- Bakliyat ve tahıllar (haşlanmış)
KB = 'kase'
BM = 'yemek kaşığı:20,su bardağı:170,porsiyon:150,avuç:50'
for n, a, s in [
    ('nohut', 'nohut konservesi|konserve nohut|sade nohut', 'U:Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled'),
    ('kuru fasulye', 'fasulye|beyaz fasulye|konserve fasulye', 'U:Beans, great northern, mature seeds, cooked, boiled'),
    ('barbunya', 'konserve barbunya', 'U:Beans, cranberry (roman), mature seeds, cooked, boiled'),
    ('yeşil mercimek', 'mercimek|kara mercimek|siyah mercimek|beluga mercimek', 'U:Lentils, mature seeds, cooked, boiled, without salt'),
    ('kırmızı mercimek', 'sarı mercimek', 'B:Lentil red, mature, boiled'),
    ('kırmızı fasulye', 'meksika fasulyesi|kidney fasulye|barbunya fasulye|konserve meksika fasulyesi', 'U:Beans, kidney, red, mature seeds, cooked'),
    ('siyah fasulye', '', 'U:Beans, black, mature seeds, cooked, boiled'),
    ('lima fasulyesi', 'bombay fasulyesi|bomba fasulye', 'U:Lima beans, large, mature seeds, cooked, boiled'),
    ('maş fasulyesi', 'maş', 'U:Mung beans, mature seeds, cooked, boiled, without salt'),
    ('börülce', 'kuru börülce', 'B:Cowpea/black-eyed pea, mature, boiled'),
    ('kuru bakla', 'bakla kuru', 'U:Broadbeans (fava beans), mature seeds, cooked, boiled, without salt'),
    ('soya fasulyesi', 'soya', 'U:Soybeans, mature cooked, boiled, without salt'),
    ('kuru bezelye', 'kırık bezelye', 'U:Peas, split, mature seeds, cooked, boiled'),
    ('acı bakla', 'termiye|lupin|yahudi baklası', 'U:Lupins, mature seeds, cooked, boiled, without salt'),
]:
    add('Haşlanmış ' + n, '|'.join(boiled(x) if 'konserve' not in x and 'sade' not in x else x for x in [n] + [x for x in a.split('|') if x]), s, KB, 150, BM, 'ana')
GM = 'yemek kaşığı:20,su bardağı:160,kase:180'
for n, a, s in [
    ('Haşlanmış pirinç', boiled('pirinç') + '|sade pirinç|yağsız pilav|yağsız pirinç pilavı|yağsız pirinç|lapa|pirinç lapası|diyet pilav|basmati pirinç|haşlanmış basmati pirinç|yasemin pirinci', 'U:Rice, white, long-grain, cooked'),
    ('Haşlanmış esmer pirinç', boiled('esmer pirinç') + '|esmer pirinç|kepekli pirinç|yağsız esmer pilav', 'U:Rice, brown, long-grain, cooked'),
    ('Haşlanmış siyah pirinç / yabani pirinç', 'yabani pirinç|haşlanmış yabani pirinç|siyah pirinç|haşlanmış siyah pirinç', 'U:Wild rice, cooked'),
    ('Haşlanmış bulgur', boiled('bulgur') + '|sade bulgur|yağsız bulgur|yağsız bulgur pilavı', 'U:Bulgur, cooked'),
    ('Haşlanmış kinoa', boiled('kinoa') + '|sade kinoa|pişmiş kinoa', 'U:Quinoa, cooked'),
    ('Haşlanmış karabuğday', boiled('karabuğday') + '|sade karabuğday', 'U:Buckwheat groats, roasted, cooked'),
    ('Haşlanmış buğday', boiled('buğday') + '|aşurelik buğday|yarma|haşlanmış yarma|haşlanmış aşurelik buğday|diri buğday', 'B:Wheat whole grain, boiled'),
    ('Haşlanmış arpa', boiled('arpa') + '|arpa', 'U:Barley, pearled, cooked'),
    ('Haşlanmış darı', boiled('darı') + '|darı|millet', 'U:Millet, cooked'),
    ('Haşlanmış kuskus', boiled('kuskus') + '|sade kuskus|yağsız kuskus', 'U:Couscous, cooked'),
    ('Haşlanmış amarant', 'amarant|amaranth', 'U:Amaranth grain, cooked'),
    ('Haşlanmış siyez', 'siyez buğdayı|haşlanmış siyez buğdayı', 'B:Einkorn wheat whole grain, boiled'),
    ('Haşlanmış makarna', boiled('makarna') + '|sade makarna|yağsız makarna|sossuz makarna|haşlanmış spagetti|sade spagetti|haşlanmış penne|haşlanmış burgu makarna|haşlanmış erişte|soslanmamış makarna', 'U:Pasta, cooked, without added salt'),
    ('Haşlanmış tam buğday makarna', 'tam buğday makarna|kepekli makarna|haşlanmış kepekli makarna|esmer makarna|sade tam buğday makarna', 'B:Wholemeal pasta egg-free, boiled'),
    ('Glütensiz makarna', 'haşlanmış glütensiz makarna', 'B:Pasta egg-free, gluten-free, boiled'),
    ('Pirinç eriştesi', 'pirinç noodle|haşlanmış pirinç eriştesi|rice noodle', 'U:Rice noodles, cooked'),
    ('Cam eriştesi', 'cam noodle|glass noodle|cam erişte', 'B:Glass noodles made from mung bean starch, boiled'),
    ('Haşlanmış noodle', 'sade noodle|yumurtalı noodle|haşlanmış erişte noodle', 'B:Egg pasta, boiled'),
    ('Polenta', 'mısır lapası|mamalika', 'B:Polenta (Maize semolina prepared with water, fat and salt), boiled'),
    ('Yulaf lapası (suyla)', 'suyla yulaf|suda yulaf|sulu yulaf|yulaf lapası suyla', 'U:Cereals, oats, regular and quick, cooked with water, without salt'),
    ('İrmik lapası (suyla)', 'irmik lapası', 'B:Durum wheat semolina, boiled'),
]:
    add(n, a, s, P, 180, GM, 'ana')
for n, a, s, u, g, m, gr in [
    ('Tofu', 'soya peyniri|tofu peyniri|çiğ tofu', 'B:Tofu', P, 100, 'dilim:40,küp:15', 'ana'),
    ('Kızarmış tofu', 'tavada tofu|fırında tofu|sote tofu', 'B:Tofu, fried without fat (pan)', P, 100, 'dilim:35,küp:12', 'ana'),
    ('İpek tofu', 'silken tofu|yumuşak tofu', 'B:Silken tofu', P, 100, '', 'ana'),
    ('Tempeh', 'tempe', 'U:Tempeh', P, 100, 'dilim:30', 'ana'),
    ('Seitan', 'buğday eti|buğday proteini eti', 'B:Meat substitute containing gluten (seitan)', P, 100, '', 'ana'),
    ('Soya kıyması', 'soya kıyma|bitkisel kıyma|vegan kıyma|soya eti', 'B:Plant-based mince, made from texturised soya protein, plain, soaked, fried without fat (pan)', P, 120, 'yemek kaşığı:15', 'ana'),
    ('Vegan köfte', 'bitkisel köfte|soya köftesi|vegan burger köftesi', 'B:Soya burgers, fried without fat (pan)', 'adet', 60, '', 'ana'),
    ('Natto', 'fermente soya', 'U:Natto', P, 50, '', 'ana'),
    ('Miso ezmesi', 'miso sos', 'B:Miso/soya bean paste', 'yemek kaşığı', 17, '', 'diger'),
    ('Pirinç patlağı (sade)', 'patlamış pirinç|puffed rice', 'B:Rice puffed, unsweetened', KB, 25, 'adet:9', 'kahvalti'),
    ('Mısır galetası', 'mısır patlağı galetası|corn cake', 'B:Puffed maize waffles salted', 'adet', 8, '', 'kahvalti'),
    ('Buğday kepeği', 'kepek', 'U:Wheat bran, crude', 'yemek kaşığı', 5, '', 'diger'),
    ('Yulaf kepeği', 'yulaf kepek', 'U:Oat bran, raw', 'yemek kaşığı', 7, '', 'kahvalti'),
    ('Buğday özü', 'ruşeym|buğday ruşeymi', 'U:Wheat germ, crude', 'yemek kaşığı', 7, '', 'kahvalti'),
    ('Galeta / grissini', 'galeta|grissini|kepekli galeta|sade galeta', 'U:Bread, sticks, plain', 'adet', 6, 'paket:120,porsiyon:30', 'ekmek'),
    ('Etimek', 'kızarmış ekmek|etimek kepekli|melba toast', 'U:Crackers, rusk toast', 'dilim', 9, 'adet:9', 'ekmek'),
    ('Kızarmış ekmek (tost makinesi)', 'tost ekmeği kızarmış|kızarmış beyaz ekmek|kızarmış tost ekmeği', 'U:Bread, white, toasted', 'dilim', 25, '', 'ekmek'),
    ('Glütensiz ekmek', 'glutensiz ekmek', 'U:Bread, gluten-free, white, made with rice flour, corn starch', 'dilim', 30, '', 'ekmek'),
    ('Wasa / çavdar gevreği', 'wasa|çavdar kraker|gevrek ekmek|crispbread', 'U:Crackers, crispbread, rye', 'adet', 10, 'dilim:10', 'ekmek'),
    ('Pumpernickel', 'alman ekmeği|siyah ekmek', 'U:Bread, pumpernickel', 'dilim', 40, '', 'ekmek'),
    ('Pita ekmeği', 'pita|gobit|gobit ekmeği', 'U:Bread, pita, white', 'adet', 60, '', 'ekmek'),
    ('Hamburger ekmeği', 'burger ekmeği|sandviç ekmeği|hot dog ekmeği', 'U:Rolls, hamburger or hotdog, plain', 'adet', 55, '', 'ekmek'),
    ('Tortilla', 'tortilla ekmeği|dürüm ekmeği|wrap ekmeği|tortilla lavaş', 'U:Tortillas, ready-to-bake or -fry, flour, refrigerated', 'adet', 50, '', 'ekmek'),
    ('Mısır tortillası', 'taco ekmeği|corn tortilla', 'U:Tortillas, ready-to-bake or -fry, corn', 'adet', 25, '', 'ekmek'),
]:
    add(n, a, s, u, g, m, gr)

# ---------------------------------------------------------------- Meyveler
# ad, ek adlar, kaynak, adet g, birim, birim g
for n, a, s, u, g, m in [
    ('Ahududu', 'frambuaz|taze ahududu', 'B:Raspberry, raw', KB, 125, 'adet:4,avuç:60'),
    ('Böğürtlen', 'taze böğürtlen', 'B:Blackberry, raw', KB, 125, 'adet:4,avuç:60'),
    ('Yaban mersini', 'blueberry|likapa|maviyemiş|taze yaban mersini', 'U:Blueberries, raw', KB, 125, 'adet:1.5,avuç:60'),
    ('Bektaşi üzümü', 'gooseberry', 'B:Gooseberry, raw', 'avuç', 60, 'adet:4'),
    ('Altın çilek', 'physalis|fizalis|güveyfeneri', 'B:Cape gooseberry, raw', 'avuç', 50, 'adet:5'),
    ('Siyah frenk üzümü', 'cassis|siyah frenk', 'B:Black currant, raw', 'avuç', 50, ''),
    ('Mürver', 'mürver meyvesi', 'B:Elderberry, raw', 'avuç', 50, ''),
    ('Turna yemişi', 'cranberry|taze kızılcık amerikan', 'U:Cranberries, raw', 'avuç', 50, ''),
    ('Karadut', 'kara dut|siyah dut|mor dut', 'B:Mulberry, raw', 'avuç', 60, 'adet:3,kase:140'),
    ('Vişne', 'taze vişne', 'B:Sour cherry, raw', 'avuç', 80, 'adet:6,kase:150'),
    ('Nektarin', 'tüysüz şeftali|nektari', 'B:Nectarine, raw', 'adet', 140, ''),
    ('Can erik', 'yeşil erik|can eriği|papaz eriği', '=40,0.7,8.5,0.2', 'adet', 12, 'avuç:60,kase:150'),
    ('Mürdüm eriği', 'mürdüm erik|siyah erik|kırmızı erik', 'B:Blue plum, raw', 'adet', 40, ''),
    ('Sarı erik', 'mirabelle|sultan eriği', 'B:Mirabelle plum, raw', 'adet', 20, ''),
    ('Muşmula', 'döngel|beşbıyık', 'B:Medlar, raw', 'adet', 20, ''),
    ('Yenidünya (malta eriği)', 'yeni dünya|yenidünya|malta eriği', 'U:Loquats, raw', 'adet', 30, ''),
    ('Hünnap', 'hünnap meyvesi|çin hurması', 'U:Jujube, raw', 'adet', 8, 'avuç:40'),
    ('Ahlat', 'yaban armudu|dağ armudu', 'B:Pear, raw', 'adet', 40, ''),
    ('İğde', 'iğde meyvesi', '=280,4,65,1', 'avuç', 30, 'adet:2'),
    ('Taze hurma', 'yaş hurma', 'B:Date, raw', 'adet', 12, ''),
    ('Medjool hurma', 'hurma medjool|iri hurma|kudüs hurması|medine hurması|iri hurma', 'U:Dates, medjool', 'adet', 22, ''),
    ('Frenk inciri', 'dikenli incir|babutsa|kaynana dili', 'B:Prickly pear, raw', 'adet', 80, ''),
    ('Çarkıfelek', 'passion fruit|maracuja|çarkıfelek meyvesi', 'B:Passion fruit, raw', 'adet', 20, ''),
    ('Liçi', 'lychee|litchi', 'B:Lychee, raw', 'adet', 10, ''),
    ('Guava', 'guayaba', 'B:Guava, raw', 'adet', 60, ''),
    ('Ejder meyvesi', 'pitaya|dragon fruit|ejder', '=57,0.4,13,0.1', 'adet', 250, 'dilim:30'),
    ('Yıldız meyvesi', 'karambola|starfruit', 'B:Carambola/star fruit, raw', 'adet', 90, 'dilim:10'),
    ('Rambutan', 'rambutan meyvesi', 'B:Rambutan, raw', 'adet', 10, ''),
    ('Mangosteen', 'mangostan', 'B:Mangosteen, raw', 'adet', 50, ''),
    ('Jackfruit', 'nangka|jak meyvesi', 'B:Jackfruit, raw', KB, 150, ''),
    ('Durian', 'durian meyvesi', 'U:Durian, raw or frozen', KB, 150, ''),
    ('Demirhindi', 'tamarind', 'U:Tamarinds, raw', 'yemek kaşığı', 15, ''),
    ('Pomelo', 'şadok', 'B:Pomelo, raw', 'dilim', 60, 'adet:500'),
    ('Klementin', 'clementine|satsuma', 'B:Clementine, raw', 'adet', 70, ''),
    ('Kan portakalı', 'kırmızı portakal|kanlı portakal', 'B:Orange, raw', 'adet', 140, ''),
    ('Misket limonu', 'lime|yeşil limon', 'B:Lime, raw', 'adet', 50, 'dilim:7'),
    ('Kumkuat', 'kamkat|kumquat', 'B:Kumquat, raw', 'adet', 18, ''),
    ('Bergamot', 'turunç', 'B:Lemon, raw', 'adet', 100, ''),
    ('Taze hindistan cevizi', 'hindistan cevizi içi|koko', 'B:Coconut meat, raw', 'dilim', 30, 'adet:400'),
    ('Plantain (haşlanmış)', 'plantain|pişirmelik muz', 'B:Plantain, boiled', P, 150, ''),
    ('Kırmızı üzüm', 'siyah üzüm|kara üzüm', 'B:Grape red, raw', 'salkım', 150, 'adet:6,kase:150,avuç:70'),
    ('Beyaz üzüm', 'yeşil üzüm|çekirdeksiz üzüm|sultaniye üzümü', 'B:Grape white, raw', 'salkım', 150, 'adet:5,kase:150,avuç:70'),
    ('Yeşil elma', 'ekşi elma|granny smith', 'U:Apples, raw, granny smith, with skin', 'adet', 160, 'dilim:20'),
    ('Kırmızı elma', 'starking|amasya elması|kabuklu elma', 'U:Apples, raw, red delicious, with skin', 'adet', 160, 'dilim:20'),
    ('Soyulmuş elma', 'kabuksuz elma', 'B:Apple peeled, raw', 'adet', 135, 'dilim:18'),
    ('Fırında elma', 'elma fırın|pişmiş elma', 'B:Apple, stewed', 'adet', 140, ''),
    ('Haşlanmış ayva', 'ayva haşlama|pişmiş ayva', 'B:Quince, boiled', 'adet', 200, 'dilim:50'),
    ('Konserve ananas', 'ananas konservesi', 'B:Pineapple sugared, canned, drained', 'dilim', 40, 'kase:150'),
    ('Konserve şeftali', 'şeftali konservesi', 'B:Peach sugared, canned, drained', KB, 150, 'adet:60'),
    ('Meyve kokteyli (konserve)', 'meyve kokteyli|konserve meyve', 'B:Fruit mix/fruit cocktail, sugared, canned, drained', KB, 150, ''),
    ('Dondurulmuş orman meyveleri', 'orman meyveleri|donuk meyve|dondurulmuş meyve|berry mix', 'B:Berry mix with sour cherries, unsweetened, raw', KB, 125, 'avuç:60'),
    ('Elma püresi', 'elma ezmesi|şekersiz elma püresi', 'B:Apple sauce/apple compote, unsweetened, canned', KB, 150, 'yemek kaşığı:20'),
    ('Aronya', 'aronia', '=50,0.7,12,0.2', 'avuç', 50, ''),
    ('Goji berry', 'kurt üzümü|goji', 'U:Goji berries, dried', 'yemek kaşığı', 10, 'avuç:28'),
    ('Kapari meyvesi', 'karavun', 'B:Capers pickled, canned, drained', 'yemek kaşığı', 10, ''),
]:
    add(n, a, s, u, g, m, 'meyve')
for n, a, s, u, g, m in [
    ('Kuru elma', 'elma kurusu|elma cipsi', 'B:Apple, dried', 'avuç', 25, 'dilim:3'),
    ('Kuru vişne', 'vişne kurusu|kuru kiraz', 'B:Sweet cherry, dried', 'avuç', 30, 'adet:2'),
    ('Kuru mango', 'mango kurusu', 'B:Mango, dried', 'dilim', 8, 'avuç:30'),
    ('Kuru yaban mersini (şekerli)', 'kurutulmuş yaban mersini|kuru cranberry|craisins', 'B:Cranberries dried, sugared', 'yemek kaşığı', 10, 'avuç:30'),
    ('Kuş üzümü', 'kuşüzümü', 'U:Currants, zante, dried', 'yemek kaşığı', 9, 'avuç:30'),
    ('Siyah kuru üzüm', 'çekirdekli kuru üzüm|kara kuru üzüm', 'B:Currant (grape dried)', 'yemek kaşığı', 10, 'avuç:30,adet:0.5'),
    ('Trabzon hurması kurusu', 'kuru trabzon hurması|cennet hurması kurusu', 'U:Persimmons, japanese, dried', 'adet', 34, ''),
    ('Muz cipsi', 'muz kurusu cips|banana chips', 'B:Banana crips/banana chips, deep-fried, sweetened', 'avuç', 30, 'adet:2'),
    ('Haşlanmış kestane', boiled('kestane'), 'B:Sweet chestnut, boiled', 'adet', 10, 'avuç:50,porsiyon:80'),
    ('Kestane kebap', 'közlenmiş kestane|közde kestane|kızarmış kestane|fırında kestane', 'B:Sweet chestnut, grilled', 'adet', 10, 'avuç:50,porsiyon:80'),
    ('Çam fıstığı', 'dolmalık fıstık|künar', 'U:Nuts, pine nuts, dried', 'yemek kaşığı', 9, 'avuç:30,adet:0.2'),
    ('Kabak çekirdeği', 'kabak çekirdeği içi|beyaz çekirdek', 'B:Pumpkin seed roasted without fat', 'avuç', 30, 'yemek kaşığı:10,adet:0.25'),
    ('Ay çekirdeği içi', 'çekirdek içi|ayçekirdeği içi', 'B:Sunflower seeds roasted without fat', 'yemek kaşığı', 9, 'avuç:30'),
    ('Tuzlu fıstık', 'tuzlu yer fıstığı|kavrulmuş tuzlu fıstık|kokteyl fıstık', 'B:Peanut roasted, salted', 'avuç', 30, 'adet:1'),
    ('Soslu fıstık', 'kaplamalı fıstık|çıtır fıstık', 'B:Peanut roasted, crispy coated', 'avuç', 30, 'adet:1.5'),
    ('Haşhaş tohumu', 'haşhaş|haşhaş ezmesi', 'B:Poppy seed', 'yemek kaşığı', 9, ''),
    ('Chia tohumu', 'chia|çiya|çiya tohumu', 'U:Seeds, chia seeds, dried', 'yemek kaşığı', 12, 'tatlı kaşığı:5'),
    ('Kenevir tohumu', 'kendir tohumu|hemp|çedene', 'U:Seeds, hemp seed, hulled', 'yemek kaşığı', 10, ''),
    ('Kuruyemişli kuru meyve', 'öğrenci karışımı|trail mix|kuru meyve karışımı', 'B:Fruit and nut mix', 'avuç', 30, ''),
    ('Hindistan cevizi rendesi', 'hindistan cevizi tozu|rendelenmiş hindistan cevizi', 'B:Coconut meat, grated, dried', 'yemek kaşığı', 6, ''),
]:
    add(n, a, s, u, g, m, 'kuruyemis')

# ---------------------------------------------------------------- Süt ürünleri
for n, a, s, u, g, m, gr in [
    ('Yağsız süt', 'süt yağsız', 'B:Milk skimmed, fresh, max. 0.1 % fat, pasteurised', 'bardak', 200, 'kupa:250', 'icecek'),
    ('Laktozsuz süt', 'laktozsuz yarım yağlı süt', 'B:Milk low-fat, 1.5 % fat, lactose-free, ultra-heated', 'bardak', 200, 'kupa:250', 'icecek'),
    ('Keçi sütü', 'keçi süt', 'U:Milk, goat, fluid, with added vitamin D', 'bardak', 200, '', 'icecek'),
    ('Koyun sütü', 'koyun süt', 'U:Milk, sheep, fluid', 'bardak', 200, '', 'icecek'),
    ('Manda sütü', 'camız sütü|manda süt', 'U:Milk, indian buffalo, fluid', 'bardak', 200, '', 'icecek'),
    ('Badem sütü (şekersiz)', 'şekersiz badem sütü', 'B:Almond drink unsweetened', 'bardak', 200, '', 'icecek'),
    ('Yulaf sütü (şekersiz)', 'şekersiz yulaf sütü', 'B:Oat drink unsweetened', 'bardak', 200, '', 'icecek'),
    ('Soya sütü (şekersiz)', 'şekersiz soya sütü', 'B:Soya drink unsweetened', 'bardak', 200, '', 'icecek'),
    ('Pirinç sütü', 'pirinç içeceği', 'B:Rice drink unsweetened', 'bardak', 200, '', 'icecek'),
    ('Hindistan cevizi sütü (konserve)', 'hindistan cevizi sütü|coconut milk', 'B:Coconut milk', 'yemek kaşığı', 15, 'su bardağı:200,kutu:400', 'diger'),
    ('Peyniraltı suyu', 'peynir suyu|whey suyu', 'B:Sweet whey', 'bardak', 200, '', 'icecek'),
    ('Yayıkaltı / buttermilk', 'buttermilk|yayıkaltı', 'B:Buttermilk', 'bardak', 200, '', 'icecek'),
    ('Koyun yoğurdu', 'koyun yoğurt', "B:Yogurt made from sheep's milk", KB, 200, 'yemek kaşığı:30', 'kahvalti'),
    ('Manda yoğurdu', 'kaymaklı yoğurt|manda yoğurt', '=105,4.2,4.8,7.6', KB, 200, 'yemek kaşığı:30', 'kahvalti'),
    ('Keçi yoğurdu', 'keçi yoğurt', '=70,3.6,4.5,4.2', KB, 200, 'yemek kaşığı:30', 'kahvalti'),
    ('Yağsız yoğurt', 'sıfır yağlı yoğurt', 'B:Yogurt from skimmed milk, max. 0.5 % fat', KB, 200, 'yemek kaşığı:30', 'kahvalti'),
    ('Yarım yağlı yoğurt', 'az yağlı yoğurt', 'B:Yogurt low-fat, min. 1.5 % to max. 1.8 % fat', KB, 200, 'yemek kaşığı:30', 'kahvalti'),
    ('Soya yoğurdu', 'vegan yoğurt|bitkisel yoğurt', 'B:Plant-based yogurt alternative, made from soya, unsweetened', KB, 150, 'yemek kaşığı:30', 'kahvalti'),
    ('Ekşi krema', 'sour cream', 'B:Sour cream min. 20 % fat', 'yemek kaşığı', 15, '', 'diger'),
    ('Kahve kreması', 'kahve sütü|coffee cream', 'B:Coffee cream min. 10 % fat', 'tatlı kaşığı', 7, 'adet:10', 'diger'),
    ('Yoğunlaştırılmış süt', 'tatlandırılmış yoğun süt|kondense süt|condensed milk', 'B:Condensed milk min. 8 % fat, sweetened', 'yemek kaşığı', 20, '', 'diger'),
    ('Süt tozu', 'toz süt|yağlı süt tozu', 'U:Milk, dry, whole, without added vitamin D', 'yemek kaşığı', 8, '', 'diger'),
    ('Yağsız süt tozu', 'yağsız toz süt', 'U:Milk, dry, nonfat, without added vitamin A and vitamin D', 'yemek kaşığı', 8, '', 'diger'),
    ('Ricotta', 'rikotta', 'U:Cheese, ricotta, whole milk', 'yemek kaşığı', 30, 'kase:150', 'kahvalti'),
    ('Mascarpone', 'maskarpon|maskarpone', '=420,5,4,43', 'yemek kaşığı', 20, '', 'kahvalti'),
    ('Burrata', 'burrata peyniri', '=290,13,2,26', 'adet', 125, 'porsiyon:60', 'kahvalti'),
    ('Brie', 'brie peyniri', 'U:Cheese, brie', 'dilim', 25, '', 'kahvalti'),
    ('Camembert', 'kamamber|camembert peyniri', 'U:Cheese, camembert', 'dilim', 25, '', 'kahvalti'),
    ('Rokfor', 'rokfor peyniri|mavi peynir|gorgonzola|blue cheese', 'U:Cheese, blue', 'dilim', 20, 'yemek kaşığı:15', 'kahvalti'),
    ('Gouda', 'gouda peyniri', 'U:Cheese, gouda', 'dilim', 20, '', 'kahvalti'),
    ('Edam', 'edam peyniri', 'U:Cheese, edam', 'dilim', 20, '', 'kahvalti'),
    ('Emmental', 'emmental peyniri|isviçre peyniri|delikli peynir', 'B:Emmentaler cheese min. 45 % fat in dry matter', 'dilim', 20, '', 'kahvalti'),
    ('Provolone', 'provolone peyniri', 'U:Cheese, provolone', 'dilim', 20, '', 'kahvalti'),
    ('Yağsız mozzarella', 'light mozzarella', 'B:Mozzarella min. 20 % fat in dry matter', 'dilim', 30, 'top:125', 'kahvalti'),
    ('Yağsız lor', 'light lor|yağsız lor peyniri|tuzsuz lor', 'U:Cheese, cottage, nonfat, uncreamed, dry', 'yemek kaşığı', 20, 'kase:150', 'kahvalti'),
    ('Üçgen peynir', 'karper|krem peynir üçgen|eritme peynir|la vache|sürülebilir üçgen peynir', '=240,9,6,20', 'adet', 13, '', 'kahvalti'),
    ('Vegan peynir', 'bitkisel peynir', 'B:Plant-based cheese alternative, vegetable fat based, vegan', 'dilim', 20, '', 'kahvalti'),
    ('Tereyağı (yarım yağlı)', 'light tereyağı|yarım yağlı tereyağı', 'B:Butter half fat', 'tatlı kaşığı', 5, 'yemek kaşığı:13', 'kahvalti'),
]:
    add(n, a, s, u, g, m, gr)

# ---------------------------------------------------------------- Yağ, sos, baharat, tatlandırıcı
SP = 'tatlı kaşığı'
for n, a, s, u, g, m in [
    ('Ayçiçek yağı', 'ayçiçeği yağı|sıvı yağ|çiçek yağı|kızartma yağı', 'B:Sunflower oil', 'yemek kaşığı', 13, 'tatlı kaşığı:5,çay kaşığı:3'),
    ('Ceviz yağı', 'badem yağı|üzüm çekirdeği yağı', 'B:Walnut oil', 'yemek kaşığı', 13, SP + ':5'),
    ('Keten tohumu yağı', 'keten yağı', 'B:Linseed oil', 'yemek kaşığı', 13, SP + ':5'),
    ('Soya yağı', 'soya fasulyesi yağı', 'B:Soya oil', 'yemek kaşığı', 13, ''),
    ('Hindistan cevizi yağı', 'coconut oil', 'B:Coconut oil', 'yemek kaşığı', 13, SP + ':5'),
    ('Kakao yağı', 'cocoa butter', 'B:Cocoa butter', 'yemek kaşığı', 13, ''),
    ('Elma sirkesi', 'sirke|beyaz sirke', 'B:Apple cider vinegar', 'yemek kaşığı', 15, ''),
    ('Limon suyu', 'taze limon suyu|sıkma limon', 'B:Lemon juice', 'yemek kaşığı', 15, 'bardak:200'),
    ('Tuz', 'sofra tuzu|himalaya tuzu', 'B:Common salt/table salt', 'çay kaşığı', 5, 'tutam:0.5'),
    ('Karabiber', 'kara biber|çekilmiş karabiber', 'U:Spices, pepper, black', 'çay kaşığı', 2, 'tutam:0.3'),
    ('Pul biber', 'kırmızı pul biber|toz biber|toz kırmızı biber|isot|urfa biberi|maraş biberi', 'U:Spices, paprika', 'çay kaşığı', 2, SP + ':3'),
    ('Kimyon', 'toz kimyon', 'U:Spices, cumin seed', 'çay kaşığı', 2, ''),
    ('Tarçın', 'toz tarçın|çubuk tarçın', 'U:Spices, cinnamon, ground', 'çay kaşığı', 2.5, ''),
    ('Zerdeçal', 'toz zerdeçal|hint safranı', 'U:Spices, turmeric, ground', 'çay kaşığı', 3, ''),
    ('Köri baharatı', 'köri|köri tozu', 'U:Spices, curry powder', 'çay kaşığı', 2, ''),
    ('Kekik', 'kuru kekik', 'U:Spices, thyme, dried', 'çay kaşığı', 1, ''),
    ('Kuru nane', 'nane kurusu', 'U:Spearmint, dried', 'çay kaşığı', 0.5, ''),
    ('Sumak', 'toz sumak', '=300,6,60,6', 'çay kaşığı', 2.5, ''),
    ('Zencefil tozu', 'toz zencefil', 'U:Spices, ginger, ground', 'çay kaşığı', 2, ''),
    ('Çörek otu', 'çörekotu', '=520,18,40,33', 'çay kaşığı', 3, 'yemek kaşığı:9'),
    ('Kabartma tozu', 'karbonat|baking soda', 'B:Baking powder', 'paket', 10, 'çay kaşığı:4'),
    ('Maya', 'yaş maya|kuru maya|instant maya', "B:Baker's yeast fresh, pressed", 'paket', 42, SP + ':5'),
    ('Besin mayası', 'nutritional yeast|bira mayası', 'B:Yeast flakes/nutritional yeast', 'yemek kaşığı', 5, ''),
    ('Jelatin', 'toz jelatin|yaprak jelatin', 'B:Gelatine', 'yaprak', 2, 'yemek kaşığı:9'),
    ('Kolajen tozu', 'kolajen|collagen', '=360,90,0,0', 'ölçek', 10, ''),
    ('Eritritol', 'stevia|tatlandırıcı|şekersiz tatlandırıcı|sakarin', '=0,0,0,0', 'tatlı kaşığı', 5, 'adet:0.1'),
    ('Kaynamış süt şurubu / pekmez özü', 'keçiboynuzu özü|andız pekmezi|harnup özü', 'B:Treacle/molasses, dark', 'yemek kaşığı', 20, ''),
    ('Wasabi', 'vasabi', 'B:Wasabi paste, canned', 'çay kaşığı', 5, ''),
    ('Sushi zencefili', 'gari|zencefil turşusu', 'B:Sushi ginger (Gari), canned', 'yemek kaşığı', 10, ''),
    ('Hollandez sos', 'hollandaise', 'B:Sauce Hollandaise, canned', 'yemek kaşığı', 15, ''),
    ('Tatlı ekşi sos', 'sweet chili|sweet chili sos|tatlı acı sos', 'U:Sauce, sweet and sour, ready-to-serve', 'yemek kaşığı', 17, ''),
    ('Teriyaki sos', 'teriyaki sosu', 'U:Sauce, teriyaki, ready-to-serve', 'yemek kaşığı', 18, ''),
    ('Balık sosu', 'fish sauce', 'U:Sauce, fish, ready-to-serve', 'yemek kaşığı', 18, ''),
    ('Worcestershire sos', 'worcester sos', 'U:Sauce, worcestershire', SP, 6, ''),
    ('Et suyu / kemik suyu', 'et suyu|dana et suyu|kemik suyu|ilik suyu', 'U:Soup, beef broth or bouillon canned, ready-to-serve', KB, 240, 'su bardağı:200,bardak:200,kepçe:150'),
    ('Tavuk suyu', 'tavuk haşlama suyu', 'U:Soup, chicken broth, ready-to-serve', KB, 240, 'su bardağı:200,bardak:200,kepçe:150'),
    ('Sebze suyu', 'sebze bulyonu suyu', 'U:Soup, vegetable broth, ready to serve', KB, 240, 'su bardağı:200,bardak:200'),
]:
    add(n, a, s, u, g, m, 'diger')

# ---------------------------------------------------------------- Meyve/sebze suları ve içecekler
for n, a, s, u, g, m in [
    ('Domates suyu', 'domates suyu tuzlu', 'B:Tomato juice with salt', 'bardak', 200, ''),
    ('Havuç suyu', 'taze havuç suyu', 'B:Carrot juice', 'bardak', 200, ''),
    ('Pancar suyu', 'taze pancar suyu', 'B:Beetroot juice', 'bardak', 200, ''),
    ('Kereviz suyu', 'kereviz sapı suyu', 'B:Celeriac juice', 'bardak', 200, ''),
    ('Greyfurt suyu', 'taze sıkma greyfurt suyu', 'B:Grapefruit juice', 'bardak', 200, ''),
    ('Mandalina suyu', 'taze mandalina suyu', 'B:Mandarin juice', 'bardak', 200, ''),
    ('Nar suyu', 'taze sıkma nar suyu', 'U:Pomegranate juice, bottled', 'bardak', 200, ''),
    ('Üzüm suyu', 'taze üzüm suyu|şıra taze', 'B:Grape juice', 'bardak', 200, ''),
    ('Elma suyu (%100)', 'elma suyu|taze elma suyu', 'B:Apple juice', 'bardak', 200, ''),
    ('Ananas suyu', 'taze ananas suyu', 'B:Pineapple juice', 'bardak', 200, ''),
    ('Çok meyveli meyve suyu', 'multivitamin suyu|karışık meyve suyu', 'B:Multi-fruit juice', 'bardak', 200, ''),
    ('Soda', 'maden suyu|sade soda|gazlı su|mineralli su', 'B:Natural mineral water carbonated', 'şişe', 200, 'bardak:200,şişe:200'),
    ('Tonik', 'tonik suyu|tonic', 'B:Carbonated soft drink with quinine', 'bardak', 200, 'kutu:250'),
    ('Zencefilli gazoz', 'ginger ale|zencefil gazozu', 'B:Ginger Ale', 'bardak', 200, 'kutu:330'),
    ('Alkolsüz bira', 'alkolsüz malt|malt içeceği', 'B:Pilsner beer alcohol-free', 'kutu', 330, 'şişe:330,bardak:300'),
]:
    add(n, a, s, u, g, m, 'icecek')

# ---------------------------------------------------------------- Eskiden toplu satırlarda duran besinler
RTI = 'U:Alcoholic beverage, distilled, rum, 80 proof'
for n, a, s, u, g, m, gr in [
    # İçkiler (kalori alkolden gelir)
    ('Viski', 'whisky|whiskey|bourbon', '=245,0,0,0', 'tek', 40, 'duble:80,kadeh:40,shot:40', 'icecek'),
    ('Votka', 'vodka', RTI, 'tek', 40, 'duble:80,kadeh:40,shot:40', 'icecek'),
    ('Cin', 'gin', '=245,0,0,0', 'tek', 40, 'duble:80,kadeh:40,shot:40', 'icecek'),
    ('Rom', 'rum', RTI, 'tek', 40, 'duble:80,kadeh:40,shot:40', 'icecek'),
    ('Tekila', 'tequila', RTI, 'tek', 40, 'duble:80,kadeh:40,shot:40', 'icecek'),
    ('Konyak / brendi', 'konyak|brendi|kanyak', '=235,0,0,0', 'tek', 40, 'duble:80,kadeh:40', 'icecek'),
    ('Likör', 'jager|jägermeister|baileys|kahlua|nane likörü', '=310,0.2,33,3', 'tek', 40, 'kadeh:40,shot:40', 'icecek'),
    ('Vermut', 'martini vermut|aperol|campari', 'B:Vermouth sweet', 'kadeh', 80, 'bardak:150', 'icecek'),
    ('Cin tonik', 'gin tonic|cin tonic', '=75,0,6.5,0', 'bardak', 250, '', 'icecek'),
    ('Votka enerji / votka vişne', 'votka enerji|votka vişne|votka portakal', '=85,0.2,9,0', 'bardak', 250, '', 'icecek'),
    ('Kokteyl (mojito vb.)', 'kokteyl|mojito|margarita kokteyl|long island|cosmopolitan', '=110,0.1,12,0', 'bardak', 250, 'kadeh:180', 'icecek'),
    ('Kırmızı şarap', 'sek kırmızı şarap', 'U:Alcoholic beverage, wine, table, red', 'kadeh', 150, 'şişe:750,bardak:200', 'icecek'),
    ('Beyaz şarap', 'sek beyaz şarap', 'U:Alcoholic beverage, wine, table, white', 'kadeh', 150, 'şişe:750,bardak:200', 'icecek'),
    ('Şampanya / köpüklü şarap', 'şampanya|köpüklü şarap|prosecco', 'B:Quality sparkling wine dry', 'kadeh', 120, 'şişe:750', 'icecek'),
    ('Sıcak şarap', 'glühwein', 'B:Mulled wine', 'bardak', 200, 'kupa:250', 'icecek'),
    ('Elma şarabı', 'cider|sider', 'B:Cider', 'şişe', 330, 'bardak:250', 'icecek'),
    ('Light bira', 'düşük kalorili bira', 'B:Light beer', 'kutu', 330, 'şişe:330,bardak:300', 'icecek'),
    # Sıcak ve soğuk içecekler
    ('Gazoz', 'sade gazoz|sprite|limonlu gazoz', 'U:Beverages, carbonated, SPRITE, lemon-lime, without caffeine', 'kutu', 330, 'şişe:200,bardak:200', 'icecek'),
    ('Fanta / portakallı gazoz', 'fanta|portakallı gazoz|yedigün', 'U:Beverages, carbonated, orange', 'kutu', 330, 'şişe:200,bardak:200', 'icecek'),
    ('Sıcak çikolata', 'hot chocolate|kakaolu sıcak süt', 'U:Milk, chocolate beverage, hot cocoa, homemade', 'bardak', 200, 'kupa:250,fincan:150', 'icecek'),
    ('Espresso', 'double espresso|ristretto|lungo|doppio', '=9,0.1,1.7,0.2', 'fincan', 30, 'bardak:60,shot:30', 'icecek'),
    ('Hazır kahve (sade)', 'nescafe|granül kahve|sade nescafe', '=2,0.1,0.3,0', 'kupa', 250, 'bardak:200,fincan:100', 'icecek'),
    ('Macchiato', 'espresso macchiato', '=25,1.6,2.4,1', 'fincan', 60, 'bardak:90', 'icecek'),
    ('Flat white / cortado', 'flat white|cortado', '=48,2.6,3.9,2.5', 'bardak', 180, 'fincan:120', 'icecek'),
    ('Karamel macchiato', 'caramel macchiato|karamelli latte', '=70,2.6,9.6,2.2', 'bardak', 350, '', 'icecek'),
    ('Frappe', 'frappuccino|buzlu frappe', '=95,1.8,15,3.2', 'bardak', 350, '', 'icecek'),
    ('Bitki çayı', 'ıhlamur|adaçayı|papatya çayı|rezene çayı|melisa çayı|kuşburnu çayı|nane çayı|ekinezya çayı', '=1,0,0.2,0', 'bardak', 200, 'kupa:250,fincan:150', 'icecek'),
    ('Milkshake', 'milk shake|çilekli milkshake|çikolatalı milkshake', '=112,3.5,18,3', 'bardak', 350, '', 'icecek'),
    ('Komposto / hoşaf', 'komposto|hoşaf|kompot|kayısı hoşafı|üzüm hoşafı|elma kompostosu|vişne kompostosu', '=70,0.4,17,0.1', 'kase', 200, 'bardak:200', 'icecek'),
    ('Nektar (vişne, kayısı, şeftali)', 'nektar|vişne nektarı|kayısı nektarı|şeftali nektarı|vişne suyu|kayısı suyu|şeftali suyu', '=52,0.2,12.7,0', 'bardak', 200, 'kutu:200,kupa:250', 'icecek'),
    ('Meyveli maden suyu', 'meyveli soda|limonlu maden suyu|elmalı soda|karpuz çilek soda', '=22,0,5.4,0', 'şişe', 200, 'bardak:200', 'icecek'),
    # Kahvaltı, peynir, ekmek
    ('Marmelat', 'portakal marmelatı|kuşburnu marmelatı', 'U:Marmalade, orange', 'tatlı kaşığı', 8, 'yemek kaşığı:20', 'kahvalti'),
    ('Overnight oats', 'gece yulafı|gecelik yulaf|sütlü yulaf bekletme', '=125,5,17,4', 'kase', 250, '', 'kahvalti'),
    ('Yulaf lapası (sütlü)', 'porridge|oatmeal|sütlü yulaf|sütle yulaf|sütlü yulaf lapası|yulaf lapası', '=105,4.6,14.5,3.2', 'kase', 250, '', 'kahvalti'),
    ('Müsli', 'meyveli müsli|kuru müsli', '=365,10,62,7', 'kase', 50, 'yemek kaşığı:10', 'kahvalti'),
    ('Çeçil peyniri', 'çeçil|civil peyniri|tel peynir|saçaklı peynir', '=260,30,2,14', 'porsiyon', 30, 'dilim:30', 'kahvalti'),
    ('Dil peyniri', 'dil peynir', '=300,24,2,22', 'dilim', 30, 'porsiyon:30', 'kahvalti'),
    ('Gravyer', 'kars gravyeri|gruyere', 'U:Cheese, gruyere', 'dilim', 25, '', 'kahvalti'),
    ('Feta', 'feta peyniri', 'U:Cheese, feta', 'dilim', 30, 'yemek kaşığı:15', 'kahvalti'),
    ('Ezine peyniri', 'ezine|tam yağlı beyaz peynir|klasik beyaz peynir', '=310,17,2,26', 'dilim', 30, 'kibrit kutusu:30', 'kahvalti'),
    ('Yulaf ekmeği', 'yulaflı ekmek', 'U:Bread, oatmeal', 'dilim', 30, '', 'ekmek'),
    ('Mısır ekmeği (sade)', 'mısır ekmeği|karadeniz mısır ekmeği', 'U:Bread, cornbread, made with low fat (2%) milk', 'dilim', 50, '', 'ekmek'),
    ('Kepek ekmeği', 'kepekli ekmek', '=248,9,46,3', 'dilim', 30, '', 'ekmek'),
    ('Çok tahıllı ekmek', 'tahıllı ekmek|karışık tahıllı ekmek', 'U:Bread, multi-grain', 'dilim', 30, '', 'ekmek'),
    ('Tam buğday lavaş', 'kepekli lavaş|tam buğday tortilla|kepekli tortilla', '=280,9,50,5', 'adet', 60, '', 'ekmek'),
    ('Krep', 'sade krep|krep hamuru', '=205,7.5,26,7.8', 'adet', 60, '', 'kahvalti'),
    ('Kandil simidi', 'susamlı kandil simidi', '=480,8,55,25', 'adet', 20, '', 'ekmek'),
    ('Milföy böreği', 'milföy|milföy hamuru|peynirli milföy', '=420,8,36,27', 'adet', 70, '', 'ekmek'),
    ('Ekler', 'eclair|çikolatalı ekler', '=262,6.4,24,16', 'adet', 60, '', 'tatli'),
    # Tatlılar
    ('Lokma tatlısı', 'lokma|izmir lokması|saray lokması', '=360,4.5,48,17', 'adet', 15, 'porsiyon:120', 'tatli'),
    ('Tulumba tatlısı', 'tulumba', '=370,3.5,48,18', 'adet', 25, 'porsiyon:125', 'tatli'),
    ('Muhallebi', 'sade muhallebi|sakızlı muhallebi', '=125,3.2,20,3.6', 'kase', 200, 'porsiyon:200', 'tatli'),
    ('Puding', 'vanilyalı puding|muzlu puding|çikolatalı puding|kakaolu puding', '=118,3.1,19,3.3', 'kase', 200, 'porsiyon:200,kutu:120', 'tatli'),
    ('Keşkül', 'keşkül tatlısı', '=165,4.5,20,7.5', 'kase', 200, '', 'tatli'),
    ('Kalburabastı', 'kalbura bastı', '=390,4.5,50,19', 'adet', 45, '', 'tatli'),
    ('Tel kadayıf (cevizli, şerbetli)', 'kadayıf|tel kadayıf|cevizli kadayıf', '=370,5,47,18', 'porsiyon', 120, 'dilim:80', 'tatli'),
    ('Yaş pasta', 'pasta|doğum günü pastası|çikolatalı pasta|meyveli pasta|kremalı pasta', '=310,4.2,38,15.5', 'dilim', 120, 'porsiyon:120', 'tatli'),
    ('Mozaik pasta', 'mozaik', '=440,5.5,52,23.5', 'dilim', 70, '', 'tatli'),
    ('Pestil', 'dut pestili|üzüm pestili|kayısı pestili', '=320,3,76,1', 'adet', 25, 'dilim:25', 'tatli'),
    ('Makaron', 'macaron', '=420,8,55,19', 'adet', 15, '', 'tatli'),
    ('Beze', 'merenk|meringue', '=390,4,93,0.1', 'adet', 8, '', 'tatli'),
    ('Elmalı turta', 'elmalı pay|apple pie|elmalı tart', 'U:Pie, apple, enriched flour', 'dilim', 120, '', 'tatli'),
    ('Elmalı kurabiye', 'elmalı çörek', '=400,4,56,18', 'adet', 40, '', 'tatli'),
    ('Marshmallow', 'chamallows|yumuşak şeker', 'U:Candies, marshmallows', 'adet', 7, 'avuç:25', 'tatli'),
    ('Jelibon', 'haribo|jöle şeker|yupo|meyveli jelibon', '=335,6,77,0.2', 'adet', 3, 'paket:80,avuç:30', 'tatli'),
    ('Akide şekeri', 'akide|sert şeker|lolipop|bonbon şeker', 'U:Candies, hard', 'adet', 5, '', 'tatli'),
    ('Karamel', 'yumuşak karamel|toffee', 'U:Candies, caramels', 'adet', 8, '', 'tatli'),
    ('Tahin helvası (kakaolu)', 'kakaolu helva|fıstıklı helva', '=530,12,48,32', 'dilim', 40, '', 'tatli'),
    # Atıştırmalık
    ('Kraker', 'tuzlu kraker|sade kraker|baharatlı kraker', 'U:Crackers, standard snack-type', 'adet', 4, 'paket:40', 'tatli'),
    ('Çubuk kraker', 'tuzlu çubuk|stick kraker', 'U:Snacks, pretzels, hard, plain, salted', 'adet', 1.5, 'paket:40', 'tatli'),
    ('Kepekli bisküvi', 'yulaflı bisküvi|tam buğdaylı bisküvi', '=440,8,64,16.5', 'adet', 8, 'paket:80', 'tatli'),
    ('Patlamış mısır (yağsız)', 'yağsız patlamış mısır|yağsız mısır patlağı', 'U:Snacks, popcorn, air-popped', 'kase', 15, 'avuç:5', 'tatli'),
    ('Tereyağlı patlamış mısır (sinema)', 'sinema mısırı|tereyağlı patlamış mısır|yağlı patlamış mısır', 'U:Snacks, popcorn, home-prepared, oil-popped, unsalted', 'kase', 40, 'kutu:100', 'tatli'),
    ('Tortilla cipsi', 'mısır cipsi|doritos sade', 'U:Snacks, tortilla chips, plain, white corn, salted', 'paket', 40, 'avuç:20,adet:2', 'tatli'),
    # Kuruyemiş
    ('Pekan cevizi', 'pekan', 'U:Nuts, pecans', 'avuç', 30, 'adet:2.5', 'kuruyemis'),
    ('Makademya', 'macadamia|makademia', 'U:Nuts, macadamia nuts, raw', 'avuç', 30, 'adet:2.5', 'kuruyemis'),
    ('Brezilya cevizi', 'brazil nut|brezilya fıstığı', 'U:Nuts, brazilnuts, dried, unblanched', 'adet', 5, 'avuç:30', 'kuruyemis'),
    # Et, balık
    ('Antrikot', 'dana antrikot|ribeye|entrecote|kaburga biftek', '=271,25,0,19', 'porsiyon', 200, 'adet:200', 'et'),
    ('Bonfile', 'dana bonfile|ızgara bonfile|chateaubriand', '=206,29,0,9.1', 'porsiyon', 180, 'adet:180', 'et'),
    ('Kontrfile', 'dana kontrfile|striploin|new york steak', '=219,29,0,10.5', 'porsiyon', 200, 'adet:200', 'et'),
    ('T-bone / dana pirzola', 't bone|tbone|t bone steak|tomahawk|dana pirzola|dallas steak', '=276,24.2,0,19.3', 'porsiyon', 250, 'adet:350', 'et'),
    ('Urfa kebap', 'urfa|acısız adana|urfa porsiyon', '=270,16,4,21', 'porsiyon', 200, 'şiş:200', 'et'),
    ('Kapama (kuzu)', 'kuzu kapama|kapama', '=170,14,6,10', 'porsiyon', 300, '', 'et'),
    ('Büryan', 'büryan kebabı|perde büryan', '=265,25,0,18', 'porsiyon', 200, '', 'et'),
    ('Et sote', 'dana sote|etli sote', '=150,16,5,7.5', 'porsiyon', 250, '', 'et'),
    ('Kolyoz', 'kolyoz balığı', 'U:Fish, mackerel, Atlantic, cooked, dry heat', 'adet', 130, 'porsiyon:180', 'et'),
    ('Zargana', 'zargana tava', '=190,21,4,10', 'porsiyon', 150, 'adet:60', 'et'),
    ('Hamsi buğulama', 'haşlanmış hamsi|hamsi haşlama', '=125,17,2,5.5', 'porsiyon', 200, 'adet:10', 'et'),
    ('Izgara hamsi', 'hamsi ızgara|fırında hamsi|hamsi fırın|yağsız hamsi', '=170,24,0,7.8', 'porsiyon', 180, 'adet:10', 'et'),
    # Çorba ve yemek
    ('Kelle paça çorbası', 'kelle paça|paça çorbası|paça|ayak paça', '=80,8,2,4.5', 'kase', 250, 'porsiyon:300', 'corba'),
    ('Yuvalama', 'yuvarlama', '=105,5.5,9,5.3', 'kase', 300, 'porsiyon:300', 'corba'),
    ('Analı kızlı', 'analı kızlı çorbası', '=110,5,13,4.4', 'kase', 300, 'porsiyon:300', 'corba'),
    ('Ali nazik', 'alinazik|ali nazik kebap|alinazik kebabı', '=145,9,6,9.5', 'porsiyon', 300, '', 'et'),
    ('Güveç (sebzeli)', 'sebze güveç|güveçte sebze|sebzeli güveç', '=70,1.8,7,4', 'porsiyon', 250, '', 'ana'),
    ('Şakşuka', 'şakşuka meze', '=115,1.5,8,8.7', 'porsiyon', 150, 'yemek kaşığı:30', 'salata'),
    ('Firik pilavı', 'firik|freekeh|firik bulguru', '=165,5,28,3.8', 'porsiyon', 180, '', 'ana'),
    ('Siyez pilavı', 'siyez bulguru|siyez bulgur pilavı', '=150,4.5,27,3', 'porsiyon', 180, '', 'ana'),
    ('Tabule', 'tabbouleh|tabule salatası', '=120,2.5,14,6.3', 'porsiyon', 150, '', 'salata'),
    ('Pho', 'vietnam çorbası', '=60,4.5,8,1.2', 'kase', 500, '', 'corba'),
    ('Udon', 'udon eriştesi|sebzeli udon', '=125,4.5,21,2.5', 'porsiyon', 350, '', 'ana'),
    ('Yakisoba', 'chow mein|sebzeli noodle|tavuklu noodle|wok noodle', '=150,6,20,5', 'porsiyon', 350, '', 'ana'),
    ('Margherita pizza', 'margarita pizza|margherita|margarita', '=245,10.5,32,8.3', 'dilim', 100, 'adet:700,porsiyon:300', 'fastfood'),
    ('Pepperoni pizza', 'pepperoni', '=285,12,32,12', 'dilim', 105, 'adet:750,porsiyon:315', 'fastfood'),
    ('Cheeseburger', 'cheese burger|peynirli burger|peynirli hamburger', '=265,14.5,23,12.8', 'adet', 230, '', 'fastfood'),
    ('Köfte ekmek', 'ekmek arası köfte|yarım ekmek köfte', '=245,12.5,25,10.5', 'adet', 280, '', 'fastfood'),
    ('Kumru', 'izmir kumrusu|karışık kumru', '=275,12.5,28,12.5', 'adet', 250, '', 'fastfood'),
    # Sebze
    ('Kuşkonmaz (sote)', 'kuşkonmaz|asparagus|ızgara kuşkonmaz|kuşkonmaz sote', '=50,2.4,4.2,3', 'porsiyon', 150, 'adet:16', 'sebze'),
    ('Semizotu', 'semizotu yaprağı|semiz otu', 'U:Purslane, raw', 'avuç', 30, 'demet:150,porsiyon:100', 'sebze'),
    ('Çeri domates', 'cherry domates|kokteyl domates|kiraz domates', 'B:Tomato, raw', 'adet', 12, 'kase:150,avuç:60', 'sebze'),
    ('Yeşil soğan', 'taze soğan', 'B:Spring onion, raw', 'adet', 15, 'demet:120', 'sebze'),
    ('Mor soğan', 'kırmızı soğan', 'U:Onions, raw', 'adet', 100, 'dilim:10', 'sebze'),
    ('Kereviz (çiğ)', 'çiğ kereviz|rendelenmiş kereviz', 'U:Celeriac, raw', 'porsiyon', 100, 'adet:250', 'sebze'),
    ('Karnabahar kızartması', 'karnabahar kızartma|karnabahar tava|pane karnabahar', '=190,4.5,13,13.5', 'porsiyon', 150, 'adet:25', 'ana'),
    ('Zeytinyağlı kereviz', 'kereviz|kereviz yemeği|portakallı kereviz', '=95,1.5,9.5,5.8', 'porsiyon', 200, '', 'ana'),
    ('Yaprak (salamura asma)', 'asma yaprağı|salamura yaprak', '=69,4.3,11.7,2', 'yaprak', 4, 'adet:4', 'sebze'),
    ('Ebegümeci', 'ebegümeci kavurması|ebegümeci yemeği', '=70,2.5,6,4', 'porsiyon', 150, '', 'ana'),
    ('Şevketi bostan', 'şevket-i bostan|etli şevketi bostan', '=95,5,7,5.5', 'porsiyon', 200, '', 'ana'),
    # Çiğ kuru gıdalar (pişmemiş tartılır)
    ('Çiğ pirinç', 'pirinç (çiğ)|kuru pirinç|pişmemiş pirinç', 'U:Rice, white, long-grain, raw', 'su bardağı', 185, 'yemek kaşığı:14,porsiyon:60,çay bardağı:95', 'diger'),
    ('Çiğ bulgur', 'kuru bulgur|pişmemiş bulgur|bulgur (çiğ)', 'U:Bulgur, dry', 'su bardağı', 180, 'yemek kaşığı:14,porsiyon:60,çay bardağı:90', 'diger'),
    ('Çiğ makarna', 'kuru makarna|pişmemiş makarna|çiğ spagetti', 'U:Pasta, dry', 'porsiyon', 80, 'su bardağı:100,paket:500', 'diger'),
    ('Kuru nohut (çiğ)', 'çiğ nohut|kuru nohut|pişmemiş nohut', 'U:Chickpeas (garbanzo beans, bengal gram), mature seeds, raw', 'su bardağı', 180, 'yemek kaşığı:14', 'diger'),
    ('Kuru mercimek (çiğ)', 'çiğ mercimek|kuru mercimek|çiğ kırmızı mercimek|çiğ yeşil mercimek|pişmemiş mercimek', 'U:Lentils, raw', 'su bardağı', 180, 'yemek kaşığı:13', 'diger'),
    ('Kuru fasulye (çiğ)', 'çiğ kuru fasulye|çiğ fasulye|pişmemiş kuru fasulye', 'U:Beans, great northern, mature seeds, raw', 'su bardağı', 180, 'yemek kaşığı:14', 'diger'),
    ('Çiğ kinoa', 'kuru kinoa|pişmemiş kinoa', 'U:Quinoa, uncooked', 'su bardağı', 170, 'yemek kaşığı:12', 'diger'),
    ('Çiğ karabuğday', 'kuru karabuğday', 'U:Buckwheat', 'su bardağı', 170, 'yemek kaşığı:12', 'diger'),
    ('Kuru kuskus', 'çiğ kuskus', 'U:Couscous, dry', 'su bardağı', 170, 'yemek kaşığı:12', 'diger'),
    ('Kuru erişte', 'çiğ erişte', 'U:Noodles, egg, dry', 'su bardağı', 70, 'porsiyon:70', 'diger'),
    ('Pirinç unu', '', 'U:Rice flour, white', 'yemek kaşığı', 10, 'su bardağı:150', 'diger'),
    ('Yulaf unu', '', 'U:Oat flour, partially debranned', 'yemek kaşığı', 8, 'su bardağı:100', 'diger'),
    ('Nohut unu', '', 'U:Chickpea flour (besan)', 'yemek kaşığı', 8, 'su bardağı:110', 'diger'),
    ('Badem unu', 'badem tozu|çekilmiş badem', '=600,21,20,52', 'yemek kaşığı', 7, 'su bardağı:100', 'diger'),
    ('Tam buğday unu', 'kepekli un|esmer un', 'U:Wheat flour, whole-grain', 'yemek kaşığı', 9, 'su bardağı:120', 'diger'),
    ('Mısır unu', '', 'U:Corn flour, whole-grain, yellow', 'yemek kaşığı', 9, 'su bardağı:120', 'diger'),
    ('Mısır nişastası', 'nişasta|buğday nişastası|patates nişastası', 'U:Cornstarch', 'yemek kaşığı', 9, 'su bardağı:120', 'diger'),
    ('Galeta unu', 'ekmek kırıntısı|pane harcı', 'U:Bread, crumbs, dry, grated, plain', 'yemek kaşığı', 8, 'su bardağı:110', 'diger'),
    ('Kakao tozu', 'kakao|şekersiz kakao|toz kakao', 'U:Cocoa, dry powder, unsweetened', 'yemek kaşığı', 6, 'tatlı kaşığı:3', 'diger'),
]:
    add(n, a, s, u, g, m, gr)

add('Közlenmiş patates', 'köz patates|közde patates|küllenmiş patates', '=93,2.5,21.2,0.1', 'adet', 170, 'porsiyon:200', 'ana')
add('Kuru muz', 'muz cipsi (kuru)', 'U:Bananas, dehydrated, or banana powder', 'avuç', 30, '', 'kuruyemis')

# Adı bir başka satırda takma ad olarak duran yaygın yemekler
for n, a, s, u, g, m, gr in [
    ('Kıymalı tepsi böreği', 'kıymalı börek|kıymalı kol böreği dilim', '=251,11.1,22.2,13.1', 'dilim', 120, 'porsiyon:150', 'ekmek'),
    ('Kol böreği', 'peynirli kol böreği', '=275,9,27,14.5', 'dilim', 120, 'porsiyon:180,adet:180', 'ekmek'),
    ('Ispanaklı tepsi böreği', 'ıspanaklı börek', '=215,6.5,23,11', 'dilim', 120, 'porsiyon:150', 'ekmek'),
    ('Peynirli tepsi böreği', 'peynirli börek|tepsi böreği|yufka böreği', '=265,10,23,14.8', 'dilim', 120, 'porsiyon:150', 'ekmek'),
    ('Patatesli tepsi böreği', 'patatesli börek', '=215,5,28,9.5', 'dilim', 120, 'porsiyon:150', 'ekmek'),
    ('Sucuklu tost', 'sucuklu kaşarlı tost|sucuk kaşar tost', '=315,14,28,16.5', 'adet', 170, '', 'fastfood'),
    ('Karışık tost', 'karışık tost sucuk kaşar|yengen', '=300,13.5,27,15.3', 'adet', 190, '', 'fastfood'),
    ('Ayvalık tostu', 'ayvalık tost', '=265,11,25,13.5', 'adet', 300, '', 'fastfood'),
    ('Beyaz peynirli tost', 'peynirli tost|beyaz peynir tost', '=265,11,30,11', 'adet', 150, '', 'fastfood'),
    ('Tavuklu salata', 'tavuk salata|tavuk göğüslü salata|haşlanmış tavuklu salata', '=95,10.5,4,4.2', 'porsiyon', 300, 'kase:300', 'salata'),
    ('Tavuklu sezar salata', 'tavuk sezar|sezar salata tavuklu', '=150,10.5,6.5,9', 'porsiyon', 300, '', 'salata'),
    ('İzmir köfte', 'patatesli köfte|salçalı köfte|fırında köfte patates', '=120,6.8,8,6.8', 'porsiyon', 300, 'adet:40', 'ana'),
    ('Fırın makarna', 'fırında makarna|makarna fırın|makarna graten', '=180,7,20,8', 'porsiyon', 250, 'dilim:200', 'ana'),
    ('Spagetti bolonez', 'bolonez soslu makarna|bolonez|spagetti bolognese|kıymalı spagetti', '=145,7,18,5', 'porsiyon', 300, '', 'ana'),
    ('Haşlanmış makarna (sade)', 'haşlanmış makarna|sade makarna|yağsız makarna|makarna haşlama', '=158,5.8,30.9,0.9', 'porsiyon', 200, 'tabak:250,su bardağı:140', 'ana'),
    ('Kuzu şiş', 'kuzu çöp şiş|kuzu şiş kebabı', '=224,20,1,15.5', 'porsiyon', 200, 'şiş:80,adet:80', 'et'),
    ('Kepekli makarna', 'tam buğday makarna|tam buğdaylı makarna|esmer makarna', '=149,6,30,1.7', 'porsiyon', 200, 'tabak:250', 'ana'),
    ('Karalahana', 'kara lahana|karalahana yemeği|kara lahana yemeği', '=60,2.8,6,3', 'porsiyon', 200, '', 'ana'),
    ('Krem peynir', 'philadelphia|cream cheese|sürülebilir peynir', 'U:Cheese, cream', 'yemek kaşığı', 15, 'dilim:30', 'kahvalti'),
    ('Dana eti (pişmiş)', 'dana eti|sığır eti|kırmızı et|et', '=215,28,0,11', 'porsiyon', 150, 'parça:25', 'et'),
    ('Çiğ köfte (sade)', 'çiğ köfte|çiğköfte|çiğ köfte sıkım', '=180,5,30,4.5', 'porsiyon', 150, 'adet:20,sıkım:20', 'fastfood'),
    ('Çiğ köfte dürüm', 'çiğköfte dürüm', '=200,5,33,5', 'adet', 230, '', 'fastfood'),
    ('Tavuk döner dürüm', 'dürüm tavuk döner|tavuk dürüm|tavuklu dürüm', '=215,12.5,22,8.5', 'adet', 280, '', 'fastfood'),
    ('Et döner dürüm', 'dürüm et döner|et dürüm', '=240,12.5,21,11.8', 'adet', 280, '', 'fastfood'),
    ('Izgara tavuk kanat', 'ızgara kanat|kanat ızgara|kanat mangal|tavuk kanadı ızgara|tavuk kanat ızgara', '=260,24,0,18', 'adet', 35, 'porsiyon:200', 'et'),
    ('Izgara tavuk but', 'ızgara but|but ızgara|tavuk but ızgara|tavuk kalça ızgara', '=210,25.5,0,11.5', 'adet', 120, 'porsiyon:200', 'et'),
    ('Izgara tavuk pirzola', 'tavuk pirzola|tavuk pirzola ızgara', '=205,25,1,11', 'adet', 90, 'porsiyon:200', 'et'),
    ('Izgara sucuk', 'sucuk ızgara|mangalda sucuk', '=390,20,3,33', 'porsiyon', 80, 'adet:8,dilim:8', 'et'),
    ('Izgara sebze', 'sebze ızgara|ızgarada sebze', '=65,2,8,3', 'porsiyon', 200, '', 'ana'),
    ('Fırında tavuk patates', 'fırında patatesli tavuk|patatesli tavuk|tavuk patates fırın|fırın tavuk patates', '=140,12,10,5.8', 'porsiyon', 350, '', 'ana'),
    ('Karides güveç', 'güveçte karides|kaşarlı karides güveç', '=115,12.5,4,5.5', 'porsiyon', 200, '', 'et'),
    ('Pirinç pilavlı tavuk', 'tavuk pilav|tavuklu pilav|pilavlı tavuk', '=155,9,19.5,4.5', 'porsiyon', 350, 'tabak:350', 'ana'),
]:
    add(n, a, s, u, g, m, gr)

# Günlük girdi taramasında yanlış yere düşenler
for n, a, s, u, g, m, gr in [
    ('Turp', 'kırmızı turp|beyaz turp|kara turp', 'U:Radishes, raw', 'adet', 20, 'porsiyon:100', 'sebze'),
    ('Kereviz sapı', 'sap kereviz|kereviz sapları|celery', 'U:Celery, raw', 'adet', 40, 'porsiyon:100', 'sebze'),
    ('Haşlanmış patates', 'patates haşlama|haşlama patates|patates', 'U:Potatoes, boiled, cooked without skin, flesh, without salt', 'adet', 150, 'porsiyon:200', 'ana'),
    ('Papaya', 'papaya meyvesi', 'U:Papayas, raw', 'adet', 300, 'porsiyon:150,dilim:80', 'meyve'),
    ('Dana füme', 'füme dana|dana jambon|füme et', '=120,20,1.5,3.8', 'dilim', 10, 'porsiyon:50', 'kahvalti'),
    ('Kreatin', 'creatine|kreatin monohidrat', '=0,0,0,0', 'ölçek', 5, 'çay kaşığı:3', 'diger'),
    ('BCAA', 'amino asit|eaa|glutamin', '=0,0,0,0', 'ölçek', 10, 'bardak:250', 'diger'),
    ('Tavuk but (derisiz, ızgara)', 'derisiz tavuk but|derisiz but|tavuk kalça|tavuk kalça ızgara|derisiz tavuk kalça|kemiksiz but', '=179,24.8,0,8.2', 'adet', 110, 'porsiyon:180', 'et'),
    ('Urfa dürüm', 'urfa kebap dürüm', '=250,11.5,22,12.5', 'adet', 280, '', 'fastfood'),
    ('Kuşbaşılı pide', 'kuşbaşı pide|etli pide', '=245,12.5,29,8.5', 'adet', 300, 'dilim:60,porsiyon:300', 'fastfood'),
    ('Karışık pide', 'karışık pide kıyma kaşar', '=270,12,29,11.5', 'adet', 320, 'dilim:60,porsiyon:320', 'fastfood'),
    ('Kuşbaşılı kaşarlı pide', 'kaşarlı kuşbaşılı pide', '=265,14,27,11', 'adet', 330, 'dilim:65', 'fastfood'),
    ('Karışık kızartma', 'sebze kızartması|patlıcan biber kızartma|yaz kızartması', '=165,2,12,12.3', 'porsiyon', 200, '', 'ana'),
    ('Rafadan yumurta', 'kayısı yumurta|kayısı kıvamında yumurta|az pişmiş yumurta|poşe yumurta', '=143,12.6,0.7,9.5', 'adet', 50, '', 'kahvalti'),
    ('Çırpılmış yumurta', 'scrambled egg|karıştırılmış yumurta|yumurta çırpma', 'U:Egg, whole, cooked, scrambled', 'adet', 60, 'porsiyon:120', 'kahvalti'),
    ('Domates soslu makarna', 'makarna domates soslu|penne arabiata|arabiata|arrabbiata|napoliten makarna|domatesli makarna', '=140,4.6,24,2.8', 'porsiyon', 300, 'tabak:300', 'ana'),
    ('Pilav üstü et döner', 'pilav üstü döner|döner pilav|pilavlı döner', '=205,11,19,9.3', 'porsiyon', 350, 'tabak:350', 'fastfood'),
    ('Kabak mücver', 'kabak mücveri|mücver kabak', '=175,5,11.5,12', 'adet', 45, 'porsiyon:150', 'ana'),
    ('Nohut pilav', 'nohutlu pilav|pilav nohut|nohutlu pirinç pilavı', '=160,5,25,4.3', 'porsiyon', 300, 'tabak:350', 'ana'),
    ('Ton balıklı sandviç', 'ton balığı sandviç|ton ekmek|ton balıklı ekmek', '=225,12.5,24,8.3', 'adet', 220, '', 'fastfood'),
    ('Bezelye (konserve, süzülmüş)', 'konserve bezelye', 'U:Peas, green, canned, drained solids, unprepared', 'porsiyon', 100, 'yemek kaşığı:15', 'sebze'),
    ('Kelle söğüş', 'söğüş kelle|kelle|beyin söğüş', '=215,18,0,16', 'porsiyon', 150, '', 'et'),
    ('Beef stroganof', 'stroganof|bef stroganof|stroganoff', '=165,11,6,11', 'porsiyon', 250, '', 'et'),
    ('Un helvası', 'un helva', '=440,5,55,22.5', 'porsiyon', 100, 'yemek kaşığı:25', 'tatli'),
    ('Yaprak döner', 'yaprak et döner', '=250,20,3,17.5', 'porsiyon', 150, '', 'et'),
    ('Tavuk sosisi', 'tavuk sosis|piliç sosis', '=225,13,3,18', 'adet', 40, '', 'kahvalti'),
    ('Hindi köfte', 'hindi köftesi', '=190,20,5,10', 'adet', 30, 'porsiyon:150', 'et'),
    ('Sade yoğurt (tam yağlı)', 'probiyotik yoğurt|ev yoğurdu|tam yağlı yoğurt|köy yoğurdu', '=66,3.6,4.8,3.6', 'kase', 200, 'yemek kaşığı:30', 'kahvalti'),
]:
    add(n, a, s, u, g, m, gr)

# Daha seyrek yenenler (yöresel, dünya mutfağı, atıştırmalık)
for n, a, s, u, g, m, gr in [
    ('Buğday unu', 'un|beyaz un', '=364,10.3,76.3,1', 'yemek kaşığı', 9, 'su bardağı:120,çay bardağı:60', 'diger'),
    ('Mısır patlağı (pirinç/mısır gevrek kek)', 'mısır patlağı|patlak kek', '=385,8,80,3', 'adet', 6, 'paket:60', 'kahvalti'),
    ('Köy ekmeği', 'trabzon ekmeği|vakfıkebir ekmeği|odun ekmeği|taş fırın ekmeği', '=250,8.5,50,1.3', 'dilim', 50, 'somun:800', 'ekmek'),
    ('Kızarmış ekmek', 'ekmek kızartması|kızarmış ekmek dilimi', '=290,9.5,55,2.5', 'dilim', 25, '', 'ekmek'),
    ('Sarımsaklı ekmek', 'garlic bread', '=350,8.5,42,16.5', 'dilim', 40, '', 'ekmek'),
    ('Bruschetta', 'brusketta|domatesli kızarmış ekmek', '=190,5,24,8', 'adet', 60, '', 'ekmek'),
    ('Bebek bisküvisi', 'cicibebe|bebe bisküvisi', '=430,9,74,11', 'adet', 6, '', 'tatli'),
    ('Devekuşu eti', 'devekuşu|devekuşu biftek', 'U:Ostrich, ground, cooked, pan-broiled', 'porsiyon', 150, '', 'et'),
    ('Dana kıyma (kavrulmuş)', 'dana kıyma|orta yağlı kıyma', '=250,25,0,16.5', 'porsiyon', 100, 'yemek kaşığı:20', 'et'),
    ('Kuzu kıyma', 'kuzu kıyması', 'U:Lamb, ground, cooked, broiled', 'porsiyon', 100, 'yemek kaşığı:20', 'et'),
    ('Osso buco', 'ossobuco|dana incik|incik dana', '=175,21,2.5,8.8', 'porsiyon', 300, '', 'et'),
    ('Ciğer sarma', 'ciğer sarması|kuzu gömleğinde ciğer', '=190,14,10,10.5', 'porsiyon', 200, 'adet:80', 'et'),
    ('Kuzu kelle', 'fırında kelle|kelle fırın|kelle tandır', '=250,20,0,19', 'porsiyon', 200, '', 'et'),
    ('Dana dili', 'dana dil|haşlanmış dil|dil söğüş', '=284,19.3,0,22.3', 'porsiyon', 120, 'dilim:20', 'et'),
    ('Koç yumurtası', 'billur', '=135,20,1,5.5', 'porsiyon', 150, 'adet:75', 'et'),
    ('Mumbar dolması', 'bumbar|bumbar dolması|mumbar dolma', '=230,9,20,12.5', 'porsiyon', 200, '', 'et'),
    ('Tavuk salam', 'piliç salam|tavuk salamı', '=200,13,4,14.7', 'dilim', 10, '', 'kahvalti'),
    ('Balık kroket', 'balık parmak|fish finger|balık burger köftesi', '=240,11.5,21.5,12', 'adet', 28, 'porsiyon:140', 'et'),
    ('Fish and chips', 'balık patates kızartması|fish chips', '=225,9.5,20,12', 'porsiyon', 400, '', 'fastfood'),
    ('Wakame', 'deniz yosunu|yosun salatası|wakame salatası', '=70,1.5,10,2.8', 'porsiyon', 80, '', 'salata'),
    ('Turbot', 'turbot balığı', 'U:Fish, turbot, european, cooked, dry heat', 'porsiyon', 180, '', 'et'),
    ('Karides kokteyl', 'karides kokteyli', '=155,10.5,5,10.3', 'porsiyon', 150, '', 'salata'),
    ('Zeytin ezmesi', 'siyah zeytin ezmesi|yeşil zeytin ezmesi|tapenade', '=230,1.5,6,22.5', 'tatlı kaşığı', 10, 'yemek kaşığı:20', 'kahvalti'),
    ('Paçanga böreği', 'paçanga', '=310,13,22,19', 'adet', 60, '', 'ekmek'),
    ('Avcı böreği', 'kıymalı avcı böreği', '=290,10,23,17.5', 'adet', 100, '', 'ekmek'),
    ('Laz böreği', 'laz böreği tatlısı', '=265,4.5,34,12.5', 'dilim', 130, '', 'tatli'),
    ('Nokul', 'haşhaşlı nokul|cevizli nokul', '=375,8.5,46,17.5', 'adet', 90, '', 'ekmek'),
    ('Ağzı açık', 'ağzıaçık|ağzı yumuk', '=270,10.5,28,12.5', 'adet', 90, '', 'ekmek'),
    ('Maklube', 'maqluba|tavuklu maklube|etli maklube', '=165,7.5,19,6.5', 'porsiyon', 350, 'tabak:350', 'ana'),
    ('Perde pilavı', 'siirt perde pilavı', '=215,8.5,24,9.5', 'porsiyon', 250, 'dilim:250', 'ana'),
    ('Quark', 'quark peyniri|kuark', '=67,12,4,0.3', 'porsiyon', 150, 'yemek kaşığı:30', 'kahvalti'),
    ('Krem brule', 'creme brulee|crème brûlée', '=290,4,22,21', 'porsiyon', 120, 'kase:120', 'tatli'),
    ('San sebastian cheesecake', 'san sebastian', '=345,6.5,22,25.5', 'dilim', 130, '', 'tatli'),
    ('Kıbrıs tatlısı', 'şam tatlısı', '=330,5,46,14', 'dilim', 100, 'porsiyon:120', 'tatli'),
    ('Elma tatlısı', 'şerbetli elma', '=125,0.6,28,1.8', 'porsiyon', 150, 'adet:150', 'tatli'),
    ('Fırın sütlaç', 'fırında sütlaç|hamsiköy sütlacı', '=135,3.8,22,3.6', 'kase', 200, 'porsiyon:200', 'tatli'),
    ('Mesir macunu', 'macun|osmanlı macunu', '=360,0.3,89,0.2', 'adet', 15, '', 'tatli'),
    ('Kakule', 'kakule tozu', 'U:Spices, cardamom', 'çay kaşığı', 2, '', 'diger'),
    ('Protein pankek', 'proteinli pankek|fit pankek|yulaflı pankek', '=190,15,20,5', 'adet', 60, '', 'kahvalti'),
    ('Fit brownie', 'şekersiz brownie|proteinli brownie', '=270,9,30,13', 'dilim', 50, 'adet:50', 'tatli'),
    ('Falafel dürüm', 'falafel wrap', '=225,7,29,9', 'adet', 260, '', 'fastfood'),
    ('Burrito bowl', 'burrito kase', '=145,9,16,5', 'kase', 450, '', 'ana'),
    ('Spring roll / çin böreği', 'spring roll|çin böreği|sebzeli çin böreği|egg roll', '=230,5,26,11.8', 'adet', 60, '', 'ana'),
    ('Bibimbap', 'kore pilavı', '=130,6.5,18,3.6', 'kase', 500, '', 'ana'),
    ('Kimbap', 'gimbap', '=165,5.5,26,4.3', 'adet', 28, 'porsiyon:280', 'ana'),
    ('Onigiri', 'pirinç topu', '=170,4.5,34,1.8', 'adet', 110, '', 'ana'),
    ('Temaki', 'el rulosu suşi', '=160,7.5,23,4.2', 'adet', 100, '', 'ana'),
    ('Sashimi', 'somon sashimi|ton sashimi|saşimi', '=180,20.5,0,10.5', 'adet', 20, 'porsiyon:120,dilim:20', 'et'),
    ('Tempura', 'karides tempura|sebze tempura', '=225,9,20,12', 'adet', 25, 'porsiyon:150', 'ana'),
    ('Tavuk katsu', 'katsu|katsu tavuk|chicken katsu', '=240,18,14,12.5', 'porsiyon', 200, '', 'ana'),
    ('Katsu köri', 'köri katsu|katsu curry', '=170,9,19,6.5', 'porsiyon', 450, '', 'ana'),
    ('Teriyaki somon', 'somon teriyaki|teriyaki soslu somon', '=210,19.5,7,11.5', 'porsiyon', 180, '', 'et'),
    ('Samosa', 'sebzeli samosa', '=265,5,30,14', 'adet', 60, '', 'ekmek'),
    ('Butter chicken', 'tereyağlı hint tavuğu|murgh makhani', '=160,12,5.5,10', 'porsiyon', 300, '', 'ana'),
    ('Tikka masala', 'tavuk tikka masala|chicken tikka masala', '=145,12.5,5.5,8', 'porsiyon', 300, '', 'ana'),
    ('Soya fıstığı', 'kavrulmuş soya|soya fasulyesi kavrulmuş', 'U:Soybeans, mature seeds, roasted, salted', 'avuç', 30, '', 'kuruyemis'),
    ('Ferrero Rocher', 'ferrero|rocher', '=600,8,44.5,42.7', 'adet', 12, '', 'tatli'),
    ('Kinder Bueno', 'bueno', '=572,8.6,49.5,37.3', 'adet', 22, 'paket:43', 'tatli'),
    ('Snickers', 'snickers bar', '=481,8.6,54.5,24', 'adet', 50, '', 'tatli'),
    ('Twix', 'twix bar', '=495,4.6,64.6,24', 'adet', 50, '', 'tatli'),
    ('Bounty', 'bounty bar', '=487,3.7,58.9,25.7', 'adet', 57, '', 'tatli'),
    ('Kızılcık şerbeti', 'kızılcık suyu', '=48,0.1,11.8,0', 'bardak', 200, '', 'icecek'),
    ('Detoks suyu', 'detox suyu|salatalıklı limonlu su|sebze detoksu', '=12,0.2,2.6,0', 'bardak', 250, '', 'icecek'),
    ('Kahvaltı tabağı', 'açık büfe kahvaltı', '=210,9,16,12.3', 'porsiyon', 350, 'tabak:350', 'kahvalti'),
    ('Şekerli Türk kahvesi', 'türk kahvesi şekerli|orta türk kahvesi|orta şekerli türk kahvesi|orta kahve', '=30,0.2,7,0.1', 'fincan', 70, '', 'icecek'),
    ('Buzlu latte', 'iced latte|soğuk latte', '=45,2.4,3.8,2.2', 'bardak', 350, '', 'icecek'),
]:
    add(n, a, s, u, g, m, gr)

ids = [r.split("'")[1] for r in ROWS]
for d in sorted({x for x in ids if ids.count(x) > 1}):
    print('YİNELENEN', d, file=sys.stderr)
if missing:
    print('BULUNAMADI', *missing, sep='\n  ', file=sys.stderr)

# Birleştirilen satırların eski adlarından, başka bir yeni satıra geçmemiş olanları da taşı
for i, old in OLD:
    keep = [a for a in old if fold(a) not in SEEN]
    ROWS[i] = re.sub('@(.*?)@', lambda m: '@' + '|'.join([m.group(1), *[a.replace("'", "\\'") for a in keep]]) + '@', ROWS[i])
ROWS = [r.replace('@', "'") for r in ROWS]

q = lambda s: "'" + s.replace("'", "\\'") + "'"
out = ["// OTOMATİK ÜRETİLDİ: tools/gen_basics.py. Elle düzenlemeyin; oluşturucuyu değiştirip yeniden çalıştırın.",
       "// Temel besinlerin çiğ, haşlanmış, fırın ve ızgara hâlleri. Kaynak: Bundeslebensmittelschlüssel (BLS) 4.0,",
       "// Max Rubner-Institut, CC BY 4.0 (seçildi, Türkçe adlandırıldı, yuvarlandı) ve USDA FoodData Central SR Legacy (CC0).",
       "import type { ExtRow } from './foods_ext';", '',
       'export const BASIC_ROWS: ExtRow[] = [', *ROWS, '];', '',
       '/** Şablondan hesaplanmış satırların tablodaki ölçülmüş değerleri: [kcal, p, k, y] */',
       'export const BASIC_VALUES: Record<string, [number, number, number, number]> = {',
       *[f"  {q(i)}: [{round(k)}, {num(p)}, {num(c)}, {num(f)}]," for i, (k, p, c, f) in VALUES.items()], '};', '',
       '/** Var olan yemeklere geçen adlar */',
       'export const BASIC_ALIASES: Record<string, string> = {',
       *[f"  {q(i)}: {q('|'.join(a))}," for i, a in MORE.items()], '};', '']
print('\n'.join(out))
print(len(ROWS), 'yeni satır,', len(VALUES), 'değer,', len(MORE), 'ad ekleme', file=sys.stderr)
