/* Technician Cup / General Cup — ham radio exam trainer with a football frame.
   One engine for both: /study/ is the Technician Cup, /study/general/ sets window.CUP_CONFIG
   before loading this file. Each page has its own data/pool.json and data/drills.json (11 players).
   Progress lives in localStorage, one profile per name, so several kids can share a device. */
'use strict';
const APP_JS = document.currentScript && document.currentScript.src; // for the new-version check
const CUP = Object.assign({
  id: 'tech', name: 'Technician', prefix: 'tcup.', sw: 'sw.js',
  exam: { T1: 6, T2: 3, T3: 3, T4: 2, T5: 4, T6: 4, T7: 4, T8: 4, T9: 2, T0: 3 }, // questions per section; 35 in all
  pool: '2026–2030 FCC Technician pool',
  film: { label: 'KE0OG video at 1.5×', who: 'KE0OG',
    credit: 'Dave Casler, KE0OG: Technician license course. Starts at 1.5× speed; change it in the player\'s settings. The videos were made for the 2022–2026 pool, so a few details differ: the tactics board and questions here are the 2026–2030 versions.' },
  intro: null,       // { video, title, mins }: offered on the first screens
  playerFilm: false, // a film button on each player's page (one video per section)
}, window.CUP_CONFIG || {});
const figSrc = f => 'img/figure-' + f + (f.includes('.') ? '' : '.jpg');

// ---------- teams ----------
// [code, name, flag (ISO or gb-xxx), kit colour, kit trim]
const TEAMS = [
  ['ARG','Argentina','AR','#75aadb','#ffffff'], ['BRA','Brazil','BR','#ffdf00','#009b3a'], ['FRA','France','FR','#1d3c8f','#ffffff'],
  ['ENG','England','gb-eng','#ffffff','#cf081f'], ['ESP','Spain','ES','#c60b1e','#ffc400'], ['GER','Germany','DE','#ffffff','#111111'],
  ['POR','Portugal','PT','#c8102e','#046a38'], ['NED','Netherlands','NL','#f36c21','#ffffff'], ['BEL','Belgium','BE','#d0101d','#f5d000'],
  ['ITA','Italy','IT','#0b5fb4','#ffffff'], ['CRO','Croatia','HR','#e30613','#ffffff'], ['URU','Uruguay','UY','#5eb6e4','#111111'],
  ['USA','United States','US','#1f2a44','#ffffff'], ['MEX','Mexico','MX','#006847','#ffffff'], ['CAN','Canada','CA','#d80621','#ffffff'],
  ['JPN','Japan','JP','#0b2a7a','#ffffff'], ['KOR','South Korea','KR','#e4002b','#111111'], ['MAR','Morocco','MA','#c1272d','#00a651'],
  ['SEN','Senegal','SN','#00853f','#fdef42'], ['COL','Colombia','CO','#fcd116','#003893'], ['SUI','Switzerland','CH','#d52b1e','#ffffff'],
  ['DEN','Denmark','DK','#c8102e','#ffffff'], ['AUS','Australia','AU','#ffcd00','#00843d'], ['POL','Poland','PL','#ffffff','#dc143c'],
  ['NOR','Norway','NO','#ba0c2f','#ffffff'], ['SWE','Sweden','SE','#fecc02','#006aa7'], ['SCO','Scotland','gb-sct','#0b2d6b','#ffffff'],
  ['WAL','Wales','gb-wls','#c8102e','#ffffff'], ['IRL','Ireland','IE','#169b62','#ffffff'], ['ECU','Ecuador','EC','#ffd100','#034ea2'],
  ['NGA','Nigeria','NG','#008751','#ffffff'], ['GHA','Ghana','GH','#ffffff','#111111'], ['EGY','Egypt','EG','#ce1126','#ffffff'],
  ['CMR','Cameroon','CM','#007a5e','#fcd116'], ['CIV',"Côte d'Ivoire",'CI','#f77f00','#ffffff'], ['ALG','Algeria','DZ','#ffffff','#006633'],
  ['TUN','Tunisia','TN','#e70013','#ffffff'], ['KSA','Saudi Arabia','SA','#006c35','#ffffff'], ['IRN','Iran','IR','#ffffff','#da0000'],
  ['QAT','Qatar','QA','#8a1538','#ffffff'], ['AUT','Austria','AT','#ed2939','#ffffff'], ['TUR','Türkiye','TR','#e30a17','#ffffff'],
  ['UKR','Ukraine','UA','#ffd500','#005bbb'], ['SRB','Serbia','RS','#c6363c','#ffffff'], ['CZE','Czechia','CZ','#d7141a','#ffffff'],
  ['CHI','Chile','CL','#d52b1e','#ffffff'], ['PER','Peru','PE','#ffffff','#d91023'], ['PAR','Paraguay','PY','#d52b1e','#ffffff'],
  ['JAM','Jamaica','JM','#fed100','#009b3a'], ['CRC','Costa Rica','CR','#ce1126','#ffffff'], ['PAN','Panama','PA','#da121a','#ffffff'],
  ['NZL','New Zealand','NZ','#ffffff','#111111'],
].map(([code, name, flag, kit, trim]) => ({ code, name, flag, kit, trim }));
const STRONG = ['ARG','BRA','FRA','ENG','ESP','GER','POR','NED','BEL','ITA','CRO','URU'];
const teamBy = c => TEAMS.find(t => t.code === c);
function flagEmoji(f) {
  if (f.startsWith('gb-')) { // England / Scotland / Wales tag sequences
    const tag = 'gb' + f.slice(3);
    return '\u{1F3F4}' + [...tag].map(c => String.fromCodePoint(0xE0000 + c.charCodeAt(0))).join('') + '\u{E007F}';
  }
  return [...f.toUpperCase()].map(c => String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 65)).join('');
}
function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
function accentFor(t) {
  const ok = c => { const l = lum(c); return l > 0.18 && l < 0.92; };
  return ok(t.kit) ? t.kit : ok(t.trim) ? t.trim : '#f2b632';
}

// ---------- exam rules ----------
const EXAM = CUP.exam;
const PASS = 26;
const STAGES = [
  { id: 'G1', name: 'Group match 1', short: 'G1' }, { id: 'G2', name: 'Group match 2', short: 'G2' }, { id: 'G3', name: 'Group match 3', short: 'G3' },
  { id: 'R32', name: 'Round of 32', short: 'R32', pens: 3 }, { id: 'R16', name: 'Round of 16', short: 'R16', pens: 3, scout: true },
  { id: 'QF', name: 'Quarter-final', short: 'QF', pens: 4, scout: true }, { id: 'SF', name: 'Semi-final', short: 'SF', pens: 4, scout: true },
  { id: 'F', name: 'The Final', short: 'FINAL' },
];
const FINISH = { G3: 'Group stage', R32: 'Round of 32', R16: 'Round of 16', QF: 'Quarter-finals', SF: 'Semi-finals', F: 'Runners-up' };

// ---------- data ----------
const D = {};
async function loadData() {
  const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ': ' + r.status); return r.json(); };
  const [pool, dr] = await Promise.all([get('data/pool.json'), get('data/drills.json')]);
  D.pool = pool; D.q = Object.fromEntries(pool.map(q => [q.id, q]));
  D.players = dr.players; D.P = Object.fromEntries(dr.players.map(p => [p.id, p]));
  D.drills = dr.drills; D.drill = Object.fromEntries(dr.drills.map(d => [d.id, d]));
  D.qPlayer = {}; D.qDrill = {};
  for (const d of dr.drills) for (const id of d.questions) { D.qDrill[id] = d.id; D.qPlayer[id] = d.player; }
  D.playerQs = id => D.drills.filter(d => d.player === id).flatMap(d => d.questions);
}

