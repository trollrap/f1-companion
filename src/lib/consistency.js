// Consistency rankings from race results: how little a driver's finishing position moves from race to race.
// Only classified finishes count for the spread; a retirement counts against the finish rate, not the spread.
export function consistency(results) {
  const by = {};
  for (const r of results) {
    const d = (by[r.driverId] = by[r.driverId] || { driverId: r.driverId, name: `${r.first || ''} ${r.last || ''}`.trim(), team: r.team, teamId: r.teamId, races: 0, fins: [], points: 0, gains: [] });
    d.races++; d.team = r.team; d.teamId = r.teamId; if (r.points > 0) d.points++;
    if (r.classified && r.fin > 0) { d.fins.push(r.fin); if (r.grid > 0) d.gains.push(r.grid - r.fin); }
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  return Object.values(by).map((d) => {
    const m = d.fins.length ? mean(d.fins) : null;
    const sd = d.fins.length > 1 ? Math.sqrt(mean(d.fins.map((x) => (x - m) ** 2))) : null;
    return { ...d, avg: m, sd, best: d.fins.length ? Math.min(...d.fins) : null, worst: d.fins.length ? Math.max(...d.fins) : null, finishRate: d.races ? d.fins.length / d.races : 0, pointsRate: d.races ? d.points / d.races : 0 };
  });
}
