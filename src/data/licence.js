// FIA super licence PENALTY points (12 points inside 12 months = a one race ban). STATIC data written by hand, so it only knows what was entered.
// Source: SportBible "F1 penalty points 2026" tracker, updated 3 Nov 2026 (cross-checked against The Race's list for 2025-26 and Formula 1's pre-race lists for the dates).
// Penalties from races after 3 Nov 2026 (Sao Paulo, Las Vegas, Qatar) are NOT in here until they are added. A point is dropped on its expiry date, worked out on the phone from today's date.
// Format: [driverId, name, teamId, race label, reason, points, expiry yyyy-mm-dd]
export const LICENCE_ASOF = '2026-11-03';
export const LICENCE_SOURCE = 'SportBible F1 penalty points tracker (updated 3 Nov 2026)';
export const LICENCE_LIMIT = 12;
export const POINTS = [
  ['colapinto', 'Franco Colapinto', 'alpine', 'Spanish GP 2026', 'Yellow flag offence', 1, '2027-06-14'],
  ['colapinto', 'Franco Colapinto', 'alpine', 'Dutch GP 2026', 'Yellow flag offence', 1, '2027-08-23'],
  ['colapinto', 'Franco Colapinto', 'alpine', 'Dutch GP 2026', 'Yellow flag offence', 2, '2027-08-23'],
  ['colapinto', 'Franco Colapinto', 'alpine', 'Mexico City GP 2026', 'Yellow flag offence', 1, '2027-11-01'],
  ['lawson', 'Liam Lawson', 'rb', 'Sao Paulo GP 2025', 'Collision', 1, '2026-11-09'],
  ['lawson', 'Liam Lawson', 'rb', 'Abu Dhabi GP 2025', 'Erratic driving', 1, '2026-12-07'],
  ['lawson', 'Liam Lawson', 'rb', 'Dutch GP 2026', 'Yellow flag offence', 1, '2027-08-23'],
  ['lawson', 'Liam Lawson', 'rb', 'Mexico City GP 2026', 'Series of moves', 1, '2027-10-31'],
  ['tsunoda', 'Yuki Tsunoda', 'red_bull', 'Sao Paulo GP 2025', 'Collision', 2, '2026-11-09'],
  ['tsunoda', 'Yuki Tsunoda', 'red_bull', 'Abu Dhabi GP 2025', 'More than one change of direction', 1, '2026-12-07'],
  ['lindblad', 'Arvid Lindblad', 'rb', 'Dutch GP 2026', 'Yellow flag offence', 2, '2027-08-23'],
  ['sainz', 'Carlos Sainz', 'williams', 'Azerbaijan GP 2026', 'Yellow flag offence', 2, '2027-09-25'],
  ['bortoleto', 'Gabriel Bortoleto', 'audi', 'Las Vegas GP 2025', 'Collision', 2, '2026-11-23'],
  ['bearman', 'Oliver Bearman', 'haas', 'Sao Paulo GP 2025', 'Dangerous driving', 1, '2026-11-08'],
  ['bearman', 'Oliver Bearman', 'haas', 'Abu Dhabi GP 2025', 'More than one change of direction', 1, '2026-12-07'],
  ['piastri', 'Oscar Piastri', 'mclaren', 'Sao Paulo GP 2025', 'Collision', 2, '2026-11-09'],
  ['gasly', 'Pierre Gasly', 'alpine', 'Mexico City GP 2026', 'Yellow flag offence', 2, '2027-11-02'],
  ['albon', 'Alex Albon', 'williams', 'Las Vegas GP 2025', 'Collision', 1, '2026-11-23'],
  ['antonelli', 'Kimi Antonelli', 'mercedes', 'Hungarian GP 2026', 'Yellow flag offence', 1, '2027-07-25'],
  ['stroll', 'Lance Stroll', 'aston_martin', 'Abu Dhabi GP 2025', 'More than one change of direction', 1, '2026-12-07'],
  ['hamilton', 'Lewis Hamilton', 'ferrari', 'Sao Paulo GP 2025', 'Collision', 1, '2026-11-09'],
  ['max_verstappen', 'Max Verstappen', 'red_bull', 'Mexico City GP 2026', 'Series of moves', 1, '2027-10-31'],
];
// Drivers listed with no points at that date.
export const CLEAN = [['alonso', 'Fernando Alonso', 'aston_martin'], ['bottas', 'Valtteri Bottas', 'cadillac'], ['hadjar', 'Isack Hadjar', 'red_bull'], ['hulkenberg', 'Nico Hülkenberg', 'audi'], ['leclerc', 'Charles Leclerc', 'ferrari'], ['norris', 'Lando Norris', 'mclaren'], ['ocon', 'Esteban Ocon', 'haas'], ['perez', 'Sergio Pérez', 'cadillac'], ['russell', 'George Russell', 'mercedes']];