// ---------- storage ----------
const LS = {
  get(k, def) { try { const v = localStorage.getItem(CUP.prefix + k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v) { try { localStorage.setItem(CUP.prefix + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(CUP.prefix + k); } catch {} },
};
let U = null; // current profile
const Cloud = window.Cloud || { enabled: false };
let cloudDown = false;   // Firebase couldn't load (offline): behave local-only
let syncReady = false;   // true once this session has merged the cloud copy
const useCloud = () => Cloud.enabled && !cloudDown;
function profiles() { return LS.get('profiles', []); }
function blank(name) { const now = Date.now(); return { name, team: null, q: {}, days: {}, quals: {}, cup: null, cabinet: [], friendlies: [], dropped: [], created: now, epoch: 0 }; }
function save() {
  if (!U) return;
  U.updated = Date.now();
  LS.set('p.' + U.name, U);
  if (U.uid && useCloud() && Cloud.user && Cloud.user.uid === U.uid) { if (syncReady) Cloud.push(U, summary()); else trySync(); }
}
function openProfile(name, uid) {
  U = LS.get('p.' + name, null) || blank(name);
  U.epoch = U.epoch || 0; U.friendlies = U.friendlies || []; U.dropped = U.dropped || []; U.days = U.days || {};
  if (uid) U.uid = uid;
  const list = profiles(); if (!list.includes(name)) { list.push(name); LS.set('profiles', list); }
  LS.set('last', name); LS.set('p.' + name, U); applyTheme();
}
const merge = window.mergeProgress; // merge.js
let syncing = null, syncUid = null;
function trySync() { // pull the cloud copy, merge it in, then push the result
  if (!U || !U.uid) return Promise.resolve();
  if (syncing && syncUid === U.uid) return syncing;
  const uid = syncUid = U.uid;
  const p = syncing = Cloud.pull(uid).then(cloud => {
    if (!U || U.uid !== uid) return; // someone else signed in meanwhile: this copy isn't theirs
    const name = U.name;
    U = merge(U, cloud); U.name = name; U.uid = uid; U.days = U.days || {};
    syncReady = true; LS.set('p.' + U.name, U); applyTheme();
    Cloud.push(U, summary());
  }).catch(e => console.warn('sync: pull failed', e)).finally(() => { if (syncing === p) syncing = null; });
  return p;
}
async function enterAs(name, uid) { // after sign-in: adopt any local copy with the same name, then sync
  const list = profiles();
  const local = list.find(n => Cloud.slug(n) === Cloud.slug(name));
  if (local && local !== name) {
    const p = LS.get('p.' + local, null); LS.del('p.' + local);
    if (p) { p.name = name; LS.set('p.' + name, p); }
    LS.set('profiles', list.map(n => n === local ? name : n));
  }
  openProfile(name, uid);
  syncReady = false;
  await trySync();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && U && U.uid && useCloud()) trySync(); });
function summary() { // the public scoreboard row
  const order = ['Champions', 'Runners-up', 'Semi-finals', 'Quarter-finals', 'Round of 16', 'Round of 32', 'Group stage'];
  const cab = U.cabinet || [], fr = U.friendlies || [];
  const wk = Date.now() - 7 * DAY, recent = Object.entries(U.q).filter(([, s]) => (s.t || 0) > wk);
  return {
    // answers in the last 7 days; the day counter only began 2026-12-15, so never report fewer than the distinct questions answered this week
    week: Math.max(recent.length, Object.entries(U.days || {}).filter(([d]) => d >= dayKey(wk)).reduce((n, [, c]) => n + c, 0)),
    weekMastered: recent.filter(([, s]) => s.last === 1).length, streak: dayStreak(), ready: examReady(),
    name: U.name, team: U.team || null, ovr: teamOvr(), mastered: countM(D.pool.map(q => q.id)),
    drills: D.drills.filter(d => countM(d.questions) === d.questions.length).length, quals: qualsWon(),
    ratings: Object.fromEntries(D.players.map(p => [p.id, rating(p.id)])),
    cup: U.cup ? { stage: STAGES[U.cup.stage].name, pts: U.cup.pts,
      results: U.cup.results.map((r, i) => r && { s: STAGES[i].short, opp: r.opp, score: r.score, res: r.res, pens: r.pens || null }).filter(Boolean) } : null,
    cupsWon: cab.filter(e => e.won).length,
    best: cab.map(e => e.finish).sort((x, y) => order.indexOf(x) - order.indexOf(y))[0] || null,
    cabinet: cab.slice(0, 10).map(e => ({ finish: e.finish, date: e.date, team: e.team,
      semi: (e.results[6] || {}).score || null, final: (e.results[7] || {}).score || null, boot: e.boot ? e.boot.name + ' (' + e.boot.n + ')' : null })),
    lastFriendly: fr[0] ? fr[0].score : null, bestFriendly: fr.length ? Math.max(...fr.map(f => f.score)) : null, friendlies: fr.length,
  };
}
function applyTheme() {
  const t = U && U.team && teamBy(U.team);
  const r = document.documentElement.style;
  r.setProperty('--accent', t ? accentFor(t) : '#f2b632');
  r.setProperty('--kit', t ? t.kit : '#ffffff'); r.setProperty('--kit2', t ? (lum(t.kit) > 0.6 ? '#111' : '#fff') : '#111');
}

// ---------- progress helpers ----------
const DAY = 864e5;
const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
// s = how many separate sittings (12 h+ apart) in a row this question was right; it sets when it comes back for review
function rec(id, ok) {
  const s = U.q[id] || { r: 0, w: 0 }, now = Date.now();
  if (!ok) s.s = 0;
  else if (s.last === 1 && now - (s.t || 0) < DAY / 2) s.s = Math.max(1, s.s || 1); // same sitting: no extra credit
  else s.s = (s.last === 1 ? (s.s || 1) : 0) + 1;
  ok ? s.r++ : s.w++; s.last = ok ? 1 : 0; s.t = now; U.q[id] = s;
  const k = dayKey(now); U.days[k] = (U.days[k] || 0) + 1;
  const old = dayKey(now - 60 * DAY); for (const d of Object.keys(U.days)) if (d < old) delete U.days[d];
}
const mastered = id => U.q[id] && U.q[id].last === 1;
const REVIEW = [0, 2, 7, 21]; // days until a mastered question comes back, by streak
const due = id => { const s = U.q[id]; return !!s && s.last === 1 && Date.now() - (s.t || 0) > REVIEW[Math.min(s.s || 1, 3)] * DAY; };
const dueAll = () => D.pool.map(q => q.id).filter(due);
function dayStreak() { // days in a row (ending today or yesterday) with 15+ answers
  let n = 0, t = Date.now();
  if ((U.days[dayKey(t)] || 0) < 15) t -= DAY;
  while ((U.days[dayKey(t)] || 0) >= 15) { n++; t -= DAY; }
  return n;
}
const READY_SCORE = 30; // the Walkthrough's 85% target
const examReady = () => { const f = (U.friendlies || []).slice(0, 3); return f.length === 3 && f.every(x => x.score >= READY_SCORE); };
const missed = id => U.q[id] && U.q[id].last === 0;
const countM = ids => ids.filter(mastered).length;
function rating(pid) { const qs = D.playerQs(pid); return Math.round(100 * countM(qs) / qs.length); } // % of that section mastered
const QUAL_MIN = 60, FINAL_MIN = 75;
const canQual = pid => U.quals[pid] || rating(pid) >= QUAL_MIN;
const notReady = () => D.players.filter(p => rating(p.id) < FINAL_MIN);
const teamOvr = () => Math.round(D.players.reduce((s, p) => s + rating(p.id), 0) / D.players.length);
const rclass = r => r >= 90 ? 'r4' : r >= 75 ? 'r3' : r >= 60 ? 'r2' : 'r1';
const pname = pid => D.P[pid].name;
const missedAll = () => D.pool.map(q => q.id).filter(missed);
const qualsWon = () => D.players.filter(p => U.quals[p.id]).length;

// ---------- utils ----------
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const go = h => { if (location.hash === h) route(); else location.hash = h; };
const redirect = h => { history.replaceState(null, '', h); route(); }; // no extra history entry, so Back can't loop
const int = v => { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : 0; }; // for numbers from other players' rows
function md(text) {
  return text.split(/\n{2,}/).map(p => {
    const t = esc(p.trim());
    if (/^\*\*[^*]+\*\*$/.test(t) && t === t.toUpperCase()) return '<h4>' + t.slice(2, -2) + '</h4>';
    return '<p>' + t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\n/g, '<br>') + '</p>';
  }).join('');
}
function shirt(num, colour, trim) {
  return `<div class="shirt"><svg viewBox="0 0 54 50"><path d="M17 2 L6 7 L1 19 L9 23 L12 18 L12 48 L42 48 L42 18 L45 23 L53 19 L48 7 L37 2 Q27 9 17 2Z" fill="${colour}" stroke="${trim}" stroke-width="2"/></svg><span>${num}</span></div>`;
}
let HOLD = false; // a question or result is on screen: background syncs must not redraw it
const view = html => { $('#app').innerHTML = html; window.scrollTo(0, 0); HOLD = false; };

function syncLabel() { // shown at the top right: is this player's progress safe in the cloud?
  if (Cloud.enabled && cloudDown) return ' · Offline: saved on this device';
  if (!useCloud() || !U || !U.uid) return '';
  if (!syncReady) return ' · Connecting…';
  return { saved: ' · ✓ Saved', pending: ' · Saving…', error: ' · ⚠ Offline, will retry' }[Cloud.status] || '';
}
window.addEventListener('cloudstatus', () => { const el = $('#sync'); if (el) el.textContent = syncLabel(); });
function topbar(title, back) {
  const t = teamBy(U.team);
  const m = countM(D.pool.map(q => q.id));
  return `<div class="top"><div class="top-row">
    ${back ? `<button class="back" onclick="history.length > 1 ? history.back() : go('#/home')" aria-label="Back">‹</button>` : `<span style="font-size:26px">${flagEmoji(t.flag)}</span>`}
    <div class="title">${esc(title)}</div>
    <div class="ovr">OVR <b class="num">${teamOvr()}</b></div>
    <button class="menu-btn" onclick="toggleMenu(event)" aria-label="Menu">☰</button></div>
    <div class="bar"><i style="width:${(m / D.pool.length * 100).toFixed(1)}%"></i></div>
    <div class="barlabel"><span>${m} / ${D.pool.length} questions mastered</span><span>${esc(U.name)} · ${t.code}<span id="sync" class="sync">${syncLabel()}</span></span></div>
  </div>`;
}
window.toggleMenu = e => {
  e.stopPropagation();
  const old = $('.menu'); if (old) { old.remove(); return; }
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = `<button onclick="go('#/home')">Squad</button><button onclick="go('#/cabinet')">Trophy cabinet</button>
    <button onclick="go('#/team')">Change nation</button>${useCloud() ? `<button onclick="go('#/board')">Scoreboard</button><button onclick="signOutNow()">Sign out</button>` : `<button onclick="go('#/who')">Switch player</button>`}
    ${useCloud() && U.uid ? `<button onclick="changePinNow()">Change my PIN</button>` : ''}
    ${LS.get('backup.' + U.name, null) ? `<button onclick="restoreBackup()">Undo my last reset</button>` : ''}
    ${!U.uid || syncReady ? `<button class="danger" onclick="resetProfile()">Reset my progress</button>` : ''}
    ${useCloud() && U.uid && syncReady ? `<button class="danger" onclick="deleteMeNow()">Delete my player</button>` : ''}`;
  $('.top').appendChild(m);
  setTimeout(() => document.addEventListener('click', () => m.remove(), { once: true }));
};
// Reset wins on every device, so it asks for the name typed out and keeps a copy to undo it.
window.resetProfile = () => {
  const typed = prompt('This wipes ALL progress for ' + U.name + ' on every device.\nType your name to confirm:');
  if (typed == null || typed.trim().toLowerCase() !== U.name.trim().toLowerCase()) { if (typed != null) alert('Name didn\'t match. Nothing was reset.'); return; }
  const old = U; LS.set('backup.' + old.name, old);
  if (old.uid && useCloud()) Cloud.backup(old.uid, old).catch(() => {});
  const { name, team, uid } = old; U = { ...blank(name), team, uid, epoch: Date.now() }; syncReady = !!uid; LS.del('live.' + name);
  LS.set('p.' + name, U); save(); go('#/home');
};
window.restoreBackup = () => {
  const b = LS.get('backup.' + U.name, null); if (!b) return;
  if (!confirm('Bring back the progress from before your last reset? What you did since then will be replaced.')) return;
  U = { ...b, name: U.name, uid: U.uid, epoch: Date.now() }; LS.del('backup.' + U.name); // newer epoch: wins on every device
  LS.set('p.' + U.name, U); save(); go('#/home');
};
window.changePinNow = async () => {
  const old = prompt('Your current PIN:'); if (old == null) return;
  const pin = prompt('New 4-digit PIN:'); if (pin == null) return;
  if (!/^\d{4}$/.test(pin.trim())) return alert('A PIN is 4 numbers.');
  const r = await Cloud.changePin(U.name, old.trim(), pin.trim());
  alert(r.ok ? 'PIN changed. Use the new one next time you sign in (it works in both cups).' : r.msg);
};
window.deleteMeNow = async () => {
  if (!confirm(CUP.id === 'tech'
    ? 'Delete ' + U.name + ' for good? This removes your squads from both scoreboards and erases your Technician and General Cup progress on every device.'
    : 'Delete your General Cup progress? This removes your squad from the General scoreboard on every device. Your Technician Cup player stays.')) return;
  const pin = prompt('Type your PIN to delete ' + U.name + ':'); if (pin == null) return;
  const r = await Cloud.deleteMe(U.name, pin.trim());
  if (!r.ok) return alert(r.msg);
  forgetLocal(U.name); U = null; syncReady = false; S = null;
  alert('Deleted.'); go('#/who');
};
function forgetLocal(name) { // remove a player from this device's list
  LS.del('p.' + name); LS.del('live.' + name); LS.del('backup.' + name); LS.del('filmed.' + name);
  LS.set('profiles', profiles().filter(n => n !== name));
  if (LS.get('last', null) === name) LS.del('last');
}

