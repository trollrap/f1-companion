// Runs on GitHub Actions on a schedule (see .github/workflows/push.yml). Looks for new F1 / MotoGP stories and finished sessions and sends them to your
// phone through Expo's free push service, so alerts arrive even when the app is closed and Android has stopped its background work.
// Needs the repository secret EXPO_PUSH_TOKENS (your phone's push token(s) from Settings > Push alerts, separated by commas or spaces).
// It only uses Node 20's built in fetch, so nothing has to be installed.
const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..'); const STATE_DIR = path.join(ROOT, '.push-state'); const STATE_FILE = path.join(STATE_DIR, 'state.json');
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; F1CompanionPush/1.0)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, application/json, */*' };
const NEWS = {
  bbc: 'https://feeds.bbci.co.uk/sport/formula1/rss.xml', f1: 'https://www.formula1.com/content/fom-website/en/latest/all.xml', autosport: 'https://www.autosport.com/rss/feed/f1',
  motorsport: 'https://www.motorsport.com/rss/f1/news/', racefans: 'https://www.racefans.net/feed/', therace: 'https://the-race.com/feed/', crash: 'https://www.crash.net/rss/f1', mweek: 'https://www.motorsportweek.com/feed/',
};
const MOTO = {
  'mg-bbc': 'https://feeds.bbci.co.uk/sport/motorsport/rss.xml', 'mg-motorsport': 'https://www.motorsport.com/rss/motogp/news/', 'mg-autosport': 'https://www.autosport.com/rss/feed/motogp',
  'mg-crash': 'https://www.crash.net/rss/motogp', 'mg-gp': 'https://www.gpone.com/en/rss.xml', 'mg-mweek': 'https://www.motorsportweek.com/category/motogp/feed/', 'mg-speedweek': 'https://www.speedweek.com/rss/motogp.xml',
};
const NAMES = { bbc: 'BBC Sport', f1: 'Formula 1', autosport: 'Autosport', motorsport: 'Motorsport.com', racefans: 'RaceFans', therace: 'The Race', crash: 'Crash.net', mweek: 'Motorsport Week', 'mg-bbc': 'BBC Sport', 'mg-motorsport': 'Motorsport.com', 'mg-autosport': 'Autosport', 'mg-crash': 'Crash.net', 'mg-gp': 'GPone', 'mg-mweek': 'Motorsport Week', 'mg-speedweek': 'Speedweek' };
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' };
const decode = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); try { return String.fromCodePoint(n); } catch { return ''; } }
  return ENT[e.toLowerCase()] ?? m;
}).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const tag = (block, name) => { const m = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(block); return m ? m[1] : ''; };
function parseFeed(xml) {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocks.map((b) => {
    const link = decode(tag(b, 'link')) || (/<link[^>]*href="([^"]+)"/i.exec(b) || [])[1] || '';
    const title = decode(tag(b, 'title')); const id = decode(tag(b, 'guid')) || decode(tag(b, 'id')) || link || title;
    const when = Date.parse(decode(tag(b, 'pubDate')) || decode(tag(b, 'published')) || decode(tag(b, 'updated')) || '') || null;
    return { id, title, link, when };
  }).filter((x) => x.title && x.id);
}
async function getText(url) { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.text(); }
async function getJSON(url) { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); }

function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return { news: {}, sessions: [], started: Date.now() }; } }
function saveState(s) { fs.mkdirSync(STATE_DIR, { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s)); }

// New stories. The first time a source is seen it is only recorded (no flood of old stories).
async function newsMessages(cfg, state, now) {
  const out = []; if (!cfg.news || !cfg.news.on) return out;
  const jobs = [...(cfg.news.sources || []).map((id) => [id, NEWS[id]]), ...(cfg.news.motoSources || []).map((id) => [id, MOTO[id]])].filter((j) => j[1]);
  const words = (cfg.news.onlyContaining || []).map((w) => String(w).toLowerCase()).filter(Boolean);
  for (const [id, url] of jobs) {
    let items; try { items = parseFeed(await getText(url)); } catch (e) { console.log(`news ${id}: ${e.message}`); continue; }
    const seen = new Set(state.news[id] || []); const first = !state.news[id];
    const titles = new Set((state.titles || []).map(String)); const tk = (x) => String(x.title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 90);
    const fresh = items.filter((x) => !seen.has(x.id) && !titles.has(tk(x)));
    state.titles = [...items.map(tk), ...(state.titles || [])].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 400);
    if (!first) fresh.filter((x) => (!x.when || now - x.when < 6 * 3600e3) && (!words.length || words.some((w) => x.title.toLowerCase().includes(w))))
      .reverse().forEach((x) => out.push({ title: id.startsWith('mg-') ? 'MotoGP news' : 'F1 news', body: x.title, data: { type: 'news', item: { id: x.id, source: id, sourceName: NAMES[id] || id, title: x.title, link: x.link, date: x.when ? new Date(x.when).toISOString() : null } }, key: `${id}:${x.id}` }));
    state.news[id] = [...items.map((x) => x.id), ...(state.news[id] || [])].filter((v, i, a) => a.indexOf(v) === i).slice(0, 150);
  }
  return out;
}
const KINDS = { Race: 'race', Sprint: 'sprint', Qualifying: 'qualifying', 'Sprint Qualifying': 'sprintQualifying', 'Sprint Shootout': 'sprintQualifying' };
// Finished sessions in the last 8 hours, from OpenF1. A session without a published result yet is retried on the next run.
async function resultMessages(cfg, state, now) {
  const out = []; if (!cfg.results || !cfg.results.on) return out;
  const year = new Date(now).getUTCFullYear(); let sessions;
  try { sessions = await getJSON(`https://api.openf1.org/v1/sessions?year=${year}`); } catch (e) { console.log(`sessions: ${e.message}`); return out; }
  const done = new Set(state.sessions || []);
  for (const s of sessions) {
    const kind = KINDS[s.session_name]; if (!kind || !cfg.results[kind]) continue;
    const end = Date.parse(s.date_end); if (!(end < now - 4 * 60e3) || end < now - 8 * 3600e3 || done.has(s.session_key)) continue;
    try {
      const res = await getJSON(`https://api.openf1.org/v1/session_result?session_key=${s.session_key}&position<=3`); if (!Array.isArray(res) || res.length < (kind === 'qualifying' || kind === 'sprintQualifying' ? 1 : 3)) continue;
      const drivers = await getJSON(`https://api.openf1.org/v1/drivers?session_key=${s.session_key}`); const by = {}; drivers.forEach((d) => { by[d.driver_number] = d.last_name || d.broadcast_name || d.name_acronym; });
      const top = res.filter((r) => Number(r.position) >= 1 && Number(r.position) <= 3).sort((a, b) => a.position - b.position); const nm = (r) => by[r.driver_number] || `#${r.driver_number}`;
      const gp = `${(s.country_name || s.location || 'Grand Prix')}`;
      const title = kind === 'race' ? `🏁 ${gp}: race result` : kind === 'sprint' ? `⚡ ${gp}: sprint result` : kind === 'qualifying' ? `⏱ ${gp}: qualifying` : `⏱ ${gp}: sprint qualifying`;
      const body = kind === 'qualifying' || kind === 'sprintQualifying' ? `Pole: ${nm(top[0])}${top[1] ? ` · then ${nm(top[1])}${top[2] ? `, ${nm(top[2])}` : ''}` : ''}` : top.map((r) => `${r.position} ${nm(r)}`).join(' · ');
      out.push({ title, body, data: { type: 'result', session: s.session_key }, key: `s:${s.session_key}`, session: s.session_key });
    } catch (e) { console.log(`result ${s.session_key}: ${e.message}`); }
  }
  return out;
}
async function send(tokens, msgs) {
  const payload = tokens.flatMap((to) => msgs.map((m) => ({ to, title: m.title, body: m.body, data: m.data || {}, sound: 'default', priority: 'high', channelId: 'push' })));
  for (let i = 0; i < payload.length; i += 90) {
    const r = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload.slice(i, i + 90)) });
    const j = await r.json().catch(() => ({})); (j.data || []).forEach((t, k) => { if (t.status !== 'ok') console.log('push error:', t.message || JSON.stringify(t), t.details ? JSON.stringify(t.details) : '', payload[i + k].to.slice(0, 25)); });
    console.log(`sent batch of ${payload.slice(i, i + 90).length} (HTTP ${r.status})`);
  }
}
async function main() {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'push-config.json'), 'utf8')); const now = Date.now();
  const tokens = (process.env.EXPO_PUSH_TOKENS || '').split(/[\s,]+/).filter((t) => /^Expo(nent)?PushToken\[.+\]$/.test(t)); const dry = !tokens.length || process.env.DRY_RUN === '1';
  if (!tokens.length) console.log('No valid EXPO_PUSH_TOKENS secret: running in dry-run mode (nothing is sent).');
  if (process.env.TEST_PUSH === '1') { if (!dry) await send(tokens, [{ title: 'F1 Companion', body: 'Push alerts are working. This test came from your GitHub server.', data: { type: 'test' } }]); else console.log('test push (dry run)'); return; }
  const state = loadState(); const msgs = [];
  msgs.push(...(await resultMessages(cfg, state, now)));
  const news = await newsMessages(cfg, state, now); const max = Math.max(1, Number((cfg.news || {}).maxPerRun) || 3);
  news.slice(0, max).forEach((m) => msgs.push(m));
  if (news.length > max) msgs.push({ title: 'F1 news', body: `${news.length - max} more new stories in the app`, data: { type: 'news' } });
  msgs.filter((m) => m.session).forEach((m) => state.sessions.push(m.session)); state.sessions = (state.sessions || []).slice(-60);
  console.log(`${msgs.length} message(s)`); msgs.forEach((m) => console.log(` - ${m.title}: ${m.body}`));
  // What is about to be sent is remembered FIRST: if sending fails halfway, the next run must not send the same stories again (a missed alert is better than a repeated one).
  if (!dry) saveState(state);
  if (!dry && msgs.length) await send(tokens, msgs);
  if (dry) console.log('dry run: nothing sent, nothing remembered');
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { parseFeed, decode, newsMessages, resultMessages };
