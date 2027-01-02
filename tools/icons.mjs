// Uygulama simgesini çizer: pazısı yaprak olan bir kol ("pazı" hem kol kası hem yeşil yapraklı sebze).
// Kullanım: node tools/icons.mjs   → app/icon.svg, app/*.png ve mobile/assets/*.png
// iPhone eklenmiş simgeyi değiştirmez ve dosyayı adresine göre saklar: çizim değişirse dosya adları ve app/move.js içindeki ICON_GEN de değişir.
import fs from 'node:fs';
import { chromium, root } from './checks/lib.mjs';

const COLORS = { top: '#1E8A54', bottom: '#0A4A2D', arm: '#FFF5E1', light: '#C2F574', dark: '#8BDD4E' };
// Kol sağ kenardan girer; küçültülmüş sürümlerde de kenara ulaşsın diye tuvalin dışına taşar
const ARM = 'M1700 560 L1090 598 C900 588 700 626 466 672 C490 592 496 500 486 392 L332 384 C298 478 212 580 186 706 C166 808 214 884 318 894 C540 914 860 912 1090 874 L1700 800 Z';
const LEAF = 'M474 678 C486 470 664 318 946 282 C976 560 776 780 474 678Z';
const HALF = 'M474 678 C654 602 808 470 946 282 C976 560 776 780 474 678Z';
const RIB = 'M512 658 C650 592 770 494 860 380';
const HAND = 'rotate(5 412 270)';
const fingers = [[272, 160], [344, 144], [416, 144], [488, 160]].map(([x, y]) => `<rect x="${x}" y="${y}" width="66" height="170" rx="31"/>`).join('');
const PALM = 'M272 236 H554 V318 C554 372 512 412 460 412 H372 C316 412 272 372 272 318 Z';
const all = 'maskUnits="userSpaceOnUse" x="-700" y="-700" width="2400" height="2400"';
const white = '<rect x="-700" y="-700" width="2400" height="2400" fill="#fff"/>';

const defs = `<linearGradient id="zemin" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${COLORS.top}"/><stop offset="1" stop-color="${COLORS.bottom}"/></linearGradient>
<mask id="kol" ${all}>${white}<path d="${LEAF}" stroke="#000" stroke-width="46" stroke-linejoin="round"/><g transform="${HAND}" fill="none" stroke="#000" stroke-width="16" stroke-linecap="round"><path d="M341 150V238M413 140V238M485 150V238M580 282H456C424 282 404 300 394 324"/></g></mask>
<mask id="damar" ${all}>${white}<path d="${RIB}" fill="none" stroke="#000" stroke-width="24" stroke-linecap="round"/></mask>`;
const art = (c) => `<g mask="url(#kol)" fill="${c.arm}"><path d="${ARM}"/><g transform="${HAND}">${fingers}<path d="${PALM}"/></g></g>
<g mask="url(#damar)"><path d="${LEAF}" fill="${c.light}"/><path d="${HALF}" fill="${c.dark}"/></g>`;
/** scale: çizimin tuvale oranı, ground: zemin olsun mu, round: köşe yuvarlaklığı */
function svg({ scale = 1, ground = true, round = 0, colors = COLORS } = {}) {
  const t = scale === 1 ? '' : ` transform="translate(512 512) scale(${scale}) translate(-512 -512)"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">\n<defs>${defs}</defs>\n${ground ? `<rect width="1024" height="1024" rx="${round}" fill="url(#zemin)"/>\n` : ''}${t ? `<g${t}>${art(colors)}</g>` : art(colors)}\n</svg>\n`;
}
const mono = { arm: '#fff', light: '#fff', dark: '#fff' };

fs.writeFileSync(`${root}/app/icon.svg`, svg());
const files = [
  ['app/icon-180.png', 180, {}],
  ['app/icon-192.png', 192, {}],
  ['app/icon-512.png', 512, {}],
  ['app/icon-maskable-512.png', 512, { scale: 0.8 }],
  ['app/badge-96.png', 96, { ground: false, colors: mono }],
  ['mobile/assets/icon.png', 1024, {}],
  ['mobile/assets/favicon.png', 64, { round: 230 }],
  ['mobile/assets/splash-icon.png', 1024, { round: 230 }],
  ['mobile/assets/android-icon-foreground.png', 1024, { scale: 0.62, ground: false }],
  ['mobile/assets/android-icon-monochrome.png', 1024, { scale: 0.62, ground: false, colors: mono }],
  ['mobile/assets/notification-icon.png', 96, { ground: false, colors: mono }],
];
const b = await chromium();
for (const [file, size, o] of files) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(o)}`);
  await p.screenshot({ path: `${root}/${file}`, omitBackground: o.ground === false || !!o.round });
  await p.close();
}
await b.close();
console.log(files.map(([f, s]) => `${f} (${s}, ${Math.round(fs.statSync(`${root}/${f}`).size / 1024)} KB)`).join('\n'));