// ---------- screens ----------
function scrWho() {
  if (!useCloud()) return scrWhoLocal();
  const list = profiles();
  view(`<div class="hero"><h1>${CUP.name}<br><span>Cup</span></h1><p>Pick a nation. Train your squad.<br>Pass the ${CUP.id === 'tech' ? 'ham radio' : CUP.name} exam. Lift the Cup.</p></div>
    ${list.length ? `<div class="sect">Played on this device</div><div class="profiles">${list.map(n => {
      const p = LS.get('p.' + n, {}); const t = p.team && teamBy(p.team);
      return `<div class="prow"><button onclick="fillName(${esc(JSON.stringify(n))})"><span class="flag">${t ? flagEmoji(t.flag) : '⚽'}</span><span><b>${esc(n)}</b><br><span class="small muted">${t ? t.name : 'No nation yet'}</span></span></button>
        <button class="x" aria-label="Remove from this device" onclick="forgetName(${esc(JSON.stringify(n))})">✕</button></div>`;
    }).join('')}</div>` : ''}
    <div class="sect">Sign in</div>
    <form onsubmit="event.preventDefault();doAuth('in')">
      <input class="input" id="nm" maxlength="20" placeholder="First name" autocomplete="off" autocapitalize="words">
      <div style="height:10px"></div>
      <input class="input" id="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="4-digit PIN" autocomplete="off">
      <p id="err" class="small" style="color:var(--red);min-height:20px;margin:8px 0"></p>
      <div class="row"><button class="btn primary" id="bin" type="submit">Sign in</button><button class="btn" id="bup" type="button" onclick="doAuth('up')">New player</button></div>
    </form>
    <p class="small muted" style="text-align:center;margin-top:24px">Use the same name and PIN on any phone, tablet or laptop to pick up where you left off.<br>Forgot your PIN? Ask Jeremy to reset it.</p>
    <p class="small muted" style="text-align:center">Questions: ${CUP.pool} (NCVEC, public domain).</p>`);
}
window.fillName = n => { $('#nm').value = n; $('#pin').focus(); };
window.forgetName = n => { // only this device's list; the player's cloud progress stays
  if (!confirm('Remove ' + n + ' from this device? Their progress stays safe in the cloud: sign in again any time.')) return;
  forgetLocal(n); scrWho();
};
window.doAuth = async mode => {
  const name = $('#nm').value.trim(), pin = $('#pin').value.trim(), err = $('#err');
  if (!Cloud.slug(name)) return err.textContent = 'Type your first name.';
  if (!/^\d{4}$/.test(pin)) return err.textContent = 'Your PIN is 4 numbers.';
  if (mode === 'up' && !confirm('Create a new player called "' + name + '" with PIN ' + pin + '? Remember the PIN.')) return;
  $('#bin').disabled = $('#bup').disabled = true; err.textContent = mode === 'up' ? 'Creating…' : 'Signing in…';
  const r = mode === 'up' ? await Cloud.signUp(name, pin) : await Cloud.signIn(name, pin);
  if (!r.ok) { err.textContent = r.msg; $('#bin').disabled = $('#bup').disabled = false; return; }
  await enterAs(Cloud.user.displayName || name, Cloud.user.uid);
  if (LS.get('live.' + U.name, null)) return resumeLive();
  go(U.team ? '#/home' : '#/team');
};
window.signOutNow = async () => {
  const m = $('.menu'); if (m) m.remove();
  await Cloud.signOut(); U = null; S = null; syncReady = false; LS.del('last'); go('#/who');
};
function scrWhoLocal() {
  const list = profiles();
  view(`<div class="hero"><h1>${CUP.name}<br><span>Cup</span></h1><p>Pick a nation. Train your squad.<br>Pass the ${CUP.id === 'tech' ? 'ham radio' : CUP.name} exam. Lift the Cup.</p></div>
    ${list.length ? `<div class="sect">Who's playing?</div><div class="profiles">${list.map(n => {
      const p = LS.get('p.' + n, {}); const t = p.team && teamBy(p.team);
      return `<button onclick="pickProfile(${esc(JSON.stringify(n))})"><span class="flag">${t ? flagEmoji(t.flag) : '⚽'}</span><span><b>${esc(n)}</b><br><span class="small muted">${t ? t.name : 'No nation yet'}</span></span></button>`;
    }).join('')}</div>` : ''}
    <div class="sect">${list.length ? 'New player' : 'Your name'}</div>
    <form onsubmit="newProfile(event)"><input class="input" id="nm" maxlength="20" placeholder="First name" autocomplete="off"><div style="height:10px"></div><button class="btn primary">Sign</button></form>
    <p class="small muted" style="text-align:center;margin-top:30px">Questions: ${CUP.pool} (NCVEC, public domain).<br>Progress is saved on this device only${cloudDown ? ' (offline right now)' : ''}.</p>`);
}
window.pickProfile = n => { openProfile(n); go(U.team ? '#/home' : '#/team'); };
window.newProfile = e => { e.preventDefault(); const n = $('#nm').value.trim(); if (!n) return; openProfile(n); go(U.team ? '#/home' : '#/team'); };

function scrTeam() {
  view(`<div class="hero" style="padding:5vh 0 16px"><h1 style="font-size:40px">Pick your<br><span>nation</span></h1><p>This is the team you'll take to the Cup.</p></div>
  <div class="teams">${TEAMS.map(t => `<button onclick="pickTeam('${t.code}')"><span class="flag">${flagEmoji(t.flag)}</span><span class="kit" style="background:linear-gradient(90deg,${t.kit} 60%,${t.trim} 60%)"></span><b>${t.name}</b></button>`).join('')}</div>`);
}
window.pickTeam = c => { U.team = c; save(); applyTheme(); go('#/home'); };

