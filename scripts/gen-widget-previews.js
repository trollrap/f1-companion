// Draws the little preview pictures Android shows in the widget picker. Run once: node scripts/gen-widget-previews.js
const sharp = require('sharp'); const path = require('path');
const BG = '#14171D', LINE = '#262B35', FG = '#F4F6F8', MUTED = '#8E96A4', ACC = '#F43F4B';
const frame = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="34" fill="${BG}" stroke="${LINE}" stroke-width="3"/>${body}</svg>`;
const t = (x, y, s, size, fill, w = 700, anchor = 'start') => `<text x="${x}" y="${y}" font-family="Roboto, Arial, sans-serif" font-size="${size}" font-weight="${w}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${size < 20 ? 2 : 0}">${s}</text>`;
const row = (y, n, name, pts, col) => `${t(36, y, n, 28, n === '1' ? '#F5C400' : MUTED, 900)}<rect x="68" y="${y - 24}" width="7" height="30" rx="3" fill="${col}"/>${t(92, y, name, 28, FG, 700)}${t(584, y, pts, 28, FG, 800, 'end')}`;
const W = 620;
const out = {
  next: frame(W, 280, t(36, 52, 'NEXT RACE · ROUND 24', 20, MUTED) + t(584, 52, '4d 7h', 26, ACC, 800, 'end') + t(36, 128, 'Grand Prix', 44, FG, 800) + t(36, 164, 'City, Country', 24, MUTED, 500) + `<rect x="28" y="192" width="564" height="62" rx="22" fill="#1B1F27"/>` + t(52, 232, 'Qualifying', 26, FG, 700) + t(568, 232, 'Sat 14:00', 24, MUTED, 500, 'end')),
  last: frame(W, 280, t(36, 52, 'LAST RACE', 20, MUTED) + t(36, 92, 'Grand Prix', 34, FG, 800) + row(150, '1', 'Winner', '', '#3B82F6') + row(192, '2', 'Second', '', '#F43F4B') + row(234, '3', 'Third', '', '#22C55E')),
  standings: frame(W, 340, t(36, 52, 'DRIVER STANDINGS', 20, MUTED) + [['1', 'Leader', '412', '#3B82F6'], ['2', 'Second', '398', '#F43F4B'], ['3', 'Third', '301', '#22C55E'], ['4', 'Fourth', '255', '#F59E0B'], ['5', 'Fifth', '210', '#A855F7']].map((r, i) => row(100 + i * 46, r[0], r[1], r[2], r[3])).join('')),
  moto: frame(W, 280, t(36, 52, 'NEXT MOTOGP', 20, MUTED) + t(584, 52, '6d 2h', 26, ACC, 800, 'end') + t(36, 138, 'Grand Prix', 44, FG, 800) + t(36, 180, '12 Mar to 14 Mar', 24, MUTED, 500)),
};
(async () => { for (const [k, svg] of Object.entries(out)) await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path.join(__dirname, '..', 'assets', 'widgets', `${k}.png`)); console.log('done'); })();
