#!/usr/bin/env python3
"""iPhone widget'ını haftanın farklı günlerinde ve saatlerinde denetler (iphone-widget-builder'ın kendi denetleyicisiyle).

Kullanım: python3 tools/checks/widget.py [widget klasörü] [durum …]
  widget klasörü  varsayılan: widget/ (herkese açık kopya). Canlı widget'ı denetlemek için sayfasından indirdiğin klasörü ver.
  durum           varsayılan: hepsi (aşağıdaki DURUMLAR)
Hepsi yaklaşık 2 dakika sürer: arka planda çalıştır ya da birkaç durum adı ver.
Denetleyici iphone-widget-builder skill'inin klasöründedir; kendiliğinden bulunur, bulunamazsa WIDGET_SKILL=<klasör>.
"""
import datetime as D
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GYM, FOOD = {'v': 'gym', 'm': 3}, {'v': 'food', 'm': 1}


def meal(i, k):
    return {'p': f'm{i}', 'k': k, 'c': f'~plan-{i}~{k}'}


def water(ml):
    return {'ml': ml, 'c': f'-{ml}'}


def place(v, day):  # 1 ofis, 2 ofis ama öğle dışarıda
    return {'p': 'y', 'v': v, 'day': day, 'c': f'~yer-{day[-1]}~{v}'}


# ad: (an, o ana kadarki kayıtlar, açık sayfa)
DURUMLAR = {
    'pazartesi': ('2027-01-11T12:30', [meal(0, 480), {'p': 's1', 'c': '~takviye~1'}, water(600)], None),
    'ofis-sabah': ('2027-01-11T09:10', [place(1, '2027-01-11'), meal(0, 480)], None),
    'salon': ('2027-01-11T18:30', [meal(0, 480), meal(1, 540)], GYM),
    'yemekler': ('2027-01-11T12:30', [meal(0, 480)], FOOD),
    'basketbol': ('2027-01-12T19:10', [place(1, '2027-01-12'), meal(0, 480), meal(1, 560), {'k': 330, 'c': '~simit~100~3'},
                                        {'p': 'g', 'c': '~salon~1'}, water(1400)], None),
    'ofis-disari': ('2027-01-13T20:45', [place(2, '2027-01-13'), meal(0, 480), meal(1, 560)], None),
    'yuruyus': ('2027-01-20T17:20', [meal(0, 480), meal(1, 560), water(1200)], None),
    'tendon': ('2027-01-21T18:10', [meal(0, 480), meal(1, 560), meal(2, 540), water(1500)], GYM),
    'cumartesi-kisa': ('2027-01-23T11:10', [place(1, '2027-01-23'), meal(0, 480)], GYM),
}


def skill_dir():
    if os.environ.get('WIDGET_SKILL'):
        return os.environ['WIDGET_SKILL']
    for pat in ('~/.claude/skills/**/iphone-widget-builder/check.mjs', '/mnt/skills/**/iphone-widget-builder/check.mjs'):
        hit = glob.glob(os.path.expanduser(pat), recursive=True)
        if hit:
            return os.path.dirname(hit[0])
    sys.exit('iphone-widget-builder skill klasörü bulunamadı: WIDGET_SKILL=<klasör> ile ver.')


def prepare(tmp):
    """Denetleyicinin kopyası: yalnız ilk görüntü için olan "motif" kuralı, açık alt sayfalarda aranmaz."""
    dst = os.path.join(tmp, 'skill')
    shutil.copytree(skill_dir(), dst)
    f = os.path.join(dst, 'checker', 'system.mjs')
    s = open(f, encoding='utf-8').read()
    open(f, 'w', encoding='utf-8').write(s.replace('ground && family === "medium" && !hasType(tree, "List")',
                                                    'ground && family === "none" && !hasType(tree, "List")'))
    return os.path.join(dst, 'check.mjs')


def run(name, src, check, tmp):
    when, entries, tab = DURUMLAR[name]
    t = D.datetime.fromisoformat(when).replace(tzinfo=D.timezone(D.timedelta(hours=-8)))  # denetleyicinin saat dilimi
    ms = int(t.timestamp() * 1000)
    log = []
    for i, e in enumerate(entries):
        e = dict(e)
        if 'day' in e:
            e['d'] = (D.date.fromisoformat(e.pop('day')) - D.date(1970, 1, 1)).days
        log.append({**e, 't': ms - 3600000 + i * 1000, 'k': e.get('k', 0), 'ml': e.get('ml', 0)})
    state = {'log': log, 'since': log[0]['t'] if log else 0, 'tab': {**tab, 'until': ms + 7200000} if tab else None}
    code = open(os.path.join(src, 'widget.js'), encoding='utf-8').read()
    empty = 'initialState: { log: [], since: 0, tab: null }'
    if empty not in code:
        return name, 'widget.js içinde beklenen initialState yok; durum biçimi değiştiyse bu dosyayı da güncelle.'
    code = code.replace(empty, 'initialState: ' + json.dumps(state))
    # widget içindeki saat, denetlenen ana kaydırılır
    code += '''
const MV = %d, wrap = c => new Proxy(c, { get: (o, k) => k === 'now' ? o.now + MV : o[k], set: (o, k, v) => { o[k] = v; return true; } });
const R0 = widget.render; widget.render = c => R0(wrap(c)); delete widget.extraWide; widget.extraWide = c => R0(wrap(c));
for (const k in widget.actions) { const f = widget.actions[k]; widget.actions[k] = (c, a) => f(wrap(c), a); }
widget.refreshMinutes = 180; delete widget.lockScreen;
widget.timeline = c => Array.from({ length: 14 }, (_, i) => ({ at: c.now + (i + 1) * 1800000, state: {} }));
''' % (ms - int(time.time() * 1000))
    w = os.path.join(tmp, name)
    os.makedirs(w)
    open(os.path.join(w, 'widget.js'), 'w', encoding='utf-8').write(code)
    conf = json.load(open(os.path.join(src, 'widget.json'), encoding='utf-8'))
    conf['updates'] = [{'kind': 'clock', 'origin': 'inferred', 'every': 30}]
    json.dump(conf, open(os.path.join(w, 'widget.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    if os.path.exists(os.path.join(src, 'look.json')):
        shutil.copy(os.path.join(src, 'look.json'), w)
    r = subprocess.run(['node', check, w], capture_output=True, text=True)
    out = (r.stdout + r.stderr).strip()
    return name, '' if 'Passed' in out[:200] else out[:1800] or f'çıktı yok (kod {r.returncode})'


args = sys.argv[1:]
src = os.path.abspath(args.pop(0)) if args and os.path.isdir(args[0]) else os.path.join(ROOT, 'widget')
names = args or list(DURUMLAR)
if set(names) - set(DURUMLAR):
    sys.exit(f'Bilinmeyen durum. Seçenekler: {", ".join(DURUMLAR)}')
with tempfile.TemporaryDirectory(prefix='kal-widget-') as tmp:
    check = prepare(tmp)
    with ThreadPoolExecutor(3) as ex:
        bad = 0
        for name, msg in ex.map(lambda n: run(n, src, check, tmp), names):
            print(('✗ ' if msg else '✓ ') + name + (':\n' + msg if msg else ''), flush=True)
            bad += bool(msg)
print('\nHepsi tamam' if not bad else f'\n{bad} durum geçmedi')
sys.exit(bool(bad))