function scrHome() {
  const cup = U.cup, qw = qualsWon(), miss = missedAll().length;
  const rows = [3, 2, 1, 0];
  let cells = '';
  for (const r of rows) for (let c = 0; c < 5; c++) {
    const p = D.players.find(p => p.row === r && p.col === c);
    if (!p) { cells += '<div></div>'; continue; }
    const rt = rating(p.id);
    cells += `<button class="pc" onclick="go('#/player/${p.id}')">${U.quals[p.id] ? '<span class="qb" title="Qualifier won">Q</span>' : ''}
      ${shirt(p.num, p.id === 'gk' ? '#ff7a2f' : 'var(--kit)', 'var(--accent)')}<span class="nm">${esc(pname(p.id))}</span><span class="rt ${rclass(rt)}">${p.pos} ${rt}%</span></button>`;
  }
  const NP = D.players.length, dueN = dueAll().length, live = LS.get('live.' + U.name, null), nx = nextUp();
  const cupBtn = qw < NP
    ? `<button class="btn" disabled>The Cup 🔒<small>Win all ${NP} qualifiers to enter (${qw}/${NP})</small></button>`
    : `<button class="btn gold" onclick="go('#/cup')">${cup ? 'The Cup — ' + STAGES[cup.stage].name : 'Enter the Cup'}<small>${cup ? 'Tournament in progress' : `Groups → knockouts → the Final (needs every player at ${FINAL_MIN}%)`}</small></button>`;
  view(topbar('Squad') + `
    ${live ? `<button class="btn gold" style="margin-bottom:10px" onclick="resumeLive()">Resume: ${esc(live.title || 'match')}<small>Pick up where you left off</small></button>` : ''}
    ${examReady() ? `<div class="card ready"><b>✅ Exam-ready.</b> Your last 3 practice exams were all ${READY_SCORE}/35 or better. Time to book the real one.</div>` : ''}
    ${CUP.intro && answered(D.pool.map(q => q.id)) < 30 ? `<button class="btn" style="margin-bottom:10px" onclick="go('#/film/intro')">New here? ${esc(CUP.intro.title)}<small>${CUP.intro.mins}-minute video · optional</small></button>` : ''}
    <div class="pitch">${cells}</div>
    <p class="small muted" style="margin:8px 2px 0">Each player is one section of the exam; the % is how much of it you've mastered. At ${QUAL_MIN}% a player can play their qualifier. <span class="qb inline">Q</span> = qualifier won.</p>
    ${nx ? `<button class="btn primary" style="margin-top:14px" onclick="${nx.go}">Next up: ${esc(nx.label)}<small>${esc(nx.why)}</small></button>` : ''}
    <div class="sect">Matchday</div>
    <button class="btn ${nx ? '' : 'primary'}" onclick="go('#/quals')">Qualifiers<small>${qw}/${NP} won · ${D.players.filter(p => canQual(p.id)).length}/${NP} unlocked</small></button>
    ${cupBtn}
    <div class="row" style="margin-top:10px">
      <button class="btn" ${miss ? '' : 'disabled'} onclick="startSet('pens')">Penalty shots<small>${miss} missed question${miss === 1 ? '' : 's'}</small></button>
      <button class="btn" ${dueN ? '' : 'disabled'} onclick="startSet('warm')">Warm-up<small>${dueN ? dueN + ' due for review' : 'Nothing due yet'}</small></button>
    </div>
    <button class="btn" style="margin-top:10px" onclick="startFriendly()">Friendly<small>35-question practice exam${(U.friendlies || []).length ? ' · last ' + U.friendlies[0].score + '/35' : ''}</small></button>
    ${useCloud() ? `<button class="btn" style="margin-top:10px" onclick="go('#/board')">Scoreboard<small>See how everyone's squad is doing</small></button>` : ''}
    <div class="sect">Training ground</div>
    <button class="btn" onclick="go('#/train')">All drills<small>${D.drills.filter(d => countM(d.questions) === d.questions.length).length}/${D.drills.length} drills mastered</small></button>`);
}
function nextUp() { // one obvious thing to do next
  const dueN = dueAll().length;
  if (dueN >= 5) return { label: 'Warm-up', why: dueN + ' mastered questions are due for review', go: "startSet('warm')" };
  const open = D.players.find(p => canQual(p.id) && !U.quals[p.id]);
  if (open) return { label: 'Qualifier · ' + pname(open.id), why: pname(open.id) + ' is at ' + rating(open.id) + '%: ready to qualify', go: `startQualifier('${open.id}')` };
  const weak = D.players.slice().sort((a, b) => rating(a.id) - rating(b.id))[0];
  const d = D.drills.find(d => d.player === weak.id && countM(d.questions) < d.questions.length);
  // a player who has seen plenty of questions but is still under the qualifier mark: suggest their section video (once)
  const filmed = LS.get('filmed.' + U.name, []);
  const stuck = CUP.playerFilm && D.players.find(p => !filmed.includes(p.id) && rating(p.id) < QUAL_MIN && answered(D.playerQs(p.id)) >= 20);
  const fd = stuck && D.drills.find(x => x.player === stuck.id && x.video);
  if (fd) return { label: 'Film session · ' + pname(stuck.id), why: pname(stuck.id) + ' is stuck at ' + rating(stuck.id) + '%: the section video may help', go: `go('#/film/${fd.id}')` };
  if (d && rating(weak.id) < FINAL_MIN) return { label: d.title, why: 'Weakest player: ' + pname(weak.id) + ' (' + rating(weak.id) + '%)', go: `go('#/drill/${d.id}')` };
  if (qualsWon() === D.players.length) return { label: U.cup ? 'The Cup: ' + STAGES[U.cup.stage].name : 'Enter the Cup', why: 'Your squad is ready', go: "go('#/cup')" };
  return d ? { label: d.title, why: 'Weakest player: ' + pname(weak.id) + ' (' + rating(weak.id) + '%)', go: `go('#/drill/${d.id}')` } : null;
}

function scrTrain() {
  view(topbar('Training ground', true) + D.players.map(p => `<div class="sect">${p.pos} · ${esc(pname(p.id))} <span class="muted">(${p.sub})</span></div>
    <div class="list">${drillList(p.id)}</div>`).join(''));
}
function drillList(pid) {
  return D.drills.filter(d => d.player === pid).map(d => {
    const m = countM(d.questions), n = d.questions.length, done = m === n;
    return `<button class="li ${done ? 'done' : ''}" onclick="go('#/drill/${d.id}')"><span class="ico">${done ? '✓' : '◆'}</span>
      <span class="grow"><span class="t">${esc(d.title)}</span><div class="mini"><i style="width:${m / n * 100}%"></i></div></span><span class="s num">${m}/${n}</span></button>`;
  }).join('');
}

function scrPlayer(pid) {
  const p = D.P[pid]; if (!p) return go('#/home');
  const qs = D.playerQs(pid), rt = rating(pid);
  view(topbar(p.pos + ' · ' + pname(pid), true) + `
    <div class="card" style="display:flex;gap:16px;align-items:center">
      ${shirt(p.num, pid === 'gk' ? '#ff7a2f' : 'var(--kit)', 'var(--accent)')}
      <div style="flex:1"><div class="head" style="font-size:22px">${esc(pname(pid))}</div>
      <div class="small muted">${p.pos} · Exam section ${p.sub} · ${countM(qs)}/${qs.length} mastered</div></div>
      <div class="rt ${rclass(rt)} head" style="font-size:30px">${rt}%</div>
    </div>
    ${playerFilmHtml(pid)}
    <div class="sect">Drills</div><div class="list">${drillList(pid)}</div>
    <div class="sect">Qualifier</div>
    ${U.quals[pid] ? `<p class="small muted">Qualifier won. You can replay it any time.</p>` : canQual(pid) ? `<p class="small muted">10 questions from ${esc(pname(pid))}'s section. Win it to count toward the Cup.</p>` : `<p class="small muted">Train ${esc(pname(pid))} to ${QUAL_MIN}% to unlock the qualifier (now ${rt}%).</p>`}
    <button class="btn primary" ${canQual(pid) ? '' : 'disabled'} onclick="startQualifier('${pid}')">${canQual(pid) ? 'Play qualifier' : 'Qualifier locked 🔒'}</button>`);
}

const answered = ids => ids.filter(id => U.q[id]).length;
function playerFilmHtml(pid) {
  const d = CUP.playerFilm && D.drills.find(x => x.player === pid && x.video); if (!d) return '';
  const qs = D.playerQs(pid), stuck = rating(pid) < QUAL_MIN && answered(qs) >= Math.min(20, qs.length / 2);
  return stuck ? `<div class="card small"><b>Coach:</b> ${esc(pname(pid))} is stuck at ${rating(pid)}%. The film covers this whole section: watch it, then drill again.</div>
      <button class="btn primary" onclick="go('#/film/${d.id}')">Film session · ${D.P[pid].sub}<small>${CUP.film.label}</small></button>`
    : `<button class="btn" onclick="go('#/film/${d.id}')">Film session · ${D.P[pid].sub}<small>${CUP.film.label}</small></button>`;
}
function scrQuals() {
  view(topbar('Qualifiers', true) + `<p class="small muted">One qualifier per player, 10 questions each. A player's qualifier unlocks at ${QUAL_MIN}% mastered. Win all 11 to reach the Cup. A draw goes to penalties.</p>
    <div class="list">${D.players.map(p => `<button class="li ${U.quals[p.id] ? 'done' : canQual(p.id) ? '' : 'locked'}" onclick="${canQual(p.id) ? `startQualifier('${p.id}')` : `go('#/player/${p.id}')`}">
      <span class="ico">${U.quals[p.id] ? '✓' : canQual(p.id) ? '◆' : '🔒'}</span><span class="grow"><span class="t">${p.pos} · ${esc(pname(p.id))}</span><div class="s">${p.sub} · ${rating(p.id)}% mastered</div></span><span class="s">${U.quals[p.id] ? 'Won' : canQual(p.id) ? 'Play ›' : 'Train to ' + QUAL_MIN + '% ›'}</span></button>`).join('')}</div>`);
}

// ---------- drills ----------
let S = null; // active quiz/match session; also kept in localStorage so a refresh or closed tab resumes it
function saveLive() {
  if (!U) return;
  if (S && S.type !== 'done') LS.set('live.' + U.name, { ...S, saved: Date.now() }); else LS.del('live.' + U.name);
}
// A started match must be finished: starting the same match again picks the saved one back up
// (so refreshing can't wipe a losing score) and a Cup match can't be swapped for a fresh one.
function liveFor(test) { const L = LS.get('live.' + U.name, null); return L && L.type === 'match' && test(L) ? L : null; }
window.resumeLive = () => {
  const L = LS.get('live.' + U.name, null); if (!L) return go('#/home');
  S = L;
  if (S.type === 'drill') return D.drill[S.drill] ? drillQ() : (LS.del('live.' + U.name), go('#/home'));
  if (S.type === 'pp') return ppKick();
  if (S.pen) return S.pen.done ? afterMatch() : penKick();
  if (S.i >= S.qs.length) return fullTime();
  return S.i === 0 ? preMatch() : matchQ();
};

function scrDrill(id) {
  const d = D.drill[id]; if (!d) return go('#/home');
  const m = countM(d.questions), n = d.questions.length;
  view(topbar(d.title, true) + `
    <span class="tag">${D.P[d.player].pos} · ${esc(pname(d.player))} · ${m}/${n} mastered</span>
    <h2 style="margin:10px 0 12px;font-size:26px">${esc(d.title)}</h2>
    <div class="card brief"><div class="sect" style="margin-top:0">Tactics board</div>${md(d.briefing)}
      ${factsHtml(d)}
      ${(d.figures || []).map(f => `<div class="fig"><img src="${figSrc(f)}" alt="Figure ${f.replace(/\..*/, '')}"></div>`).join('')}</div>
    <button class="btn primary" onclick="startDrill('${id}')">${m === n ? 'Sharpen up' : 'Start drill'}<small>${Math.min(6, n)} questions</small></button>
    ${d.video ? `<button class="btn" onclick="go('#/film/${id}')">Film session<small>${CUP.film.label}</small></button>` : ''}`);
}
function factsHtml(d) {
  return d.facts ? `<div class="facts"><div class="sect" style="margin-top:0">Also on the exam</div><ul>${d.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>` : '';
}
window.startDrill = (id, only) => {
  const d = D.drill[id];
  const qs = only || [...shuffle(d.questions.filter(q => !mastered(q))), ...shuffle(d.questions.filter(due)),
    ...shuffle(d.questions.filter(q => mastered(q) && !due(q)))].slice(0, 6);
  S = { type: 'drill', drill: id, title: d.title, qs, i: 0, right: 0, wrongs: [] };
  drillQ();
};
function drillQ() {
  const d = D.drill[S.drill];
  view(topbar(d.title, true) + `<div class="small muted" style="margin-bottom:8px">Drill · question ${S.i + 1} of ${S.qs.length}</div><div id="qbox"></div>`);
  askQ($('#qbox'), S.qs[S.i], 'drill', ok => {
    if (ok) S.right++; else S.wrongs.push(S.qs[S.i]);
    S.i++;
    return { next: () => S.i < S.qs.length ? drillQ() : drillEnd() };
  });
}
function drillEnd() {
  const d = D.drill[S.drill], m = countM(d.questions), n = d.questions.length;
  S.type = 'done'; saveLive();
  view(topbar(d.title, true) + `<div class="ft"><div class="label">DRILL COMPLETE</div><div class="big num">${S.right}/${S.qs.length}</div>
    <div class="res ${S.wrongs.length ? '' : 'win'}">${m === n ? 'Drill mastered ✓' : m + '/' + n + ' mastered'}</div></div>
    ${S.wrongs.length ? `<p class="small muted" style="text-align:center">${S.wrongs.length} missed. They're now on your penalty list.</p>
      ${d.video ? `<button class="btn primary" onclick="go('#/film/${d.id}')">Film session<small>Watch the ${CUP.film.who} video, then retake the misses</small></button>` : ''}
      <button class="btn ${d.video ? '' : 'primary'}" onclick='startDrill("${d.id}", ${JSON.stringify(S.wrongs)})'>Retake missed (${S.wrongs.length})</button>` :
      (m < n ? `<button class="btn primary" onclick="startDrill('${d.id}')">Next set</button>` : '')}
    <button class="btn" onclick="go('#/player/${d.player}')">Back to ${esc(pname(d.player))}</button>`);
  HOLD = true;
}

// ---------- film session (YouTube at 1.5x via the IFrame API) ----------
let ytReady = null;
function loadYT() {
  if (!ytReady) ytReady = new Promise((res, rej) => {
    window.onYouTubeIframeAPIReady = res;
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { ytReady = null; s.remove(); rej(new Error('YouTube did not load')); }; // try again next time
    document.head.appendChild(s);
  });
  return ytReady;
}
function scrFilm(id) {
  const intro = id === 'intro' && CUP.intro;
  const d = intro ? null : D.drill[id]; if (!intro && (!d || !d.video)) return go('#/drill/' + id);
  const vid = (intro ? CUP.intro.video : d.video).match(/embed\/([^?]+)/)[1];
  const miss = d ? d.questions.filter(missed) : [];
  const vp = d && CUP.playerFilm; // one video per section: say which
  if (vp) { const f = LS.get('filmed.' + U.name, []); if (!f.includes(d.player)) LS.set('filmed.' + U.name, [...f, d.player]); } // Next up stops suggesting it
  view(topbar('Film session', true) + `<span class="tag">${esc(intro ? CUP.intro.title : vp ? D.P[d.player].sub + ' · ' + pname(d.player) : d.title)}</span>
    <h2 style="margin:10px 0 12px;font-size:24px">Film session</h2>
    <div class="video"><div id="yt"></div></div>
    <p class="small muted">${CUP.film.credit}${vp ? ` This video covers all of ${esc(pname(d.player))}'s section (${D.P[d.player].sub}).` : ''}</p>
    ${intro ? `<button class="btn primary" onclick="go('#/home')">To the squad</button>`
      : `${miss.length ? `<button class="btn primary" onclick='startDrill("${id}", ${JSON.stringify(miss.slice(0, 6))})'>Retake missed (${Math.min(6, miss.length)})</button>` : `<button class="btn primary" onclick="startDrill('${id}')">Start drill</button>`}
    <button class="btn" onclick="go('#/drill/${id}')">Tactics board</button>`}`);
  HOLD = true;
  loadYT().then(() => {
    if (!$('#yt')) return;
    let set = false; // 1.5× once (some phones ignore it until playback starts); after that the kid's choice sticks
    const fast = p => { if (!set) { p.setPlaybackRate(1.5); set = p.getPlaybackRate() === 1.5; } };
    new YT.Player('yt', { videoId: vid, host: 'https://www.youtube-nocookie.com', playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
      events: { onReady: e => fast(e.target), onStateChange: e => { if (e.data === 1) fast(e.target); } } });
  }).catch(() => { const el = $('#yt'); if (el) el.outerHTML = '<p class="muted" style="padding:30px;text-align:center">The video couldn\'t load. Check your connection and try again.</p>'; });
}

// ---------- the question widget ----------
// onDone(ok) returns {next} — called when the player taps Next
// Answer order is shuffled each time so the answer is learned, not its letter. "All these choices are correct"
// stays last (it refers to the others); a question whose answers mention each other in other ways isn't shuffled.
function answerOrder(q) {
  const v = Object.entries(q.answers);
  const allLast = ([L, a]) => L === 'D' && /^all these (choices|answers) are correct$/i.test(a.trim());
  if (v.some(e => !allLast(e) && /\b(these|above|both|A and B)\b/i.test(e[1]))) return 'ABCD'.split('');
  return v.some(allLast) ? [...shuffle(['A', 'B', 'C']), 'D'] : shuffle(['A', 'B', 'C', 'D']);
}
function askQ(box, id, role, onDone) {
  const q = D.q[id], order = answerOrder(q), shown = L => 'ABCD'[order.indexOf(L)];
  const roleTag = { att: '<span class="role att">Attack · score</span>', def: '<span class="role def">Defend · stop them</span>', pen: '<span class="role pen">Penalty</span>', drill: '' }[role] || '';
  box.innerHTML = `<div class="qcard"><div class="qhead">${roleTag}<span class="qid">${q.id} · ${esc(pname(D.qPlayer[id]))}</span></div>
    <div class="qtext">${esc(q.question)}</div>
    ${q.figure ? `<div class="qfig"><img src="${figSrc(q.figure)}" alt="Figure ${q.figure.replace(/\..*/, '')}"></div>` : ''}
    <div id="answers">${order.map((L, i) => `<button class="ans" data-l="${L}"><span class="L">${'ABCD'[i]}</span><span>${esc(q.answers[L])}</span></button>`).join('')}</div>
    <div id="after"></div></div>`;
  HOLD = true;
  box.querySelectorAll('.ans').forEach(b => b.onclick = () => {
    const L = b.dataset.l, ok = L === q.correct;
    rec(id, ok); save();
    box.querySelectorAll('.ans').forEach(x => {
      x.disabled = true;
      if (x.dataset.l === q.correct) x.classList.add('right');
      else if (x === b) x.classList.add('wrong'); else x.classList.add('dim');
    });
    const r = onDone(ok);
    saveLive(); // the session has already moved on: a refresh now resumes at the next question
    const msg = { att: ok ? 'Goal!' : 'Missed the target', def: ok ? 'Stopped them' : 'They scored', pen: ok ? 'Scored' : 'Saved', drill: ok ? 'Correct' : 'Wrong' }[role];
    const dr = D.drill[D.qDrill[id]];
    $('#after').innerHTML = `<div class="verdict ${ok ? 'ok' : 'no'}">${msg}</div>
      ${ok ? '' : `<p class="small" style="margin:-6px 0 12px">Correct answer: <b>${shown(q.correct)}. ${esc(q.answers[q.correct])}</b></p>
        <details class="why"><summary>Why? Open the tactics board</summary><div class="brief"><div class="small muted">${esc(dr.title)}</div>${md(dr.briefing)}${factsHtml(dr)}</div></details>`}
      <button class="btn primary" id="nextq">Next ›</button>`;
    $('#nextq').onclick = r.next;
    $('#nextq').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
}

// ---------- matches ----------
const GROUPS = () => [...new Set(D.pool.map(q => q.group))]; // 35 groups, T1A … T0C
function examSet(n) { // n questions with the real exam's section weighting
  if (n === GROUPS().length) return shuffle(GROUPS().map(g => pick(D.pool.filter(q => q.group === g)).id)); // the real exam: one per group
  const slots = shuffle(Object.entries(EXAM).flatMap(([s, k]) => Array(k).fill(s))).slice(0, n);
  const used = new Set();
  return slots.map(s => { const c = shuffle(D.pool.filter(q => q.subelement === s && !used.has(q.id))); used.add(c[0].id); return c[0].id; });
}
function weakest(k) { return D.players.slice().sort((a, b) => rating(a.id) - rating(b.id)).slice(0, k).map(p => p.id); }
function opponent(strong) {
  const pool = TEAMS.filter(t => t.code !== U.team && (!strong || STRONG.includes(t.code)));
  const used = U.cup ? U.cup.results.map(r => r.opp) : [];
  return pick(pool.filter(t => !used.includes(t.code))) || pick(pool);
}
window.startQualifier = pid => {
  if (!canQual(pid)) return go('#/player/' + pid);
  if (liveFor(L => L.kind === 'qual' && L.pid === pid)) return resumeLive();
  const qs = shuffle(D.playerQs(pid)).slice(0, 10);
  const opp = opponent(false);
  startMatch({ kind: 'qual', pid, opp: opp.code, qs, title: 'Qualifier · ' + pname(pid), pens: 3, ko: true });
};
function startMatch(o) {
  S = { type: 'match', ...o, i: 0, gf: 0, ga: 0, log: [], goals: {}, att: {}, streak: 0, roles: o.qs.map((_, i) => i % 2 ? 'def' : 'att') };
  if (o.kind === 'final') S.roles = o.qs.map(() => 'exam');
  if (o.cup || o.kind === 'cup') { S.started = U.cup.started; S.stage = U.cup.stage; saveLive(); } // a Cup draw is fixed once made
  preMatch();
}
function preMatch() {
  const t = teamBy(U.team), o = teamBy(S.opp);
  let scout = '';
  if (S.scouted) scout = `<div class="card small"><b>Scouting report:</b> ${o.name} will attack your weakest players: ${S.scouted.map(p => esc(pname(p)) + ' (' + rating(p) + '%)').join(', ')}.</div>`;
  view(`<div class="ft" style="padding-top:8vh"><div class="label">${esc(S.title).toUpperCase()}</div>
    <div style="font-size:54px;margin:16px 0">${flagEmoji(t.flag)} <span class="head" style="font-size:22px;vertical-align:middle;color:var(--muted)">vs</span> ${flagEmoji(o.flag)}</div>
    <div class="res">${t.name} v ${o.name}</div>
    <p class="small muted">${S.kind === 'final' ? `35 questions, one from each group, just like the real exam. ${S.friendly ? `<b>${PASS}</b> right is a pass.` : `Get <b>${PASS}</b> right to lift the Cup.`}` : `${S.qs.length} questions. Attack questions score goals. Defend questions stop theirs.${S.ko ? ' A draw goes to penalties.' : ''}`}</p></div>
    ${scout}
    <button class="btn primary" onclick="matchQ()">Kick off</button>
    <button class="btn" onclick="go('#/home')">Not now</button>
    ${S.cup || S.kind === 'cup' ? '<p class="small muted" style="text-align:center">The draw is made: this match will be waiting for you.</p>' : ''}`);
  HOLD = true;
}
const minute = () => Math.max(1, Math.round((S.i + 1) * 90 / S.qs.length));
function board() {
  const t = teamBy(U.team), o = teamBy(S.opp);
  if (S.kind === 'final') {
    const right = S.log.filter(l => l.ok).length;
    return `<div class="board"><div class="sc"><div class="tm">${flagEmoji(t.flag)} ${t.code}</div><div class="score num">${right}/${PASS}</div><div class="tm away">${o.code} ${flagEmoji(o.flag)}</div></div>
      <div class="final-meter" style="margin-top:8px"><div class="bar"><i style="width:${right / S.qs.length * 100}%;background:var(--gold)"></i></div></div>
      <div class="meta"><span>${S.friendly ? 'Practice exam' : 'The Final'}</span><span class="clock">Q ${Math.min(S.i + 1, S.qs.length)} / ${S.qs.length}</span></div></div>`;
  }
  return `<div class="board"><div class="sc"><div class="tm">${flagEmoji(t.flag)} ${t.code}</div><div class="score num">${S.gf}–${S.ga}</div><div class="tm away">${o.code} ${flagEmoji(o.flag)}</div></div>
    <div class="meta"><span>${esc(S.title)}</span><span class="clock">${minute()}'</span></div></div>`;
}
const FLOURISH = ['Top corner.', 'Low and hard, inside the post.', 'Header at the far post.', 'Curled in from the edge of the box.', 'Through the keeper\'s legs.', 'First-time volley.', 'Tapped in at the back post.'];
window.matchQ = () => {
  const id = S.qs[S.i], role = S.roles[S.i], last = S.log[S.log.length - 1];
  view(board() + `<div class="ticker">${last ? last.txt : 'Kick-off.'}</div><div id="qbox"></div>`);
  askQ($('#qbox'), id, role === 'exam' ? 'drill' : role, ok => {
    const pid = D.qPlayer[id], o = teamBy(S.opp), min = minute(), who = esc(pname(pid));
    S.att[pid] = S.att[pid] || [0, 0]; S.att[pid][1]++; if (ok) S.att[pid][0]++;
    S.streak = ok ? S.streak + 1 : 0;
    let txt;
    if (role === 'att' || (role === 'exam' && ok && S.i % 2 === 0)) {
      if (ok) {
        S.gf++; S.goals[pid] = (S.goals[pid] || 0) + 1;
        txt = `<b>${min}' GOAL</b> — ${who}. ${pick(FLOURISH)}` + (S.goals[pid] === 3 ? ' <b>HAT-TRICK!</b>' : '');
        if (S.goals[pid] === 3) S.hat = (S.hat || 0) + 1;
      } else txt = `${min}' ${who} drags it wide.`;
    } else if (role === 'def') {
      if (ok) txt = `${min}' ${who} reads it and wins the ball.`;
      else { S.ga++; txt = `<b>${min}' ${o.code} score.</b> ${who} caught out.`; }
    } else txt = ok ? `${min}' Correct — ${who}.` : `${min}' Missed — ${who}.`;
    S.log.push({ id, ok, txt });
    S.i++;
    return { next: () => S.i < S.qs.length ? matchQ() : fullTime() };
  });
};
function fullTime() {
  if (S.kind === 'final') {
    const right = S.log.filter(l => l.ok).length;
    S.result = right >= PASS ? 'W' : 'L'; S.right = right;
    return S.friendly ? friendlyEnd() : afterMatch();
  }
  if (S.gf === S.ga && S.ko) return startPens();
  S.result = S.gf > S.ga ? 'W' : S.gf < S.ga ? 'L' : 'D';
  afterMatch();
}

// ---------- penalties ----------
function penPool(scope) { // missed questions first, then the weakest unmastered ones
  const inScope = scope ? D.playerQs(scope) : D.pool.map(q => q.id);
  const used = new Set(S && S.qs || []);
  const a = shuffle(inScope.filter(id => missed(id) && !used.has(id)));
  const b = shuffle(inScope.filter(id => !mastered(id) && !missed(id) && !used.has(id)));
  const c = shuffle(inScope.filter(id => !used.has(id)));
  return [...new Set([...a, ...b, ...c])];
}
function startPens() {
  const qs = penPool(S.kind === 'qual' ? S.pid : null);
  const oppGoals = S.pens || 3;
  const oppKicks = shuffle([...Array(oppGoals).fill(1), ...Array(5 - oppGoals).fill(0)]);
  S.pen = { qs, k: 0, us: [], them: [], oppKicks };
  saveLive(); penKick();
}
function penDots(arr, n) { let h = ''; for (let i = 0; i < Math.max(n, arr.length); i++) h += `<span class="dot ${arr[i] === 1 ? 'g' : arr[i] === 0 ? 'm' : ''}"></span>`; return h; }
function penKick() {
  const P = S.pen, t = teamBy(U.team), o = teamBy(S.opp);
  view(board() + `<div class="card" style="text-align:center"><div class="head" style="letter-spacing:.2em">Penalty shootout</div>
    <div class="pens"><span class="lbl">${t.code}</span>${penDots(P.us, 5)}</div><div class="pens"><span class="lbl">${o.code}</span>${penDots(P.them, 5)}</div>
    <p class="small muted" style="margin:6px 0 0">Kicks come from questions you've missed, then ones you haven't mastered yet.</p></div><div id="qbox"></div>`);
  askQ($('#qbox'), P.qs[P.k % P.qs.length], 'pen', ok => {
    P.us.push(ok ? 1 : 0);
    const n = P.us.length;
    P.them.push(n <= 5 ? P.oppKicks[n - 1] : (Math.random() < 0.6 ? 1 : 0));
    P.k++;
    const us = P.us.reduce((a, b) => a + b, 0), th = P.them.reduce((a, b) => a + b, 0);
    const left = Math.max(0, 5 - n);
    let done = null;
    if (n <= 5) { if (us > th + left) done = 'W'; else if (th > us + left) done = 'L'; else if (n === 5 && us !== th) done = us > th ? 'W' : 'L'; }
    else if (us !== th) done = us > th ? 'W' : 'L';
    if (done) { S.result = done; S.pensScore = us + '–' + th; P.done = true; }
    return { next: () => P.done ? afterMatch() : penKick() };
  });
}

// ---------- after the whistle ----------
function scorersLine() {
  const parts = Object.entries(S.goals).map(([pid, n]) => esc(pname(pid)) + (n > 1 ? ' ×' + n : ''));
  return parts.length ? '⚽ ' + parts.join(', ') : '';
}
function weakDrill() { // drill with the most misses from this match
  const c = {}; S.log.filter(l => !l.ok).forEach(l => { const d = D.qDrill[l.id]; c[d] = (c[d] || 0) + 1; });
  const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return top && D.drill[top[0]];
}
function afterMatch() {
  const t = teamBy(U.team), o = teamBy(S.opp);
  const res = S.result, word = { W: 'Win', D: 'Draw', L: 'Defeat' }[res];
  let headline = '', buttons = '';
  const inCup = S.kind === 'cup' || (S.kind === 'final' && !S.friendly);
  if (S.kind === 'qual') {
    if (res === 'W') { U.quals[S.pid] = true; headline = qualsWon() === D.players.length ? `All ${D.players.length} qualifiers won. You're in the Cup.` : `Qualified · ${qualsWon()}/${D.players.length}`; }
    else headline = 'Not this time. Train up and replay it.';
    buttons = `<button class="btn primary" onclick="go('${qualsWon() === D.players.length && res === 'W' ? '#/cup' : '#/quals'}')">${qualsWon() === D.players.length && res === 'W' ? 'To the Cup' : 'Qualifiers'}</button>`;
  } else if (inCup) headline = cupRecord();
  save();
  const wd = res !== 'W' && weakDrill();
  const big = S.kind === 'final' ? `${S.right}/35` : `${S.gf}–${S.ga}`;
  if (inCup) buttons = U.cup ? `<button class="btn primary" onclick="go('#/cup')">Next: ${STAGES[U.cup.stage].name}</button>` : `<button class="btn primary" onclick="go('#/cabinet')">Trophy cabinet</button>`;
  view(`<div class="ft" style="padding-top:6vh"><div class="label">FULL TIME${S.pensScore ? ' · PENALTIES ' + S.pensScore : ''}</div>
    <div style="font-size:40px;margin:10px 0 0">${flagEmoji(t.flag)} &nbsp; ${flagEmoji(o.flag)}</div>
    <div class="big num">${big}</div>
    <div class="res ${res === 'W' ? 'win' : res === 'L' ? 'loss' : ''}">${S.kind === 'final' ? (res === 'W' ? 'Champions' : 'Runners-up') : word}</div>
    <div class="scorers">${scorersLine()}</div>
    <p>${headline}</p></div>
    ${S.kind === 'final' ? finalReport() : ''}
    ${wd ? `<div class="card small"><b>Coach:</b> most of the damage came from <b>${esc(wd.title)}</b>. ${wd.video ? 'Watch the film, then drill it.' : 'Drill it before the next match.'}</div>
      <button class="btn" onclick="go('#/${wd.video ? 'film' : 'drill'}/${wd.id}')">${wd.video ? 'Film session' : 'Drill'}: ${esc(wd.title)}</button>` : ''}
    <div style="height:10px"></div>${buttons}
    <button class="btn" onclick="go('#/home')">Squad</button>`);
  S = { ...S, type: 'done' }; saveLive();
  HOLD = true;
}
function finalReport() { // per-player accuracy in the 35-question exam
  return `<div class="card"><div class="sect" style="margin-top:0">Match ratings</div><div class="list">${D.players.map(p => {
    const a = S.att[p.id]; if (!a) return '';
    const pct = a[0] / a[1];
    return `<div class="li" style="padding:8px 12px"><span class="grow"><span class="t">${p.pos} ${esc(pname(p.id))}</span> <span class="s">${p.sub}</span></span><span class="num ${pct < 0.74 ? 'rt r1' : 'rt r4'}">${a[0]}/${a[1]}</span></div>`;
  }).join('')}</div><p class="small muted" style="margin:8px 0 0">Red = below the 74% pass rate. Train those players first.</p></div>`;
}

// ---------- the Cup ----------
function newCup() { U.cup = { started: Date.now(), stage: 0, pts: 0, results: [], goals: {}, att: {}, clean: 0, hat: 0 }; save(); }
function scrCup() {
  if (qualsWon() < D.players.length) return redirect('#/quals');
  if (!U.cup) newCup();
  const c = U.cup;
  const st = STAGES[c.stage];
  view(topbar('The Cup', true) + `
    <div class="card"><div class="sect" style="margin-top:0">Road to the Final</div><div class="list path">${STAGES.map((s, i) => {
      const r = c.results[i];
      const cls = i === c.stage ? 'cur' : i < c.stage ? 'done' : 'locked';
      const opp = r && teamBy(r.opp);
      return `<div class="li ${cls}"><span class="ico">${s.short}</span><span class="grow"><span class="t">${s.name}</span>
        ${r ? `<div class="s">${flagEmoji(opp.flag)} ${opp.name} · ${r.score}${r.pens ? ' (pens ' + r.pens + ')' : ''} · ${{ W: 'Won', D: 'Drew', L: 'Lost' }[r.res]}</div>` : ''}</span></div>`;
    }).join('')}</div>
    ${c.stage <= 2 ? `<p class="small muted" style="margin:10px 0 0">Group points: <b>${c.pts}</b>. Win 3, draw 1. You need 4 to get out of the group.</p>` : ''}</div>
    ${st.id === 'F' && notReady().length ? `<div class="card"><b>The Final is locked.</b> <span class="muted">Every player must be at ${FINAL_MIN}% to play it. Still training:</span>
      <div class="list" style="margin-top:10px">${notReady().map(p => `<button class="li" onclick="go('#/player/${p.id}')"><span class="grow"><span class="t">${p.pos} · ${esc(pname(p.id))}</span></span><span class="rt ${rclass(rating(p.id))} head">${rating(p.id)}%</span></button>`).join('')}</div></div>` : ''}
    <button class="btn gold" ${st.id === 'F' && notReady().length && !cupLive() ? 'disabled' : ''} onclick="playCup()">${cupLive() ? 'Resume' : 'Play'}: ${st.name}<small>${st.id === 'F' ? `35 questions · ${PASS} to win` : '10 questions' + (st.scout ? ' · they target your weakest players' : '')}</small></button>
    <button class="btn" onclick="if(confirm('Abandon this tournament? It will not count.')){U.dropped=[...(U.dropped||[]),U.cup.started];U.cup=null;LS.del('live.'+U.name);S=null;save();go('#/home')}">Abandon tournament</button>`);
}
const cupLive = () => U.cup && liveFor(L => (L.cup || L.kind === 'cup') && L.started === U.cup.started && L.stage === U.cup.stage);
window.playCup = () => {
  const c = U.cup, st = STAGES[c.stage];
  if (cupLive()) return resumeLive();
  if (st.id === 'F' && notReady().length) return scrCup();
  const opp = opponent(c.stage >= 4);
  if (st.id === 'F') {
    const qs = examSet(GROUPS().length);
    return startMatch({ kind: 'final', cup: true, opp: opp.code, qs, title: 'The Final' });
  }
  let qs = examSet(10), scouted = null;
  if (st.scout) { // defend questions come from your weakest players
    scouted = weakest(3);
    const pool = shuffle(scouted.flatMap(p => D.playerQs(p)).filter(id => !qs.includes(id)));
    const fresh = [...pool.filter(id => !mastered(id)), ...pool.filter(mastered)];
    qs = qs.map((id, i) => i % 2 ? fresh.shift() || id : id);
  }
  startMatch({ kind: 'cup', opp: opp.code, qs, title: st.name, ko: !!st.pens, pens: st.pens, scouted });
};
function cupRecord() { // called after a Cup match; advances or ends the run
  const c = U.cup, st = STAGES[c.stage];
  c.results[c.stage] = { opp: S.opp, score: S.kind === 'final' ? S.right + '/35' : S.gf + '–' + S.ga, res: S.result, pens: S.pensScore };
  for (const [p, n] of Object.entries(S.goals)) c.goals[p] = (c.goals[p] || 0) + n;
  for (const [p, a] of Object.entries(S.att)) { c.att[p] = c.att[p] || [0, 0]; c.att[p][0] += a[0]; c.att[p][1] += a[1]; }
  if (S.kind !== 'final' && S.ga === 0) c.clean++;
  c.hat += S.hat || 0;
  if (st.id.startsWith('G')) {
    c.pts += { W: 3, D: 1, L: 0 }[S.result];
    if (st.id === 'G3') { if (c.pts >= 4) { c.stage++; save(); return `Through to the knockouts with ${c.pts} points.`; } return endCup('G3'); }
    c.stage++; save(); return `${c.pts} point${c.pts === 1 ? '' : 's'} after ${c.stage} game${c.stage > 1 ? 's' : ''}.`;
  }
  if (S.result !== 'W') return endCup(st.id);
  if (st.id === 'F') return endCup('WIN');
  c.stage++; save(); return 'Through to the ' + STAGES[c.stage].name.replace(/^The /, '') + '.';
}
function awards(c) {
  const boot = Object.entries(c.goals).sort((a, b) => b[1] - a[1])[0];
  const ball = Object.entries(c.att).filter(([, a]) => a[1] >= 3).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1])[0];
  return {
    boot: boot ? { pid: boot[0], name: pname(boot[0]), n: boot[1] } : null,
    glove: { name: pname('gk'), n: c.clean },
    ball: ball ? { pid: ball[0], name: pname(ball[0]), pct: Math.round(100 * ball[1][0] / ball[1][1]) } : null,
    hat: c.hat,
  };
}
function endCup(how) {
  const c = U.cup;
  const entry = { date: Date.now(), started: c.started, team: U.team, finish: how === 'WIN' ? 'Champions' : FINISH[how], won: how === 'WIN', results: c.results, ...awards(c) };
  U.cabinet.unshift(entry); U.cup = null; save();
  return how === 'WIN' ? 'You won the Cup. Now go win the real one: pass the exam.' : (how === 'F' ? 'Beaten in the Final.' : 'Out at the ' + entry.finish.toLowerCase() + '.') + ' Your player ratings carry into the next tournament.';
}
function awardCards(e) {
  return `<div class="awards">
    <div class="award"><div class="i">👟</div><div class="n">Golden Boot</div><div class="w">${e.boot ? esc(e.boot.name) : '—'}</div><div class="x">${e.boot ? e.boot.n + ' goals' : ''}</div></div>
    <div class="award"><div class="i">🧤</div><div class="n">Golden Glove</div><div class="w">${esc(e.glove.name)}</div><div class="x">${e.glove.n} clean sheet${e.glove.n === 1 ? '' : 's'}</div></div>
    <div class="award"><div class="i">⭐</div><div class="n">Golden Ball</div><div class="w">${e.ball ? esc(e.ball.name) : '—'}</div><div class="x">${e.ball ? e.ball.pct + '% accuracy' : ''}</div></div></div>`;
}
function scrCabinet() {
  const cab = U.cabinet, wins = cab.filter(e => e.won).length;
  view(topbar('Trophy cabinet', true) + `
    <div class="ft"><div style="font-size:60px">🏆</div><div class="big num">${wins}</div><div class="label">CUP${wins === 1 ? '' : 'S'} WON</div></div>
    ${cab.length ? cab.map(e => { const t = teamBy(e.team); return `<div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><div class="head" style="font-size:20px;color:${e.won ? 'var(--gold)' : 'var(--text)'}">${flagEmoji(t.flag)} ${e.finish}</div>
      <div class="small muted">${new Date(e.date).toLocaleDateString()}</div></div>
      ${awardCards(e)}${e.hat ? `<p class="small muted" style="margin:8px 0 0">Hat-tricks: ${e.hat}</p>` : ''}</div>`; }).join('')
      : `<p class="muted" style="text-align:center">No tournaments finished yet. Win your 11 qualifiers to enter the Cup.</p>`}`);
}

