// Test helper: pretends to be Wikidata/Commons so fetch.js can be exercised offline:
//   MOCK_PHOTO=some-face.png node -r ./mockfetch.js fetch.js --only nino-farina,alfa,toro_rosso,hrt
const fs = require('fs'); const sharp = require('sharp');
const person = process.env.MOCK_PHOTO && fs.existsSync(process.env.MOCK_PHOTO) ? fs.readFileSync(process.env.MOCK_PHOTO)
  : Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="#88aacc"/><circle cx="450" cy="380" r="120" fill="#d9a88a"/><rect x="230" y="520" width="440" height="680" rx="110" fill="#223"/></svg>');
const logoBox = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="#fff"/><rect x="40" y="130" width="720" height="140" rx="30" fill="#c00"/></svg>');
const J = (o) => ({ ok: true, status: 200, json: async () => o, arrayBuffer: async () => new ArrayBuffer(0) });
const ent = (id, label, desc, claims, aliases) => ({ id, labels: { en: { value: label } }, descriptions: { en: { value: desc } }, aliases: { en: (aliases || []).map((a) => ({ value: a })) }, claims });
global.fetch = async (url) => {
  url = String(url); const dec = decodeURIComponent(url);
  if (url.includes('pulselive.com/motogp/v1/results/seasons')) return J([{ id: 's25', year: 2025, current: true }, { id: 's99', year: 1999 }]);
  if (url.includes('pulselive.com/motogp/v1/results/categories')) return J([{ id: 'c1', name: /s99/.test(url) ? '500cc' : 'MotoGP™' }, { id: 'c2', name: 'Moto2™' }]);
  if (url.includes('pulselive.com/motogp/v1/results/standings')) return J(/s99/.test(url) ? [{ position: 1, points: 267, team: { name: 'Pro Honda LCR' }, constructor: { name: 'Honda' }, rider: { id: 'r1', full_name: 'Àlex Crivillé', name: 'Àlex', surname: 'CRIVILLÉ' } }] : [{ position: 1, points: 300, team: { name: 'Pro Honda LCR' }, constructor: { name: 'Honda' }, rider: { id: 'r2', full_name: 'Marc Márquez', name: 'Marc', surname: 'MÁRQUEZ' } }, { position: 2, points: 250, rider: { id: 'r3', full_name: 'Francesco Bagnaia', name: 'Francesco', surname: 'Bagnaia' } }]);
  if (url.includes('wbsearchentities')) return J({ search: [{ id: /Honda/i.test(dec) ? 'Q6' : /Alfa/i.test(dec) ? 'Q2' : /Toro/i.test(dec) ? 'Q3' : /HRT|Hispania/i.test(dec) ? 'Q4' : 'Q1' }] });
  if (url.includes('wbgetentities')) {
    const human = [{ mainsnak: { datavalue: { value: { id: 'Q5' } } } }];
    return J({ entities: {
      Q1: ent('Q1', 'Nino Farina', 'Italian racing driver', { P31: human, P569: [{ mainsnak: { datavalue: { value: { time: '+1906-10-30T00:00:00Z', precision: 11 } } } }], P18: [{ rank: 'normal', mainsnak: { datavalue: { value: 'Farina_Nino.jpg' } } }] }),
      Q2: ent('Q2', 'Alfa Romeo in Formula One', 'Formula One racing team', { P154: [{ rank: 'normal', mainsnak: { datavalue: { value: 'Alfa.svg' } } }] }),
      Q6: ent('Q6', 'LCR Honda', 'MotoGP racing team', { P154: [{ rank: 'normal', mainsnak: { datavalue: { value: 'LCR.svg' } } }] }),
      Q3: ent('Q3', 'Scuderia Toro Rosso', 'Formula One racing team', {}),
      Q4: ent('Q4', 'Hispania Racing', 'Formula One racing team', { P154: [{ rank: 'normal', mainsnak: { datavalue: { value: 'HRT.svg' } } }] }, ['HRT F1 Team']),
    } });
  }
  if (url.includes('api.openverse.org') && !process.env.NO_OV) { const qq = (dec.match(/[?&]q=([^&]*)/) || [])[1] || ''; const nm = qq.replace(/\+/g, ' ').replace(/ formula 1$/, ''); return J({ results: [{ url: 'https://example.org/photo.jpg', title: nm + ' at the 1958 season', width: 900, height: 1200, license: 'by', license_version: '2.0', creator: 'Mock', foreign_landing_url: 'https://example.org/page' }] }); }
  if (url.includes('api.search.brave.com')) { const qq = (dec.match(/[?&]q=([^&]*)/) || [])[1] || ''; const nm = qq.replace(/\+/g, ' ').replace(/ Formula 1 racing driver portrait$/, ''); return J({ results: [{ title: nm + ' portrait', url: 'https://example.org/page', source: 'example.org', thumbnail: { src: 'https://example.org/photo.jpg', width: 500, height: 600 }, properties: { url: 'https://blocked.example.org/big.jpg', width: 1200, height: 1500 } }] }); }
  if (url.startsWith('https://blocked.example.org')) throw new Error('blocked');
  if (url.includes('en.wikipedia.org')) return J({ query: { pages: { 1: { images: [] } } } });
  if (url.startsWith('https://example.org/photo.jpg')) { const b = await sharp(person).png().toBuffer(); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; }
  if (url.includes('imageinfo')) return J({ query: { pages: { 1: { imageinfo: [{ width: 900, height: 1200, mime: 'image/jpeg', extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' }, Artist: { value: '<a>Someone</a>' }, DateTimeOriginal: { value: '1951-05-13' } } }] } } } });
  if (url.includes('list=search')) return J({ query: { search: [{ title: 'File:Scuderia Toro Rosso logo.svg' }, { title: 'File:Toro Rosso STR1 car.jpg' }] } });
  if (url.includes('categorymembers')) return J({ query: { categorymembers: [] } });
  if (url.includes('Special:FilePath')) { const b = await sharp(/Alfa|HRT|logo/i.test(dec) ? logoBox : person).png().toBuffer(); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; }
  throw new Error('unmocked ' + url);
};
