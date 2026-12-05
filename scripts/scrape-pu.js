// Power unit usage from formula1dashboard.com (personal use, one request every few hours, robots.txt allows it).
// Run by .github/workflows/pu.yml; writes remote-data/pu.json, which the app reads from GitHub. If anything looks wrong it FAILS and leaves the old file alone.
// Usage: node scripts/scrape-pu.js            (plain download of the page)
//        node scripts/scrape-pu.js --browser  (renders the page in Chromium first, for the case the table is built by JavaScript)
const fs = require('fs');
const URL_ = 'https://app.formula1dashboard.com/used-elements/';
const OUT = 'remote-data/pu.json';
const ORDER = ['ICE', 'TC', 'MGUK', 'ES', 'CE', 'EXH', 'ANC']; // column order of the page: ice, tc, mgu-k, es, ce, ex, anc
const HEAD = { ice: 'ICE', tc: 'TC', 'mgu-k': 'MGUK', mguk: 'MGUK', es: 'ES', ce: 'CE', ex: 'EXH', exh: 'EXH', anc: 'ANC' };
const entity = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#x27;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n)));
const htmlToText = (h) => entity(h.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<\/(td|th|tr|div|p|li|h[1-6]|section|table|br|span|a|b|strong|small|button|label)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '));
const tokens = (t) => t.split(/[\n\t\r]+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);

async function getText(browser) {
  if (browser) {
    const { chromium } = require('playwright');
    const b = await chromium.launch(); const p = await b.newPage();
    await p.goto(URL_, { waitUntil: 'networkidle', timeout: 60000 }); await p.waitForTimeout(2500);
    const t = await p.evaluate(() => document.body.innerText); await b.close(); return t;
  }
  const r = await fetch(URL_, { headers: { 'User-Agent': 'Mozilla/5.0 (personal F1 app; fetches this page a few times a day)', Accept: 'text/html' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return htmlToText(await r.text());
}

// A row is: driver, power unit maker, then a run of "used/allowed" cells.
function parse(text) {
  const tk = tokens(text); const isPair = (x) => /^\d{1,2}\s*\/\s*\d{1,2}$/.test(x);
  const heads = []; for (let i = 0; i < tk.length - 5; i++) { if (HEAD[tk[i].toLowerCase()] && HEAD[tk[i + 1].toLowerCase()] && HEAD[tk[i + 2].toLowerCase()]) { let j = i; const h = []; while (j < tk.length && HEAD[tk[j].toLowerCase()]) h.push(HEAD[tk[j++].toLowerCase()]); if (h.length >= 6) { heads.push(h); break; } } }
  const cols = heads[0] && heads[0].length >= 6 ? heads[0] : ORDER;
  const rows = [];
  for (let i = 0; i < tk.length; ) {
    if (!isPair(tk[i])) { i++; continue; }
    let j = i; while (j < tk.length && isPair(tk[j])) j++;
    const run = tk.slice(i, j);
    if (run.length >= 6 && i >= 2) {
      const name = tk[i - 2], maker = tk[i - 1];
      if (/[A-Za-z]/.test(name) && /[A-Za-z]/.test(maker) && !isPair(name)) {
        const row = { name, maker }; cols.forEach((c, k) => { if (run[k]) { const [u, a] = run[k].split('/').map((x) => Number(x.trim())); row[c] = u; row[`${c}_cap`] = a; } }); rows.push(row);
      }
    }
    i = j;
  }
  return { rows, cols };
}

(async () => {
  const browser = process.argv.includes('--browser');
  const text = await getText(browser); const { rows, cols } = parse(text);
  console.log(`columns: ${cols.join(', ')} | rows found: ${rows.length}${browser ? ' (browser)' : ''}`);
  if (rows.length < 16) { console.log('first lines of the page:', tokens(text).slice(0, 40).join(' | ')); throw new Error(`only ${rows.length} driver rows found (need at least 16): the page layout may have changed`); }
  // allowed numbers per element: the value most rows report
  const allowed = {}; cols.forEach((c) => { const n = {}; rows.forEach((r) => { if (r[`${c}_cap`] != null) n[r[`${c}_cap`]] = (n[r[`${c}_cap`]] || 0) + 1; }); const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; if (best) allowed[c] = Number(best[0]); });
  const clean = rows.map((r) => { const o = { name: r.name, maker: r.maker }; cols.forEach((c) => { o[c] = r[c]; if (r[`${c}_cap`] !== allowed[c]) o[`${c}_cap`] = r[`${c}_cap`]; }); return o; });
  for (const r of clean) for (const c of cols) if (!(r[c] >= 0 && r[c] <= 30)) throw new Error(`odd value for ${r.name} ${c}: ${r[c]}`);
  let old = null; try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch {}
  const same = old && JSON.stringify(old.rows) === JSON.stringify(clean) && JSON.stringify(old.allowed) === JSON.stringify(allowed);
  if (same) { console.log('no change since the last check'); return; }
  fs.mkdirSync('remote-data', { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), source: 'formula1dashboard.com', url: URL_, allowed, rows: clean }, null, 1) + '\n');
  console.log(`saved ${clean.length} drivers`);
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