// ---------- friendly (practice exam) + penalty shots + warm-up ----------
window.startFriendly = () => {
  if (liveFor(L => L.friendly)) return resumeLive();
  const opp = opponent(true);
  startMatch({ kind: 'final', friendly: true, opp: opp.code, qs: examSet(GROUPS().length), title: 'Friendly · practice exam' });
};
function friendlyEnd() {
  U.friendlies = [{ date: Date.now(), score: S.right }, ...(U.friendlies || [])].slice(0, 30);
  save();
  const wrong = S.log.filter(l => !l.ok).map(l => l.id), n = S.qs.length;
  view(topbar('Friendly', false) + `<div class="ft"><div class="label">PRACTICE EXAM</div><div class="big num">${S.right}/${n}</div>
    <div class="res ${S.result === 'W' ? 'win' : 'loss'}">${S.result === 'W' ? 'Pass' : 'Not yet'} · need ${PASS}</div></div>
    ${examReady() ? `<div class="card ready"><b>✅ Exam-ready.</b> Three practice exams in a row at ${READY_SCORE}/35 or better.</div>`
      : `<p class="small muted" style="text-align:center">Exam-ready = your last 3 practice exams all ${READY_SCORE}/35 or better.</p>`}
    ${finalReport()}
    ${wrong.length ? `<div class="card"><div class="sect" style="margin-top:0">Missed (${wrong.length})</div><div class="list">${wrong.map(id => { const q = D.q[id];
      return `<div class="small"><span class="muted">${q.id}</span> ${esc(q.question)}<br><b style="color:var(--green)">✓ ${esc(q.answers[q.correct])}</b></div>`; }).join('')}</div></div>
      <button class="btn primary" onclick="startSet('pens', ${esc(JSON.stringify(wrong))})">Penalty shots: these ${wrong.length}</button>` : ''}
    <button class="btn ${wrong.length ? '' : 'primary'}" onclick="go('#/home')">Squad</button>`);
  S = { ...S, type: 'done' }; saveLive();
  HOLD = true;
}
const SETS = {
  pens: { title: 'Penalty shots', label: 'Questions you got wrong last time. Score one and it comes off the list.', left: () => missedAll(), word: 'still on the penalty list' },
  warm: { title: 'Warm-up', label: 'Questions you mastered a while ago. Keep them sharp: each one right waits longer before it comes back.', left: () => dueAll(), word: 'still due for review' },
};
window.startSet = (mode, only) => {
  const qs = only || shuffle(SETS[mode].left()).slice(0, mode === 'warm' ? 10 : 5);
  if (!qs.length) return redirect('#/home');
  S = { type: 'pp', mode, title: SETS[mode].title, qs, i: 0, res: [] };
  ppKick();
};
function ppKick() {
  const M = SETS[S.mode || 'pens'];
  view(topbar(M.title, true) + `<div class="card" style="text-align:center"><div class="head" style="letter-spacing:.2em">${M.title}</div>
    <div class="pens">${penDots(S.res, S.qs.length)}</div><p class="small muted" style="margin:6px 0 0">${M.label}</p></div><div id="qbox"></div>`);
  askQ($('#qbox'), S.qs[S.i], S.mode === 'warm' ? 'drill' : 'pen', ok => { S.res.push(ok ? 1 : 0); S.i++; return { next: () => S.i < S.qs.length ? ppKick() : ppEnd() }; });
}
function ppEnd() {
  const M = SETS[S.mode || 'pens'], mode = S.mode || 'pens';
  const g = S.res.filter(Boolean).length, left = M.left().length;
  S.type = 'done'; saveLive();
  view(topbar(M.title, true) + `<div class="ft"><div class="label">${mode === 'warm' ? 'WARM-UP DONE' : 'SHOOTOUT OVER'}</div><div class="big num">${g}/${S.qs.length}</div>
    <div class="pens">${penDots(S.res, S.qs.length)}</div><p class="muted">${left} question${left === 1 ? '' : 's'} ${M.word}.</p></div>
    ${left ? `<button class="btn primary" onclick="startSet('${mode}')">${mode === 'warm' ? 'Ten more' : 'Take five more'}</button>` : ''}
    <button class="btn" onclick="go('#/home')">Squad</button>`);
  HOLD = true;
}

