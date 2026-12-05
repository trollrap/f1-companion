// Destructors Championship (crash costs) and Fastest pit stops from formula1dashboard.com. Personal use, a few reads a day.
// node scripts/scrape-dash.js destructors|pitstops [--browser]   ->   remote-data/destructors.json | remote-data/pitstops.json
// Fails loudly (and leaves the old file) when the page does not look like expected.
const fs = require('fs');
const PAGES = { destructors: 'https://app.formula1dashboard.com/destructors-championship/', pitstops: 'https://app.formula1dashboard.com/pit-stops/' };
const TEAMS = /^(mercedes|ferrari|mclaren|red bull( racing)?|rb|racing bulls|alpine|haas( f1 team)?|audi|williams|aston martin|cadillac|sauber|kick sauber|alphatauri|toro rosso)$/i;
const entity = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;|&#x27;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n)));
const htmlToText = (h) => entity(h.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<img[^>]*?alt="([^"]+)"[^>]*>/gi, '\n$1\n').replace(/<\/(td|th|tr|div|p|li|h[1-6]|section|table|br|span|a|b|strong|small|button|label)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '));
const tokens = (t) => t.split(/[\n\t\r]+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
const money = (x) => /^\$\s?[\d,]+$/.test(x); const num$ = (x) => Number(x.replace(/[^\d]/g, ''));
const words = (x) => /[A-Za-z]/.test(x) && !money(x);
async function getText(url, browser) {
  if (browser) { const { chromium } = require('playwright'); const b = await chromium.launch(); const p = await b.newPage(); await p.goto(url, { waitUntil: 'networkidle', timeout: 60000 }); await p.waitForTimeout(2500);
    // alt texts of images (flags, team logos) are part of the picture of a row, so add them to the text
    await p.evaluate(() => document.querySelectorAll('img[alt]').forEach((i) => { if (i.alt) { const s = document.createElement('span'); s.textContent = ' ' + i.alt + ' '; i.replaceWith(s); } }));
    const t = await p.evaluate(() => document.body.innerText); await b.close(); return t; }
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (personal F1 app; fetches this page a few times a day)', Accept: 'text/html' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`); return htmlToText(await r.text());
}
const find = (tk, re, from = 0) => { for (let i = from; i < tk.length; i++) if (re.test(tk[i])) return i; return -1; };

function destructors(text) {
  const tk = tokens(text);
  const a = find(tk, /driver crash standings/i), c = find(tk, /crash costs by component/i), d = find(tk, /most expensive crashes/i), k = find(tk, /constructor crash costs/i);
  if (a < 0 || d < 0) throw new Error('headings not found');
  const section = (from, ...stops) => { const ends = stops.filter((x) => x > from).sort((x, y) => x - y); return tk.slice(from + 1, ends.length ? ends[0] : from + 400); };
  const drivers = []; { const s = section(a, c, d, k); for (let i = 0; i < s.length; i++) { if (/^\d{1,2}$/.test(s[i])) { const nm = []; let j = i + 1; while (j < s.length && !money(s[j]) && nm.length < 3) { if (words(s[j]) && !TEAMS.test(s[j])) nm.push(s[j]); j++; } if (nm.length && j < s.length && money(s[j])) { drivers.push({ pos: Number(s[i]), name: nm[0], cost: num$(s[j]) }); i = j; } } } }
  const parts = []; if (c >= 0) { const s = section(c, a, d, k); for (let i = 0; i + 3 < s.length; i++) if (words(s[i]) && money(s[i + 1]) && /^\d+$/.test(s[i + 2]) && money(s[i + 3])) { parts.push({ name: s[i], price: num$(s[i + 1]), qty: Number(s[i + 2]), total: num$(s[i + 3]) }); i += 3; } }
  const crashes = []; { const s = section(d, a, c, k); for (let i = 0; i < s.length; i++) { if (/^\d{1,2}$/.test(s[i])) { const w = []; let j = i + 1; while (j < s.length && !money(s[j]) && w.length < 4) { if (words(s[j]) && !TEAMS.test(s[j])) w.push(s[j]); j++; } if (w.length && j < s.length && money(s[j])) { crashes.push({ rank: Number(s[i]), driver: w[0], gp: w[1] || '', cost: num$(s[j]) }); i = j; } } } }
  if (drivers.length < 15) throw new Error(`only ${drivers.length} drivers found`);
  return { drivers, parts, crashes, total: parts.reduce((n, p) => n + p.total, 0) };
}
const LABELS = [['Fastest pit stop', /fastest pit stop$/i], ['Fastest team on average', /^fastest team on average/i], ['Most consistent team', /^most consistent team/i], ['Average pit stop time', /^average pit stop time$/i], ['Cumulative pit stop time', /^cumulative pit stop time/i]];
function pitstops(text) {
  const tk = tokens(text); const cards = [];
  const isLabel = (x) => LABELS.some(([, re]) => re.test(x)) || /^top 20|consistency|^average pit stop time (by|per)|standings|leaders/i.test(x);
  for (const [name, re] of LABELS) { const i = find(tk, re); if (i < 0) continue; const v = []; for (let j = i + 1; j < tk.length && v.length < 3 && !isLabel(tk[j]); j++) v.push(tk[j]); if (v.length) cards.push({ label: name, value: v.join(' · ') }); }
  const h = find(tk, /^top 20 fastest pit stops/i); if (h < 0) throw new Error('Top 20 heading not found');
  const top20 = []; for (let i = h + 1; i < tk.length && top20.length < 20; i++) { if (/^(pit stop consistency|average pit stop|dhl)/i.test(tk[i])) break; if (/^\d{1,2}$/.test(tk[i]) && Number(tk[i]) === top20.length + 1) { const w = []; let j = i + 1; while (j < tk.length && !/^\d\.\d{1,2}$/.test(tk[j]) && w.length < 4) { if (words(tk[j]) && !TEAMS.test(tk[j]) && !/^video$/i.test(tk[j])) w.push(tk[j]); j++; } if (w.length && /^\d\.\d{1,2}$/.test(tk[j] || '')) { top20.push({ pos: Number(tk[i]), driver: w[0], gp: w[1] || '', time: Number(tk[j]) }); i = j; } } }
  if (top20.length < 10) throw new Error(`only ${top20.length} stops found`);
  return { cards, top20 };
}
module.exports = { destructors, pitstops, htmlToText, tokens };
if (require.main === module) (async () => {
  const which = process.argv[2]; if (!PAGES[which]) { console.error('usage: scrape-dash.js destructors|pitstops [--browser]'); process.exit(1); }
  const browser = process.argv.includes('--browser'); const text = await getText(PAGES[which], browser);
  let data; try { data = which === 'destructors' ? destructors(text) : pitstops(text); } catch (e) { console.log('first lines of the page:', tokens(text).slice(0, 50).join(' | ')); throw e; }
  const out = `remote-data/${which}.json`; let old = null; try { old = JSON.parse(fs.readFileSync(out, 'utf8')); } catch {}
  const body = { source: 'formula1dashboard.com', url: PAGES[which], ...data };
  if (old && JSON.stringify({ ...old, updated: 0 }) === JSON.stringify({ ...body, updated: 0 })) { console.log(`${which}: no change`); return; }
  fs.mkdirSync('remote-data', { recursive: true }); fs.writeFileSync(out, JSON.stringify({ updated: new Date().toISOString(), ...body }, null, 1) + '\n');
  console.log(`${which}: saved`, which === 'destructors' ? `${data.drivers.length} drivers, ${data.parts.length} parts, ${data.crashes.length} crashes` : `${data.top20.length} stops, ${data.cards.length} cards`);
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
