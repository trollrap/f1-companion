// The picture id of a MotoGP rider: "moto-" + the name without accents, lower case, words joined by "-" (for example moto-marc-marquez).
// tools/media-fetch saves rider photos under the same id, so a photo only has to be found by name.
export const riderKey = (name) => `moto-${String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().replace(/\s+/g, '-')}`;
const slug = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().replace(/\s+/g, '-');
// Logo ids of MotoGP teams and manufacturers (same rules in tools/media-fetch/fetch.js): the two LCR entries are one team, "Pro" is dropped.
export const teamKey = (name) => `moto-team-${slug(/\blcr\b/i.test(name || '') ? 'LCR Honda' : String(name || '').replace(/[™®]/g, '').trim().replace(/^pro\s+/i, ''))}`;
export const bikeKey = (name) => `moto-bike-${slug(String(name || '').replace(/[™®]/g, ''))}`;