// ---------- scoreboard ----------
// Rows come from other players' devices, so every value is escaped or forced to a number before it is shown.
let BOARD = null, BOARD_SORT = 'ovr';
const ago = t => { const m = Math.round((Date.now() - int(t)) / 60000); return m < 2 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
const resWord = r => ({ W: 'W', D: 'D', L: 'L' }[r] || '');
const dateStr = t => int(t) ? new Date(int(t)).toLocaleDateString() : '';
// a row is only as fresh as its last save: a player who hasn't opened the app lately shows nothing this week
const rowAge = r => Date.now() - int(r.updated);
const rowWeek = r => rowAge(r) > 7 * DAY ? 0 : int(r.week);
const rowStreak = r => rowAge(r) > 2 * DAY ? 0 : int(r.streak);
const SORTS = { ovr: ['Team rating', (a, b) => int(b.ovr) - int(a.ovr) || int(b.mastered) - int(a.mastered)],
  week: ['This week', (a, b) => rowWeek(b) - rowWeek(a) || rowStreak(b) - rowStreak(a)] };
window.boardSort = k => { BOARD_SORT = k; scrBoard(null, true); };
async function scrBoard(uid, cached) {
  if (!useCloud() || !Cloud.user) { view(topbar('Scoreboard', true) + '<p class="muted">Sign in to see the scoreboard.</p>'); return; }
  if (!BOARD || (!uid && !cached)) {
    view(topbar('Scoreboard', true) + '<p class="loading" style="padding:20vh 0">Loading…</p>');
    try {
      if (syncReady) await Cloud.within(Cloud.flush(), 3000).catch(() => {}); // don't wait forever offline
      BOARD = (await Cloud.within(Cloud.board(), 10000)).filter(r => r && typeof r.uid === 'string');
    } catch (e) { if (location.hash.startsWith('#/board')) view(topbar('Scoreboard', true) + '<p class="muted">Could not load the scoreboard. Check your connection.</p>'); return; }
    if (!location.hash.startsWith('#/board')) return; // they moved on while it loaded
  }
  if (uid) return boardDetail(BOARD.find(r => r.uid === uid));
  const rows = BOARD.slice().sort(SORTS[BOARD_SORT][1]), NQ = D.pool.length, ND = D.drills.length, NP = D.players.length;
  view(topbar('Scoreboard', true) + `<div class="tabs">${Object.entries(SORTS).map(([k, [l]]) => `<button class="${k === BOARD_SORT ? 'on' : ''}" onclick="boardSort('${k}')">${l}</button>`).join('')}</div>
    <p class="small muted">${BOARD_SORT === 'ovr' ? 'Ranked by team rating (OVR).' : 'Ranked by questions answered in the last 7 days. 🔥 = days in a row with 15+ answers.'} Tap a squad for details.</p>
    <div class="list">${rows.map((r, i) => { const t = teamBy(r.team) || { flag: 'UN', name: '—' }; const me = r.uid === Cloud.user.uid;
      return `<button class="li" style="${me ? 'border-color:var(--accent)' : ''}" onclick="go(${esc(JSON.stringify('#/board/' + r.uid))})">
        <span class="ico head" style="font-size:18px;color:var(--text)">${i + 1}</span>
        <span class="grow"><span class="t">${flagEmoji(t.flag)} ${esc(r.name)}${me ? ' <span class="tag">you</span>' : ''}${r.ready === true ? ' <span class="tag ready">exam-ready</span>' : ''}</span>
          <div class="s">${int(r.mastered)}/${NQ} mastered · ${int(r.drills)}/${ND} drills · qualifiers ${int(r.quals)}/${NP}</div>
          <div class="s">This week: ${rowWeek(r)} answered${rowStreak(r) ? ' · 🔥' + rowStreak(r) : ''}${r.lastFriendly != null ? ' · practice exam ' + int(r.lastFriendly) + '/35' : ''}</div>
          <div class="s">${r.cup ? '⚽ In the Cup: <b>' + esc(r.cup.stage) + '</b>' : r.best ? 'Best Cup: ' + esc(r.best) : 'Not in the Cup yet'}${int(r.cupsWon) ? ' · 🏆×' + int(r.cupsWon) : ''}</div>
          <div class="s">Active ${ago(r.updated)}</div></span>
        <span class="head" style="font-size:28px;color:var(--gold)">${BOARD_SORT === 'week' ? rowWeek(r) : int(r.ovr)}</span></button>`; }).join('')}</div>`);
}
function boardDetail(r) {
  if (!r) return redirect('#/board');
  const t = teamBy(r.team) || { flag: 'UN', name: '—' };
  const cup = r.cup && typeof r.cup === 'object' ? r.cup : null, cab = Array.isArray(r.cabinet) ? r.cabinet : [];
  view(topbar(String(r.name || ''), true) + `<div class="card" style="display:flex;align-items:center;gap:14px"><span style="font-size:44px">${flagEmoji(t.flag)}</span>
      <div style="flex:1"><div class="head" style="font-size:24px">${esc(r.name)}</div><div class="small muted">${t.name} · active ${ago(r.updated)}${r.ready === true ? ' · <b style="color:var(--green)">exam-ready</b>' : ''}</div></div>
      <div style="text-align:center"><div class="head" style="font-size:36px;color:var(--gold);line-height:1">${int(r.ovr)}</div><div class="small muted">OVR</div></div></div>
    <div class="sect">Squad</div><div class="card"><div class="list">${D.players.map(p => { const v = Math.max(0, Math.min(100, int((r.ratings || {})[p.id])));
      return `<div><div style="display:flex;justify-content:space-between" class="small"><span>${p.pos} · ${esc(p.name)}</span><span class="rt ${rclass(v)} head">${v}%</span></div><div class="mini"><i style="width:${v}%"></i></div></div>`; }).join('')}</div></div>
    <div class="sect">Training</div><div class="card small">${int(r.mastered)}/${D.pool.length} questions mastered · ${int(r.drills)}/${D.drills.length} drills mastered · ${int(r.quals)}/${D.players.length} qualifiers won<br>
      This week: ${rowWeek(r)} answered, ${rowWeek(r) ? int(r.weekMastered) : 0} now mastered${rowStreak(r) ? ' · 🔥 ' + rowStreak(r) + '-day streak' : ''}<br>
      Practice exams: ${int(r.friendlies)} taken${r.lastFriendly != null ? ` · last ${int(r.lastFriendly)}/35 · best ${int(r.bestFriendly)}/35` : ''} (pass = ${PASS})</div>
    ${cup ? `<div class="sect">Current Cup run</div><div class="card"><div class="list">${(Array.isArray(cup.results) ? cup.results : []).map(x => { const o = teamBy(x.opp);
      return `<div class="small"><b>${esc(x.s)}</b> v ${o ? flagEmoji(o.flag) + ' ' + o.name : esc(x.opp)} · ${esc(x.score)}${x.pens ? ' (pens ' + esc(x.pens) + ')' : ''} · ${resWord(x.res)}</div>`; }).join('') || '<div class="small muted">No games played yet.</div>'}
      <div class="small muted">Next: ${esc(cup.stage)}</div></div></div>` : ''}
    <div class="sect">Trophy cabinet${int(r.cupsWon) ? ' · 🏆×' + int(r.cupsWon) : ''}</div>
    ${cab.length ? `<div class="card"><div class="list">${cab.map(e => `<div class="small"><b style="color:${e.finish === 'Champions' ? 'var(--gold)' : 'var(--text)'}">${esc(e.finish)}</b> · ${dateStr(e.date)}
      ${e.semi ? ' · semi ' + esc(e.semi) : ''}${e.final ? ' · final ' + esc(e.final) : ''}${e.boot ? ' · 👟 ' + esc(e.boot) : ''}</div>`).join('')}</div></div>` : '<p class="small muted">No finished tournaments yet.</p>'}`);
}

// ---------- router ----------
function route() {
  const h = location.hash.slice(2).split('/');
  if (!U && !useCloud()) { const last = LS.get('last', null); if (last && profiles().includes(last)) openProfile(last); }
  if (!U || h[0] === 'who') return scrWho();
  if (!U.team || h[0] === 'team') return scrTeam();
  // leaving a live match by the back button parks it: Squad shows a Resume button
  switch (h[0]) {
    case 'player': return scrPlayer(h[1]);
    case 'drill': return scrDrill(h[1]);
    case 'film': return scrFilm(h[1]);
    case 'train': return scrTrain();
    case 'quals': return scrQuals();
    case 'cup': return scrCup();
    case 'cabinet': return scrCabinet();
    case 'board': return scrBoard(h[1]);
    case 'friendly': history.replaceState(null, '', '#/home'); return startFriendly(); // old links
    case 'pens': history.replaceState(null, '', '#/home'); return startSet('pens');
    default: return scrHome();
  }
}
window.go = go;
window.addEventListener('hashchange', route);
const busy = () => HOLD || window.scrollY > 50; // mid-question, watching film, or reading down a page // a question is on screen: don't redraw under the kid
function start() { // first screen: a session left in the last half hour (refresh, closed tab) picks straight back up
  const L = U && LS.get('live.' + U.name, null);
  if (L && Date.now() - (L.saved || 0) < 30 * 60000) return resumeLive();
  route();
}
async function boot() {
  await Promise.race([loadData(), new Promise((_, rej) => setTimeout(() => rej(new Error('Timed out. Check your connection and reload.')), 20000))]);
  if (Cloud.enabled) {
    try { await Cloud.within(Cloud.init(), 8000); } catch (e) { console.warn('cloud unavailable, running local-only', e); cloudDown = true; }
    if (!cloudDown && Cloud.user) {
      const name = Cloud.user.displayName || LS.get('last', 'Player');
      openProfile(name, Cloud.user.uid); start();          // show the local copy at once
      await enterAs(name, Cloud.user.uid);                  // then merge the cloud copy
      if (!busy()) route();                                 // redraw with merged progress, unless mid-question
      return;
    }
  }
  start();
}
let retrying = false;
async function retryCloud() { // Firebase failed to load earlier: try again when the connection is back
  if (!Cloud.enabled || !cloudDown || retrying) return;
  retrying = true;
  try {
    await Cloud.within(Cloud.init(), 8000);
    if (busy()) return;                        // let the kid finish this question set; try again later
    cloudDown = false;
    if (Cloud.user) await enterAs(Cloud.user.displayName || (U && U.name) || 'Player', Cloud.user.uid);
    else U = null;                             // needs the name + PIN sign-in
    route();
  } catch { /* still offline */ } finally { retrying = false; }
}
addEventListener('online', retryCloud);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') retryCloud(); });
// A tab or home-screen app can stay open for days on the old code (and keep saving old-style rows).
// When it comes back to the front and a new app.js has been published, save and reload; live matches resume.
let BUILD = null;
const buildTag = () => fetch(APP_JS || 'app.js', { method: 'HEAD', cache: 'no-store' })
  .then(r => r.ok ? (r.headers.get('etag') || r.headers.get('last-modified')) : null).catch(() => null);
buildTag().then(t => { BUILD = t; });
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !BUILD) return;
  const t = await buildTag();
  if (!t || t === BUILD) return;
  try { await Cloud.within(Cloud.flush(), 3000); } catch { /* offline: the local copy has everything */ }
  location.reload();
});
boot().catch(e => { $('#app').innerHTML = '<p class="loading">Could not load the question data.<br>' + esc(e.message) + '</p>'; });
if (CUP.sw && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(CUP.sw).catch(() => {});
