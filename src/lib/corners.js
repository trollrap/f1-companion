// Corner detection from a circuit outline. The outline is one real lap, so the corners found here are the real bends of the track: no names or speeds are invented.
// Turn numbers follow the order round the lap from the start line; they match the official numbering when the detected count equals the official turn count.
export function fitOutline(pts, W, H, pad) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const sc = Math.min((W - 2 * pad) / (x1 - x0 || 1), (H - 2 * pad) / (y1 - y0 || 1)); const ox = (W - (x1 - x0) * sc) / 2, oy = (H - (y1 - y0) * sc) / 2;
  const P = pts.map((p) => [(p[0] - x0) * sc + ox, H - ((p[1] - y0) * sc + oy)]); // screen coordinates, y down
  return { P, d: `M${P.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z` };
}
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };
// P: screen points in driving order starting at the start line. lengthM: the official lap length in metres (null = unknown, a typical 5 km is used).
export function analyseCorners(P, lengthM, turns) {
  const clean = P.filter((p, i) => i === 0 || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-6); if (clean.length < 30) return null;
  const cl = [...clean, clean[0]]; const cum = [0]; for (let i = 1; i < cl.length; i++) cum.push(cum[i - 1] + Math.hypot(cl[i][0] - cl[i - 1][0], cl[i][1] - cl[i - 1][1]));
  const tot = cum[cum.length - 1]; const N = 360; const R = [];
  for (let k = 0, j = 0; k < N; k++) { const f = (k / N) * tot; while (cum[j + 1] < f) j++; const u = (f - cum[j]) / ((cum[j + 1] - cum[j]) || 1); R.push([cl[j][0] + (cl[j + 1][0] - cl[j][0]) * u, cl[j][1] + (cl[j + 1][1] - cl[j][1]) * u]); }
  const L = lengthM && lengthM > 1000 ? lengthM : 5000; const step = L / N;
  // turning at each point: change of heading between the segment before and after it
  const head = R.map((p, i) => { const q = R[(i + 1) % N]; return Math.atan2(q[1] - p[1], q[0] - p[0]); });
  const d0 = head.map((h, i) => wrap(h - head[(i - 1 + N) % N])); // turn at point i
  const W = 3; const sm = d0.map((_, i) => { let a = 0; for (let k = -W; k <= W; k++) a += d0[(i + k + N) % N]; return a / (2 * W + 1); });
  // Find the bends with a given sensitivity: [radius that still counts as a bend, smallest turn in degrees, longest gap that is joined]
  const detect = (rDiv, minAng, joinGap) => {
    const thr = step / rDiv; // turning faster than this radius counts as a bend
    const on = sm.map((v) => Math.abs(v) > thr);
    // start the walk at a straight point so no bend is cut by the start line
    let r0 = on.findIndex((v) => !v); if (r0 < 0) return null;
    const groups = []; let g = null;
    for (let k = 0; k < N; k++) {
      const i = (r0 + k) % N; const s = Math.sign(sm[i]);
      if (on[i] && (!g || g.sign === s)) { if (!g) g = { sign: s, from: k, to: k }; else g.to = k; }
      else { if (g) { groups.push(g); g = null; } if (on[i]) g = { sign: s, from: k, to: k }; }
    }
    if (g) groups.push(g);
    // join parts of one bend that are split by a short gap
    const merged = []; groups.forEach((x) => { const p = merged[merged.length - 1]; if (p && p.sign === x.sign && x.from - p.to <= joinGap) p.to = x.to; else merged.push({ ...x }); });
    return merged.map((x) => {
      let ang = 0; for (let k = x.from; k <= x.to; k++) ang += d0[(r0 + k) % N]; const a = Math.abs(ang) * 180 / Math.PI; const n = x.to - x.from + 1; const lenM = n * step;
      const mid = (r0 + Math.round((x.from + x.to) / 2)) % N; const rad = lenM / Math.max(0.05, Math.abs(ang));
      return { a, dir: ang > 0 ? 'right' : 'left', radius: rad, kind: rad < 70 ? 'slow' : rad < 170 ? 'medium' : 'fast', x: R[mid][0], y: R[mid][1], idx: [(r0 + x.from) % N, (r0 + x.to) % N], k0: x.from, k1: x.to, lenM };
    }).filter((c) => c.a >= minAng);
  };
  // With the official turn count known, more sensitive settings are tried until at least that many bends are found, then the weakest are dropped,
  // so the count always equals the official number of turns.
  // With the official number of turns known, the strongest N turning points of the lap are the corners: the shape of the lap decides where they are,
  // the official count decides how many. (Counting by threshold never matched the real numbers.)
  const byPeaks = (count) => {
    const a = sm.map(Math.abs); const found = [];
    for (const [win, sepDiv] of [[3, 3], [2, 4], [1, 6]]) {
      const cand = []; for (let i = 0; i < N; i++) { let ok = a[i] > 1e-4; for (let k = -win; ok && k <= win; k++) if (k && a[(i + k + N) % N] > a[i]) ok = false; if (ok) cand.push(i); }
      cand.sort((x, y) => a[y] - a[x]); const sep = Math.max(2, Math.floor(N / (count * sepDiv)));
      const pick = []; for (const i of cand) { if (pick.length >= count) break; if (pick.every((j) => Math.min(Math.abs(i - j), N - Math.abs(i - j)) >= sep)) pick.push(i); }
      if (pick.length > found.length) { found.length = 0; found.push(...pick); } if (found.length >= count) break;
    }
    return found.map((pk) => {
      const sg = Math.sign(sm[pk]); let lo = 0, hi = 0; while (lo < 24 && Math.sign(sm[(pk - lo - 1 + N) % N]) === sg && a[(pk - lo - 1 + N) % N] > 0.3 * a[pk]) lo++; while (hi < 24 && Math.sign(sm[(pk + hi + 1) % N]) === sg && a[(pk + hi + 1) % N] > 0.3 * a[pk]) hi++;
      let ang = 0; for (let k = -lo; k <= hi; k++) ang += d0[(pk + k + N) % N]; const deg = Math.abs(ang) * 180 / Math.PI; const n = lo + hi + 1; const lenM = n * step; const rad = lenM / Math.max(0.05, Math.abs(ang));
      return { a: deg, dir: ang > 0 ? 'right' : 'left', radius: rad, kind: rad < 70 ? 'slow' : rad < 170 ? 'medium' : 'fast', x: R[pk][0], y: R[pk][1], idx: [(pk - lo + N) % N, (pk + hi) % N], lenM };
    });
  };
  let corners = turns > 0 ? byPeaks(turns) : detect(380, 22, 5);
  if (!corners || !corners.length) return null;
  // number them from the start line (smallest distance after the line first)
  corners.sort((a, b) => ((a.idx[0] - 0 + N) % N) - ((b.idx[0] - 0 + N) % N));
  corners.forEach((c, i) => { c.n = i + 1; c.atM = Math.round((c.idx[0] / N) * L); });
  const straights = corners.map((c, i) => { const nx = corners[(i + 1) % corners.length]; const gap = (((nx.idx[0] - c.idx[1]) % N) + N) % N; return { from: c.n, to: nx.n, lenM: Math.round(gap * step) }; }).sort((a, b) => b.lenM - a.lenM);
  return { corners, straights, step, lengthM: L, known: !!(lengthM && lengthM > 1000), path: R };
}
