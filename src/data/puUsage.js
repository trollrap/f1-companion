// Power unit elements used per driver. STATIC snapshot of the FIA list after Friday practice of Round 8 (Austrian GP, 27 Jun 2026), as published by Formula 1.
// Later races are NOT in this table. Elements: ICE engine, TC turbo, EXH exhaust, MGU-K, ES energy store, CE control electronics, ANC = ancillaries (no limit set).
// Allowed per driver and season: 2026 = ICE 4, TC 4, EXH 4, MGU-K 3, ES 3, CE 3 (each includes one bonus element). 2027 = 3, 3, 3, 2, 2, 2.
export const PU_ASOF = 'Round 8, Austrian GP (27 Jun 2026)';
export const PU_SOURCE = 'Formula 1, "How many power unit components has each driver used in 2026 so far?"';
// What the screens show. puLive.js replaces these with the newest scraped numbers (remote-data/pu.json) when they are available.
export const PU = { asOf: PU_ASOF, source: PU_SOURCE, live: false };
export const PU_KEYS = [['ICE', 'Engine'], ['TC', 'Turbo'], ['EXH', 'Exhaust'], ['MGUK', 'MGU-K'], ['ES', 'Energy store'], ['CE', 'Control electronics']];
export const PU_ALLOW = { 2026: { ICE: 4, TC: 4, EXH: 4, MGUK: 3, ES: 3, CE: 3 }, 2027: { ICE: 3, TC: 3, EXH: 3, MGUK: 2, ES: 2, CE: 2 } };
// [driverId, name, teamId, power unit maker, ICE, TC, EXH, MGUK, ES, CE, ANC]
export const PU_ROWS = [
  ['piastri', 'Oscar Piastri', 'mclaren', 'Mercedes', 2, 2, 2, 1, 2, 2, 3],
  ['norris', 'Lando Norris', 'mclaren', 'Mercedes', 2, 2, 2, 2, 3, 3, 4],
  ['russell', 'George Russell', 'mercedes', 'Mercedes', 3, 3, 3, 2, 3, 3, 5],
  ['antonelli', 'Kimi Antonelli', 'mercedes', 'Mercedes', 3, 3, 3, 1, 3, 3, 4],
  ['max_verstappen', 'Max Verstappen', 'red_bull', 'Red Bull-Ford', 2, 2, 2, 2, 2, 2, 3],
  ['hadjar', 'Isack Hadjar', 'red_bull', 'Red Bull-Ford', 4, 4, 4, 2, 4, 4, 4],
  ['leclerc', 'Charles Leclerc', 'ferrari', 'Ferrari', 3, 3, 2, 3, 3, 3, 3],
  ['hamilton', 'Lewis Hamilton', 'ferrari', 'Ferrari', 3, 3, 2, 3, 3, 3, 4],
  ['albon', 'Alex Albon', 'williams', 'Mercedes', 3, 3, 3, 2, 3, 3, 4],
  ['sainz', 'Carlos Sainz', 'williams', 'Mercedes', 2, 2, 2, 1, 2, 3, 4],
  ['lindblad', 'Arvid Lindblad', 'rb', 'Red Bull-Ford', 2, 2, 2, 2, 2, 2, 2],
  ['lawson', 'Liam Lawson', 'rb', 'Red Bull-Ford', 2, 2, 2, 2, 2, 2, 3],
  ['stroll', 'Lance Stroll', 'aston_martin', 'Honda', 3, 3, 3, 3, 4, 4, 5],
  ['alonso', 'Fernando Alonso', 'aston_martin', 'Honda', 3, 3, 2, 4, 4, 4, 6],
  ['ocon', 'Esteban Ocon', 'haas', 'Ferrari', 2, 2, 2, 2, 3, 3, 3],
  ['bearman', 'Oliver Bearman', 'haas', 'Ferrari', 2, 2, 3, 2, 3, 3, 3],
  ['hulkenberg', 'Nico Hülkenberg', 'audi', 'Audi', 3, 3, 3, 3, 1, 1, 4],
  ['bortoleto', 'Gabriel Bortoleto', 'audi', 'Audi', 2, 2, 2, 3, 2, 3, 3],
  ['gasly', 'Pierre Gasly', 'alpine', 'Mercedes', 2, 2, 2, 1, 2, 2, 3],
  ['colapinto', 'Franco Colapinto', 'alpine', 'Mercedes', 2, 2, 2, 1, 3, 3, 3],
  ['perez', 'Sergio Pérez', 'cadillac', 'Ferrari', 2, 2, 2, 2, 2, 2, 3],
  ['bottas', 'Valtteri Bottas', 'cadillac', 'Ferrari', 2, 2, 2, 2, 2, 2, 2],
];
// Engine related grid drops reported for the Las Vegas GP (RaceFans, 20 Nov 2026). Not a usage table.
export const PU_LATER = [
  ['Oliver Bearman', 'Haas', 35, 'a complete new Ferrari power unit'],
  ['Oscar Piastri', 'McLaren', 10, 'exceeded his allocation'],
  ['Carlos Sainz', 'Williams', 10, 'exceeded his allocation'],
  ['Lance Stroll', 'Aston Martin', 10, 'ninth energy store and eighth control electronics (limit 3 each)'],
  ['Kimi Antonelli', 'Mercedes', 5, 'new engine and turbo, over the allocation'],
];
export const PU_LATER_SRC = 'RaceFans, 20 Nov 2026';
