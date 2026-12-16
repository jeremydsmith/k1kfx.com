// Builds data/drills.json from src/walkthrough.md + data/pool.json.
// Run from the study folder:  node src/build-drills.js
const fs = require('fs');
const md = fs.readFileSync('src/walkthrough.md', 'utf8');
const pool = JSON.parse(fs.readFileSync('data/pool.json', 'utf8'));

// --- split the Walkthrough into sections keyed by their ## / ### heading
const sec = {}; let cur = null;
for (const line of md.split('\n')) {
  const h = line.match(/^#{2,3} (.+)/);
  if (h) { cur = h[1].trim(); sec[cur] = []; continue; }
  if (/^# /.test(line)) { cur = null; continue; }
  if (cur && line.trim()) sec[cur].push(line.trim());
}
// "Heading" = whole section, "Heading#0,2" = only those paragraphs
function brief(specs) {
  return specs.map(s => {
    const [name, idx] = s.split('#');
    if (!sec[name]) throw new Error('No Walkthrough section: ' + name);
    const paras = idx ? idx.split(',').map(Number).map(i => sec[name][i]) : sec[name];
    return paras.join('\n\n');
  }).join('\n\n');
}
const R = (g, a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(g + String(i).padStart(2, '0')); return o; };
const V = id => id ? 'https://www.youtube.com/embed/' + id + '?rel=0' : null;

// 11 players in a 4-3-3. Each player owns one exam section (T1 is split in two).
const players = [
  { id: 'gk',  pos: 'GK', num: 1,  name: 'Safety',      sub: 'T0', row: 0, col: 2 },
  { id: 'lb',  pos: 'LB', num: 3,  name: 'Operating',   sub: 'T2', row: 1, col: 0 },
  { id: 'cb1', pos: 'CB', num: 4,  name: 'Licensing',   sub: 'T1', row: 1, col: 1 },
  { id: 'cb2', pos: 'CB', num: 5,  name: 'On-Air Rules',sub: 'T1', row: 1, col: 3 },
  { id: 'rb',  pos: 'RB', num: 2,  name: 'Station',     sub: 'T4', row: 1, col: 4 },
  { id: 'cm1', pos: 'CM', num: 6,  name: 'Propagation', sub: 'T3', row: 2, col: 1 },
  { id: 'cm2', pos: 'CM', num: 8,  name: 'Signals',     sub: 'T8', row: 2, col: 2 },
  { id: 'cm3', pos: 'CM', num: 10, name: 'Antennas',    sub: 'T9', row: 2, col: 3 },
  { id: 'lw',  pos: 'LW', num: 11, name: 'Components',  sub: 'T6', row: 3, col: 1 },
  { id: 'st',  pos: 'ST', num: 9,  name: 'Electricity', sub: 'T5', row: 3, col: 2 },
  { id: 'rw',  pos: 'RW', num: 7,  name: 'Circuits',    sub: 'T7', row: 3, col: 3 },
];

const drills = [
  // CB · Licensing (T1)
  { id: 'lic-basis', player: 'cb1', title: 'Why Ham Radio Exists', b: ['Why Ham Radio Exists', 'License Classes and Getting Licensed#0'], q: ['T1A01','T1A02','T1A07','T1C01','T1C02','T1C05'], v: 'UnqzJgzcE3c' },
  { id: 'lic-term', player: 'cb1', title: 'Your License', b: ['License Classes and Getting Licensed#1,2'], q: ['T1A04','T1A05','T1C04','T1C07','T1C08','T1C09','T1C10','T1C11'], v: 'UnqzJgzcE3c' },
  { id: 'lic-bands', player: 'cb1', title: 'Frequencies and Power', b: ['Frequencies and Power'], q: ['T1A06','T1B01','T1B03','T1B04','T1B05','T1B06','T1B07','T1B10','T1B11','T1B12'], v: 'Uf82JZKf208' },
  { id: 'lic-share', player: 'cb1', title: 'Shared Bands and Coordinators', b: ['Interference and Shared Bands'], q: ['T1A08','T1A09','T1B02','T1B08','T1B09'], v: 'Uf82JZKf208' },
  { id: 'lic-where', player: 'cb1', title: 'Borders, Third Parties and Clubs', b: ['Where You Can Operate', 'Third-Party Communications and Club Stations'], q: ['T1C03','T1C06','T1D01','T1F01','T1F07','T1F08','T1F09','T1F10','T1F11'], v: 'UukeI2_ddgs' },
  // CB · On-Air Rules (T1)
  { id: 'air-cant', player: 'cb2', title: "What You Can't Do on the Air", b: ["What You Can and Can't Do on the Air"], q: ['T1A11', ...R('T1D', 2, 10)], v: '4imERNuhd_s' },
  { id: 'air-id', player: 'cb2', title: 'Station Identification', b: ['Station Identification'], q: ['T1A03','T1D11','T1D12', ...R('T1F', 2, 6)], v: 'n49Dy7n5ucg' },
  { id: 'air-control', player: 'cb2', title: 'Control Operators', b: ['Control Operators', 'Control Types', 'Emergencies and Public Service'], q: [...R('T1E', 1, 11), 'T1A10'], v: 'U0eukwu3oWM' },
  // LB · Operating (T2)
  { id: 'op-contact', player: 'lb', title: 'Making Contact', b: ['Making Contact', 'Repeater Offsets'], q: R('T2A', 1, 11), v: 'QuIyrNi-Ah0' },
  { id: 'op-repeater', player: 'lb', title: 'FM Repeaters', b: ['FM Repeater Operations'], q: ['T2B01','T2B02','T2B03','T2B04','T2B05','T2B06','T2B08','T2B09','T2B13'], v: '4DKpV-3ZNDs' },
  { id: 'op-dmr', player: 'lb', title: 'DMR and Q Signals', b: ['DMR Basics', 'Q Signals'], q: ['T2B07','T2B10','T2B11','T2B12','T2B14'], v: 'jTF6kr8Lm58' },
  { id: 'op-nets', player: 'lb', title: 'Nets, Traffic and Emergencies', b: ['Traffic Handling and Emergency Ops', 'Emergencies and Public Service'], q: R('T2C', 1, 12), v: 'gzKrS5WGCqg' },
  // RB · Station (T4)
  { id: 'st-connect', player: 'rb', title: 'Station Connections', b: ['Station Connections'], q: R('T4A', 1, 12), v: 'YGNlrrYuduc' },
  { id: 'st-controls', player: 'rb', title: 'Radio Controls', b: ['Radio Controls', 'DMR Basics'], q: R('T4B', 1, 11), v: 'h5YoGBgS_kA' },
  // CM · Propagation (T3)
  { id: 'prop-waves', player: 'cm1', title: 'Radio Waves', b: ['The Basics You Already Know'], q: R('T3B', 1, 12), v: 'y1SpGaCJA2E' },
  { id: 'prop-quirks', player: 'cm1', title: 'Polarization and Multipath', b: ['The Basics You Already Know#1', 'VHF/UHF Quirks'], q: [...R('T3A', 1, 10), 'T3A12'], v: 'ibXHH8xJCug' },
  { id: 'prop-skip', player: 'cm1', title: 'Beyond Line of Sight', b: ['Propagation Beyond Line of Sight'], q: ['T3A11', ...R('T3C', 1, 11)], v: 'ibXHH8xJCug' },
  // CM · Signals (T8)
  { id: 'sig-modes', player: 'cm2', title: 'FM vs. SSB', b: ['FM vs. SSB'], q: R('T8A', 1, 12), v: 'V2mPcPdDkn0' },
  { id: 'sig-sats', player: 'cm2', title: 'Satellites', b: ['Satellites'], q: R('T8B', 1, 12), v: 'sDxHecdv2Kg' },
  { id: 'sig-activities', player: 'cm2', title: 'Contests, Fox Hunts and Internet Links', b: ['Other Activities'], q: R('T8C', 1, 11), v: null },
  { id: 'sig-digital', player: 'cm2', title: 'Digital Modes', b: ['Digital Modes'], q: R('T8D', 1, 12), v: 'jTF6kr8Lm58' },
  // CM · Antennas (T9)
  { id: 'ant-types', player: 'cm3', title: 'Antenna Types', b: ['Antenna Types'], q: R('T9A', 1, 11), v: 'lz-0RoBXMho' },
  { id: 'ant-feed', player: 'cm3', title: 'Feed Lines and Connectors', b: ['Feed Lines and Connectors', 'Feed Lines and SWR#1,2'], q: R('T9B', 1, 12), v: 'iNxVShYX0Ts' },
  // ST · Electricity (T5)
  { id: 'el-basics', player: 'st', title: 'Voltage, Current, Resistance', b: ['Voltage, Current, and Resistance', 'AC vs. DC'], q: R('T5A', 1, 11), v: 'fdpfcnH3bDQ' },
  { id: 'el-ohm', player: 'st', title: "Ohm's Law", b: ["Ohm's Law"], q: R('T5D', 1, 12), v: 'fdpfcnH3bDQ' },
  { id: 'el-series', player: 'st', title: 'Series and Parallel', b: ['Series and Parallel Circuits'], q: ['T5D13','T5D14'], v: 'fdpfcnH3bDQ' },
  { id: 'el-power', player: 'st', title: 'Power', b: ['Power'], q: R('T5C', 8, 11), v: 'fdpfcnH3bDQ' },
  { id: 'el-prefix', player: 'st', title: 'Metric Prefixes', b: ['Metric Prefixes'], q: [...R('T5B', 1, 8), 'T5B12', 'T5B13'], v: 'a2XGOMOWFjk' },
  { id: 'el-db', player: 'st', title: 'Decibels', b: ['Decibels'], q: ['T5B09','T5B10','T5B11'], v: 'a2XGOMOWFjk' },
  { id: 'el-terms', player: 'st', title: 'Capacitance, Inductance, Impedance', b: ['Other Electrical Terms'], q: [...R('T5C', 1, 7), 'T5C12'], v: 'a2XGOMOWFjk' },
  // LW · Components (T6)
  { id: 'cmp-passive', player: 'lw', title: 'Resistors, Capacitors, Inductors', b: ['Resistors', 'Capacitors', 'Inductors'], q: [...R('T6A', 1, 7), 'T6D08', 'T6D11'], v: 'a2XGOMOWFjk' },
  { id: 'cmp-diode', player: 'lw', title: 'Diodes and LEDs', b: ['Semiconductors#0,1'], q: ['T6B01','T6B02','T6B06','T6B07','T6B09','T6D01','T6D07'], v: 'a2XGOMOWFjk' },
  { id: 'cmp-transistor', player: 'lw', title: 'Transistors and ICs', b: ['Semiconductors#0,2,3'], q: ['T6B03','T6B04','T6B05','T6B08','T6B10','T6B11','T6B12','T6D05','T6D09'], v: 'a2XGOMOWFjk' },
  { id: 'cmp-other', player: 'lw', title: 'Switches, Batteries and Shielding', b: ['Other Components', 'Shielding'], q: ['T6A08','T6A10','T6A11','T6D02','T6D03','T6D04','T6D06'], v: 'RW5W1l54GBg' },
  { id: 'cmp-schem', player: 'lw', title: 'Schematic Diagrams', b: ['Schematic Diagrams#0'], q: ['T6A09', ...R('T6C', 1, 12), 'T6D10'], v: 'a2XGOMOWFjk', figures: ['T1', 'T2', 'T3'] },
  // RW · Circuits (T7)
  { id: 'rx-gear', player: 'rw', title: 'Station Equipment', b: ['Station Equipment'], q: R('T7A', 1, 11), v: 'cJuFQpBh2uU' },
  { id: 'rx-problems', player: 'rw', title: 'Common Problems', b: ['Common Problems'], q: R('T7B', 1, 11), v: 'AquCQ4Rq6l8' },
  { id: 'rx-swr', player: 'rw', title: 'SWR and Dummy Loads', b: ['Feed Lines and SWR', 'Common Problems#2'], q: R('T7C', 1, 11), v: 'iNxVShYX0Ts' },
  { id: 'rx-meters', player: 'rw', title: 'Meters and Soldering', b: ['Test Instruments and Soldering'], q: R('T7D', 1, 11), v: null },
  // GK · Safety (T0)
  { id: 'safe-elec', player: 'gk', title: 'Electrical Safety and Lightning', b: ['Electrical Safety', 'Lightning Protection'], q: R('T0A', 1, 12), v: 'um7i0q-kolg' },
  { id: 'safe-tower', player: 'gk', title: 'Antenna and Tower Safety', b: ['Antenna Safety'], q: R('T0B', 1, 11), v: 'PC7GD58yCqg' },
  { id: 'safe-rf', player: 'gk', title: 'RF Exposure', b: ['RF Exposure Safety'], q: R('T0C', 1, 13), v: '3-tnC6lLmsU' },
];

// --- validate: every pool question in exactly one drill, in its player's section
const byId = Object.fromEntries(pool.map(q => [q.id, q]));
const seen = {};
const pl = Object.fromEntries(players.map(p => [p.id, p]));
for (const d of drills) for (const id of d.q) {
  if (!byId[id]) throw new Error(d.id + ': unknown question ' + id);
  if (seen[id]) throw new Error(id + ' in both ' + seen[id] + ' and ' + d.id);
  if (byId[id].subelement !== pl[d.player].sub) throw new Error(id + ' is not in ' + pl[d.player].sub);
  seen[id] = d.id;
}
const missing = pool.filter(q => !seen[q.id]).map(q => q.id);
if (missing.length) throw new Error('Unassigned: ' + missing.join(' '));

// Short exam facts the Walkthrough text does not spell out; shown under the tactics board.
const FACTS = {
  "lic-basis": ["A space station is an amateur station more than 50 km above the Earth's surface.", "KF1XXX (2 letters, a digit, 3 letters) is a Group D call sign format a Technician can hold."],
  "lic-term": ["You can ask to renew your license up to 90 days before it expires."],
  "op-contact": ["146.520 MHz is the national calling frequency for FM simplex on 2 meters."],
  "st-connect": ["A typical 50-watt mobile FM radio needs a power supply rated about 13.8 volts at 12 amps.", "For digital modes, the computer's line-in connects to the radio's speaker connector."],
  "sig-modes": ["Bandwidths to remember: CW about 150 Hz, SSB voice about 3 kHz, FM voice 10–15 kHz, AM fast-scan TV about 6 MHz."],
  "safe-tower": ["Keep an antenna far enough from power lines that if it falls, no part can come within 10 feet of the wires."],
  "safe-rf": ["The lowest maximum permissible exposure limits are in the 30–300 MHz range, which includes the 50 MHz band.", "Halve the duty cycle (100% to 50%) and the allowed power density doubles: a factor of 2."],
  "safe-elec": ["Install the lightning arrester on a grounded panel near where the feed lines enter the building."],
};
for (const k of Object.keys(FACTS)) if (!drills.some(d => d.id === k)) throw new Error("FACTS: no drill " + k);

const out = {
  players,
  drills: drills.map((d, i) => ({
    id: d.id, player: d.player, order: i + 1, title: d.title,
    briefing: brief(d.b), questions: d.q, video: V(d.v), ...(d.figures ? { figures: d.figures } : {}), ...(FACTS[d.id] ? { facts: FACTS[d.id] } : {}),
  })),
};
fs.writeFileSync('data/drills.json', JSON.stringify(out, null, 1));
// write the drill id back onto each question (the "mission" field of the original spec)
for (const q of pool) { delete q.mission; q.drill = seen[q.id]; }
fs.writeFileSync('data/pool.json', JSON.stringify(pool, null, 1));
console.log(drills.length + ' drills, ' + Object.keys(seen).length + ' questions assigned');
for (const p of players) console.log(p.pos, p.name.padEnd(13), drills.filter(d => d.player === p.id).reduce((n, d) => n + d.q.length, 0));
