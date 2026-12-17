// Builds data/drills.json for the General Cup from src/boards.md + data/pool.json.
// Run from the study/general folder:  node src/build-drills.js
// (After a new pool: python src/parse-pool.py "<pool .docx>", then this, then fix any errors it reports.)
const fs = require('fs');
const pool = JSON.parse(fs.readFileSync('data/pool.json', 'utf8'));
const md = fs.readFileSync('src/boards.md', 'utf8');

// --- tactics boards: "## <drill id>" sections of src/boards.md
const boards = {}; let cur = null;
for (const line of md.split('\n')) {
  const h = line.match(/^## (\S+)\s*$/);
  if (h) { cur = h[1]; boards[cur] = []; continue; }
  if (/^# /.test(line)) { cur = null; continue; }
  if (cur) boards[cur].push(line);
}
const board = id => (boards[id] || []).join('\n').trim().replace(/\n{3,}/g, '\n\n');

// Ham Radio Crash Course, "Ham Radio General License Prep (through June 2027)": one video per section
const V = id => 'https://www.youtube.com/embed/' + id + '?rel=0';
const VIDEO = { G1: '_jgLwhbOd3I', G2: 'pXXnN6nRWo8', G3: 'UZG4S88djQI', G4: 'H_99NQjiVAw', G5: 'rTAUtK1ybfY',
  G6: 'Vk7ABVifPDY', G7: 'zXllPtgyxmI', G8: '4OsdeUsaFFk', G9: 'V6DQ1bu8vgc', G0: 'lfYBzwz1fxk' };

// 11 players in a 4-3-3. Each player owns one exam section; G4 (the most technical big section) is split in two.
const players = [
  { id: 'gk',  pos: 'GK', num: 1,  name: 'Safety',      sub: 'G0', row: 0, col: 2 },
  { id: 'lb',  pos: 'LB', num: 3,  name: 'Operating',   sub: 'G2', row: 1, col: 0 },
  { id: 'cb1', pos: 'CB', num: 4,  name: 'Rules',       sub: 'G1', row: 1, col: 1 },
  { id: 'cb2', pos: 'CB', num: 5,  name: 'Station',     sub: 'G4', row: 1, col: 3 },
  { id: 'rb',  pos: 'RB', num: 2,  name: 'Test Bench',  sub: 'G4', row: 1, col: 4 },
  { id: 'cm1', pos: 'CM', num: 6,  name: 'Propagation', sub: 'G3', row: 2, col: 1 },
  { id: 'cm2', pos: 'CM', num: 8,  name: 'Signals',     sub: 'G8', row: 2, col: 2 },
  { id: 'cm3', pos: 'CM', num: 10, name: 'Antennas',    sub: 'G9', row: 2, col: 3 },
  { id: 'lw',  pos: 'LW', num: 11, name: 'Components',  sub: 'G6', row: 3, col: 1 },
  { id: 'st',  pos: 'ST', num: 9,  name: 'Electricity', sub: 'G5', row: 3, col: 2 },
  { id: 'rw',  pos: 'RW', num: 7,  name: 'Circuits',    sub: 'G7', row: 3, col: 3 },
];

// One drill per question group (the exam draws one question from each group).
const drills = [
  // CB · Rules (G1)
  { id: 'rules-priv', player: 'cb1', g: 'G1A', title: 'Your HF Privileges' },
  { id: 'rules-practice', player: 'cb1', g: 'G1B', title: 'Antennas, Beacons and Good Practice' },
  { id: 'rules-power', player: 'cb1', g: 'G1C', title: 'Power Limits and 60 Meters' },
  { id: 'rules-ve', player: 'cb1', g: 'G1D', title: 'Examiners, Upgrades and Remote Ops' },
  { id: 'rules-control', player: 'cb1', g: 'G1E', title: 'Control, Repeaters and Third Parties' },
  // LB · Operating (G2)
  { id: 'op-phone', player: 'lb', g: 'G2A', title: 'Phone Operating' },
  { id: 'op-bands', player: 'lb', g: 'G2B', title: 'Band Plans and Emergencies' },
  { id: 'op-cw', player: 'lb', g: 'G2C', title: 'CW and Q Signals' },
  { id: 'op-hf', player: 'lb', g: 'G2D', title: 'Volunteer Monitors and HF Habits' },
  { id: 'op-digital', player: 'lb', g: 'G2E', title: 'Digital Operating' },
  // CB · Station (G4A, G4D, G4E)
  { id: 'st-setup', player: 'cb2', g: 'G4A', title: 'Station Setup' },
  { id: 'st-speech', player: 'cb2', g: 'G4D', title: 'Speech Processors and S Meters' },
  { id: 'st-mobile', player: 'cb2', g: 'G4E', title: 'Mobile, Portable and Solar' },
  // RB · Test Bench (G4B, G4C)
  { id: 'tb-test', player: 'rb', g: 'G4B', title: 'Test Equipment' },
  { id: 'tb-rfi', player: 'rb', g: 'G4C', title: 'Interference and Grounding' },
  // CM · Propagation (G3)
  { id: 'prop-sun', player: 'cm1', g: 'G3A', title: 'The Sun and Sunspots' },
  { id: 'prop-muf', player: 'cm1', g: 'G3B', title: 'MUF, LUF and Long Path' },
  { id: 'prop-iono', player: 'cm1', g: 'G3C', title: 'Ionosphere Layers and NVIS' },
  // CM · Signals (G8)
  { id: 'sig-mod', player: 'cm2', g: 'G8A', title: 'Modulation' },
  { id: 'sig-mix', player: 'cm2', g: 'G8B', title: 'Mixers, Bandwidth and Deviation' },
  { id: 'sig-digital', player: 'cm2', g: 'G8C', title: 'Digital Modes' },
  // CM · Antennas (G9)
  { id: 'ant-feed', player: 'cm3', g: 'G9A', title: 'Feed Lines and SWR' },
  { id: 'ant-dipole', player: 'cm3', g: 'G9B', title: 'Dipoles and Verticals' },
  { id: 'ant-beam', player: 'cm3', g: 'G9C', title: 'Beam Antennas' },
  { id: 'ant-special', player: 'cm3', g: 'G9D', title: 'Special Antennas' },
  // LW · Components (G6)
  { id: 'cmp-parts', player: 'lw', g: 'G6A', title: 'Parts, Tubes and Batteries' },
  { id: 'cmp-ics', player: 'lw', g: 'G6B', title: 'Chips, Displays and Connectors' },
  // ST · Electricity (G5)
  { id: 'el-react', player: 'st', g: 'G5A', title: 'Reactance and Resonance' },
  { id: 'el-db', player: 'st', g: 'G5B', title: 'Decibels, Power and RMS' },
  { id: 'el-series', player: 'st', g: 'G5C', title: 'Series, Parallel and Transformers' },
  // RW · Circuits (G7)
  { id: 'ckt-power', player: 'rw', g: 'G7A', title: 'Power Supplies and Schematics', figures: ['G7-1.png'] },
  { id: 'ckt-amp', player: 'rw', g: 'G7B', title: 'Logic, Amplifiers and Oscillators' },
  { id: 'ckt-radio', player: 'rw', g: 'G7C', title: 'Inside a Transceiver' },
  // GK · Safety (G0)
  { id: 'safe-rf', player: 'gk', g: 'G0A', title: 'RF Exposure' },
  { id: 'safe-station', player: 'gk', g: 'G0B', title: 'Shock, Fuses and Towers' },
];

// --- validate: every pool question in exactly one drill, in its player's section; every drill has a board
const pl = Object.fromEntries(players.map(p => [p.id, p]));
const groups = [...new Set(pool.map(q => q.group))];
for (const d of drills) {
  if (pl[d.player].sub !== d.g.slice(0, 2)) throw new Error(d.id + ': ' + d.g + ' is not in ' + pl[d.player].sub);
  d.q = pool.filter(q => q.group === d.g).map(q => q.id);
  if (!d.q.length) throw new Error(d.id + ': no questions in ' + d.g);
}
const covered = drills.map(d => d.g);
const missing = groups.filter(g => !covered.includes(g));
if (missing.length || new Set(covered).size !== covered.length) throw new Error('Groups unassigned or doubled: ' + missing.join(' '));
const noBoard = drills.filter(d => !board(d.id)).map(d => d.id);
if (noBoard.length) console.warn('No tactics board yet: ' + noBoard.join(' '));
for (const k of Object.keys(boards)) if (!drills.some(d => d.id === k)) throw new Error('boards.md: no drill ' + k);

const out = {
  players,
  drills: drills.map((d, i) => ({
    id: d.id, player: d.player, order: i + 1, title: d.title,
    briefing: board(d.id) || 'Tactics board coming soon.', questions: d.q, video: V(VIDEO[d.g.slice(0, 2)]),
    ...(d.figures ? { figures: d.figures } : {}),
  })),
};
fs.writeFileSync('data/drills.json', JSON.stringify(out, null, 1));
const seen = Object.fromEntries(drills.flatMap(d => d.q.map(id => [id, d.id])));
for (const q of pool) q.drill = seen[q.id];
fs.writeFileSync('data/pool.json', JSON.stringify(pool, null, 1));
console.log(drills.length + ' drills, ' + Object.keys(seen).length + ' questions assigned');
for (const p of players) console.log(p.pos, p.name.padEnd(13), drills.filter(d => d.player === p.id).reduce((n, d) => n + d.q.length, 0));
