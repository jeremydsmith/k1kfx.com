/* Technician Cup — ham radio Technician exam trainer with a football frame.
   Data: data/pool.json (409 questions), data/drills.json (11 players, 42 drills).
   Progress lives in localStorage, one profile per name, so several kids can share a device. */
'use strict';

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
const EXAM = { T1: 6, T2: 3, T3: 3, T4: 2, T5: 4, T6: 4, T7: 4, T8: 4, T9: 2, T0: 3 }; // 35 questions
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
  const [pool, dr] = await Promise.all([fetch('data/pool.json').then(r => r.json()), fetch('data/drills.json').then(r => r.json())]);
  D.pool = pool; D.q = Object.fromEntries(pool.map(q => [q.id, q]));
  D.players = dr.players; D.P = Object.fromEntries(dr.players.map(p => [p.id, p]));
  D.drills = dr.drills; D.drill = Object.fromEntries(dr.drills.map(d => [d.id, d]));
  D.qPlayer = {}; D.qDrill = {};
  for (const d of dr.drills) for (const id of d.questions) { D.qDrill[id] = d.id; D.qPlayer[id] = d.player; }
  D.playerQs = id => D.drills.filter(d => d.player === id).flatMap(d => d.questions);
}

// ---------- storage ----------
const LS = {
  get(k, def) { try { const v = localStorage.getItem('tcup.' + k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v) { try { localStorage.setItem('tcup.' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem('tcup.' + k); } catch {} },
};
let U = null; // current profile
const Cloud = window.Cloud || { enabled: false };
let cloudDown = false;   // Firebase couldn't load (offline): behave local-only
let syncReady = false;   // true once this session has merged the cloud copy
const useCloud = () => Cloud.enabled && !cloudDown;
function profiles() { return LS.get('profiles', []); }
function blank(name) { const now = Date.now(); return { name, team: null, q: {}, quals: {}, cup: null, cabinet: [], friendlies: [], dropped: [], created: now, epoch: 0 }; }
function save() {
  if (!U) return;
  U.updated = Date.now();
  LS.set('p.' + U.name, U);
  if (U.uid && useCloud() && Cloud.user && Cloud.user.uid === U.uid) { if (syncReady) Cloud.push(U, summary()); else trySync(); }
}
function openProfile(name, uid) {
  U = LS.get('p.' + name, null) || blank(name);
  U.epoch = U.epoch || 0; U.friendlies = U.friendlies || []; U.dropped = U.dropped || [];
  if (uid) U.uid = uid;
  const list = profiles(); if (!list.includes(name)) { list.push(name); LS.set('profiles', list); }
  LS.set('last', name); LS.set('p.' + name, U); applyTheme();
}
// Combine two copies of one player's progress (this device + cloud) without losing anything earned on either.
function merge(a, b) {
  if (!b) return a; if (!a) return b;
  if ((a.epoch || 0) !== (b.epoch || 0)) return (a.epoch || 0) > (b.epoch || 0) ? a : b; // a reset wins
  const newer = (a.updated || 0) >= (b.updated || 0) ? a : b;
  const q = { ...b.q };
  for (const [id, x] of Object.entries(a.q || {})) {
    const y = q[id];
    q[id] = !y ? x : { r: Math.max(x.r, y.r), w: Math.max(x.w, y.w), last: (x.t || 0) >= (y.t || 0) ? x.last : y.last, t: Math.max(x.t || 0, y.t || 0) };
  }
  const byDate = (xs, ys) => { const m = new Map(); [...(xs || []), ...(ys || [])].forEach(e => m.set(e.date, e)); return [...m.values()].sort((p, r) => r.date - p.date); };
  const cabinet = byDate(a.cabinet, b.cabinet);
  const dropped = [...new Set([...(a.dropped || []), ...(b.dropped || [])])];
  const gone = new Set([...cabinet.map(e => e.started), ...dropped].filter(Boolean));
  const cups = [a.cup, b.cup].filter(c => c && !gone.has(c.started))
    .sort((x, y) => (y.results.filter(Boolean).length - x.results.filter(Boolean).length) || (y.started - x.started));
  return { ...newer, q, quals: { ...b.quals, ...a.quals }, cabinet, dropped, cup: cups[0] || null,
    friendlies: byDate(a.friendlies, b.friendlies).slice(0, 30), updated: Math.max(a.updated || 0, b.updated || 0) };
}
let syncing = null;
function trySync() { // pull the cloud copy, merge it in, then push the result
  if (syncing || !U || !U.uid) return syncing;
  syncing = Cloud.pull().then(cloud => {
    const name = U.name, uid = U.uid;
    U = merge(U, cloud); U.name = name; U.uid = uid;
    syncReady = true; LS.set('p.' + U.name, U); applyTheme();
    Cloud.push(U, summary());
  }).catch(e => console.warn('sync: pull failed', e)).finally(() => { syncing = null; });
  return syncing;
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
  return {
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
const rec = (id, ok) => { const s = U.q[id] || { r: 0, w: 0 }; ok ? s.r++ : s.w++; s.last = ok ? 1 : 0; s.t = Date.now(); U.q[id] = s; };
const mastered = id => U.q[id] && U.q[id].last === 1;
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
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const go = h => { if (location.hash === h) route(); else location.hash = h; };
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
const view = html => { $('#app').innerHTML = html; window.scrollTo(0, 0); };

function syncLabel() { // shown at the top right: is this player's progress safe in the cloud?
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
    <button onclick="resetProfile()">Reset my progress</button>`;
  $('.top').appendChild(m);
  setTimeout(() => document.addEventListener('click', () => m.remove(), { once: true }));
};
window.resetProfile = () => {
  if (!confirm('Wipe all progress for ' + U.name + '? This cannot be undone.')) return;
  const { name, team, uid } = U; U = { ...blank(name), team, uid, epoch: Date.now() }; syncReady = !!uid; LS.set('p.' + name, U); save(); go('#/home');
};

// ---------- screens ----------
function scrWho() {
  if (!useCloud()) return scrWhoLocal();
  const list = profiles();
  view(`<div class="hero"><h1>Technician<br><span>Cup</span></h1><p>Pick a nation. Train your squad.<br>Pass the ham radio exam. Lift the Cup.</p></div>
    ${list.length ? `<div class="sect">Played on this device</div><div class="profiles">${list.map(n => {
      const p = LS.get('p.' + n, {}); const t = p.team && teamBy(p.team);
      return `<button onclick="fillName(${esc(JSON.stringify(n))})"><span class="flag">${t ? flagEmoji(t.flag) : '⚽'}</span><span><b>${esc(n)}</b><br><span class="small muted">${t ? t.name : 'No nation yet'}</span></span></button>`;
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
    <p class="small muted" style="text-align:center">Questions: 2026–2030 FCC Technician pool (NCVEC, public domain).</p>`);
}
window.fillName = n => { $('#nm').value = n; $('#pin').focus(); };
window.doAuth = async mode => {
  const name = $('#nm').value.trim(), pin = $('#pin').value.trim(), err = $('#err');
  if (!Cloud.slug(name)) return err.textContent = 'Type your first name.';
  if (!/^\d{4}$/.test(pin)) return err.textContent = 'Your PIN is 4 numbers.';
  if (mode === 'up' && !confirm('Create a new player called "' + name + '" with PIN ' + pin + '? Remember the PIN.')) return;
  $('#bin').disabled = $('#bup').disabled = true; err.textContent = mode === 'up' ? 'Creating…' : 'Signing in…';
  const r = mode === 'up' ? await Cloud.signUp(name, pin) : await Cloud.signIn(name, pin);
  if (!r.ok) { err.textContent = r.msg; $('#bin').disabled = $('#bup').disabled = false; return; }
  await enterAs(Cloud.user.displayName || name, Cloud.user.uid);
  go(U.team ? '#/home' : '#/team');
};
window.signOutNow = async () => { await Cloud.signOut(); U = null; syncReady = false; LS.del('last'); go('#/who'); };
function scrWhoLocal() {
  const list = profiles();
  view(`<div class="hero"><h1>Technician<br><span>Cup</span></h1><p>Pick a nation. Train your squad.<br>Pass the ham radio exam. Lift the Cup.</p></div>
    ${list.length ? `<div class="sect">Who's playing?</div><div class="profiles">${list.map(n => {
      const p = LS.get('p.' + n, {}); const t = p.team && teamBy(p.team);
      return `<button onclick="pickProfile(${esc(JSON.stringify(n))})"><span class="flag">${t ? flagEmoji(t.flag) : '⚽'}</span><span><b>${esc(n)}</b><br><span class="small muted">${t ? t.name : 'No nation yet'}</span></span></button>`;
    }).join('')}</div>` : ''}
    <div class="sect">${list.length ? 'New player' : 'Your name'}</div>
    <form onsubmit="newProfile(event)"><input class="input" id="nm" maxlength="20" placeholder="First name" autocomplete="off"><div style="height:10px"></div><button class="btn primary">Sign</button></form>
    <p class="small muted" style="text-align:center;margin-top:30px">Questions: 2026–2030 FCC Technician pool (NCVEC, public domain).<br>Progress is saved on this device only${cloudDown ? ' (offline right now)' : ''}.</p>`);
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
  const cupBtn = qw < D.players.length
    ? `<button class="btn" disabled>The Cup 🔒<small>Win all 11 qualifiers to enter (${qw}/11)</small></button>`
    : `<button class="btn gold" onclick="go('#/cup')">${cup ? 'The Cup — ' + STAGES[cup.stage].name : 'Enter the Cup'}<small>${cup ? 'Tournament in progress' : `Groups → knockouts → the Final (needs every player at ${FINAL_MIN}%)`}</small></button>`;
  view(topbar('Squad') + `
    <div class="pitch">${cells}</div>
    <p class="small muted" style="margin:8px 2px 0">Each player is one section of the exam; the % is how much of it you've mastered. At ${QUAL_MIN}% a player can play their qualifier. <span class="qb inline">Q</span> = qualifier won.</p>
    <div class="sect">Matchday</div>
    <button class="btn primary" onclick="go('#/quals')">Qualifiers<small>${qw}/11 won · ${D.players.filter(p => canQual(p.id)).length}/11 unlocked</small></button>
    ${cupBtn}
    <div class="row" style="margin-top:10px">
      <button class="btn" ${miss ? '' : 'disabled'} onclick="go('#/pens')">Penalty shots<small>${miss} missed question${miss === 1 ? '' : 's'}</small></button>
      <button class="btn" onclick="go('#/friendly')">Friendly<small>35-question practice exam</small></button>
    </div>
    ${useCloud() ? `<button class="btn" style="margin-top:10px" onclick="go('#/board')">Scoreboard<small>See how everyone's squad is doing</small></button>` : ''}
    <div class="sect">Training ground</div>
    <button class="btn" onclick="go('#/train')">All drills<small>${D.drills.filter(d => countM(d.questions) === d.questions.length).length}/${D.drills.length} drills mastered</small></button>`);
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
    <div class="sect">Drills</div><div class="list">${drillList(pid)}</div>
    <div class="sect">Qualifier</div>
    ${U.quals[pid] ? `<p class="small muted">Qualifier won. You can replay it any time.</p>` : canQual(pid) ? `<p class="small muted">10 questions from ${esc(pname(pid))}'s section. Win it to count toward the Cup.</p>` : `<p class="small muted">Train ${esc(pname(pid))} to ${QUAL_MIN}% to unlock the qualifier (now ${rt}%).</p>`}
    <button class="btn primary" ${canQual(pid) ? '' : 'disabled'} onclick="startQualifier('${pid}')">${canQual(pid) ? 'Play qualifier' : 'Qualifier locked 🔒'}</button>`);
}

function scrQuals() {
  view(topbar('Qualifiers', true) + `<p class="small muted">One qualifier per player, 10 questions each. A player's qualifier unlocks at ${QUAL_MIN}% mastered. Win all 11 to reach the Cup. A draw goes to penalties.</p>
    <div class="list">${D.players.map(p => `<button class="li ${U.quals[p.id] ? 'done' : canQual(p.id) ? '' : 'locked'}" onclick="${canQual(p.id) ? `startQualifier('${p.id}')` : `go('#/player/${p.id}')`}">
      <span class="ico">${U.quals[p.id] ? '✓' : canQual(p.id) ? '◆' : '🔒'}</span><span class="grow"><span class="t">${p.pos} · ${esc(pname(p.id))}</span><div class="s">${p.sub} · ${rating(p.id)}% mastered</div></span><span class="s">${U.quals[p.id] ? 'Won' : canQual(p.id) ? 'Play ›' : 'Train to ' + QUAL_MIN + '% ›'}</span></button>`).join('')}</div>`);
}

// ---------- drills ----------
let S = null; // active quiz/match session (in memory)

function scrDrill(id) {
  const d = D.drill[id]; if (!d) return go('#/home');
  const m = countM(d.questions), n = d.questions.length;
  view(topbar(d.title, true) + `
    <span class="tag">${D.P[d.player].pos} · ${esc(pname(d.player))} · ${m}/${n} mastered</span>
    <h2 style="margin:10px 0 12px;font-size:26px">${esc(d.title)}</h2>
    <div class="card brief"><div class="sect" style="margin-top:0">Tactics board</div>${md(d.briefing)}
      ${(d.figures || []).map(f => `<div class="fig"><img src="img/figure-${f}.jpg" alt="Figure ${f}"></div>`).join('')}</div>
    <button class="btn primary" onclick="startDrill('${id}')">${m === n ? 'Sharpen up' : 'Start drill'}<small>${Math.min(6, n)} questions</small></button>
    ${d.video ? `<button class="btn" onclick="go('#/film/${id}')">Film session<small>KE0OG video at 1.5×</small></button>` : ''}`);
}
window.startDrill = (id, only) => {
  const d = D.drill[id];
  let qs = only || [...shuffle(d.questions.filter(q => !mastered(q))), ...shuffle(d.questions.filter(mastered))].slice(0, 6);
  S = { type: 'drill', drill: id, qs, i: 0, right: 0, wrongs: [] };
  drillQ();
};
function drillQ() {
  const d = D.drill[S.drill];
  view(topbar(d.title, true) + `<div class="small muted" style="margin-bottom:8px">Drill · question ${S.i + 1} of ${S.qs.length}</div><div id="qbox"></div>`);
  askQ($('#qbox'), S.qs[S.i], 'drill', ok => {
    if (ok) S.right++; else S.wrongs.push(S.qs[S.i]);
    return { next: () => { S.i++; S.i < S.qs.length ? drillQ() : drillEnd(); } };
  });
}
function drillEnd() {
  const d = D.drill[S.drill], m = countM(d.questions), n = d.questions.length;
  view(topbar(d.title, true) + `<div class="ft"><div class="label">DRILL COMPLETE</div><div class="big num">${S.right}/${S.qs.length}</div>
    <div class="res ${S.wrongs.length ? '' : 'win'}">${m === n ? 'Drill mastered ✓' : m + '/' + n + ' mastered'}</div></div>
    ${S.wrongs.length ? `<p class="small muted" style="text-align:center">${S.wrongs.length} missed. They're now on your penalty list.</p>
      ${d.video ? `<button class="btn primary" onclick="go('#/film/${d.id}')">Film session<small>Watch the KE0OG video, then retake the misses</small></button>` : ''}
      <button class="btn ${d.video ? '' : 'primary'}" onclick='startDrill("${d.id}", ${JSON.stringify(S.wrongs)})'>Retake missed (${S.wrongs.length})</button>` :
      (m < n ? `<button class="btn primary" onclick="startDrill('${d.id}')">Next set</button>` : '')}
    <button class="btn" onclick="go('#/player/${d.player}')">Back to ${esc(pname(d.player))}</button>`);
}

// ---------- film session (YouTube at 1.5x via the IFrame API) ----------
let ytReady = null;
function loadYT() {
  if (!ytReady) ytReady = new Promise(res => {
    window.onYouTubeIframeAPIReady = res;
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  });
  return ytReady;
}
function scrFilm(id) {
  const d = D.drill[id]; if (!d || !d.video) return go('#/drill/' + id);
  const vid = d.video.match(/embed\/([^?]+)/)[1];
  const miss = d.questions.filter(missed);
  view(topbar('Film session', true) + `<span class="tag">${esc(d.title)}</span>
    <h2 style="margin:10px 0 12px;font-size:24px">Film session</h2>
    <div class="video"><div id="yt"></div></div>
    <p class="small muted">Dave Casler, KE0OG: Technician license course. Starts at 1.5× speed; change it in the player's settings.</p>
    ${miss.length ? `<button class="btn primary" onclick='startDrill("${id}", ${JSON.stringify(miss.slice(0, 6))})'>Retake missed (${Math.min(6, miss.length)})</button>` : `<button class="btn primary" onclick="startDrill('${id}')">Start drill</button>`}
    <button class="btn" onclick="go('#/drill/${id}')">Tactics board</button>`);
  loadYT().then(() => {
    if (!$('#yt')) return;
    window.ytp = new YT.Player('yt', { videoId: vid, playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
      events: { onReady: e => e.target.setPlaybackRate(1.5), onStateChange: e => { if (e.data === 1 && e.target.getPlaybackRate() === 1) e.target.setPlaybackRate(1.5); } } });
  });
}

// ---------- the question widget ----------
// onDone(ok) returns {next} — called when the player taps Next
function askQ(box, id, role, onDone) {
  const q = D.q[id];
  const roleTag = { att: '<span class="role att">Attack · score</span>', def: '<span class="role def">Defend · stop them</span>', pen: '<span class="role pen">Penalty</span>', drill: '' }[role] || '';
  box.innerHTML = `<div class="qcard"><div class="qhead">${roleTag}<span class="qid">${q.id} · ${esc(pname(D.qPlayer[id]))}</span></div>
    <div class="qtext">${esc(q.question)}</div>
    ${q.figure ? `<div class="qfig"><img src="img/figure-${q.figure}.jpg" alt="Figure ${q.figure}"></div>` : ''}
    <div id="answers">${'ABCD'.split('').map(L => `<button class="ans" data-l="${L}"><span class="L">${L}</span><span>${esc(q.answers[L])}</span></button>`).join('')}</div>
    <div id="after"></div></div>`;
  box.querySelectorAll('.ans').forEach(b => b.onclick = () => {
    const L = b.dataset.l, ok = L === q.correct;
    rec(id, ok); save();
    box.querySelectorAll('.ans').forEach(x => {
      x.disabled = true;
      if (x.dataset.l === q.correct) x.classList.add('right');
      else if (x === b) x.classList.add('wrong'); else x.classList.add('dim');
    });
    const r = onDone(ok);
    const msg = { att: ok ? 'Goal!' : 'Missed the target', def: ok ? 'Stopped them' : 'They scored', pen: ok ? 'Scored' : 'Saved', drill: ok ? 'Correct' : 'Wrong' }[role];
    $('#after').innerHTML = `<div class="verdict ${ok ? 'ok' : 'no'}">${msg}</div>
      ${ok ? '' : `<p class="small" style="margin:-6px 0 12px">Correct answer: <b>${q.correct}. ${esc(q.answers[q.correct])}</b></p>`}
      <button class="btn primary" id="nextq">Next ›</button>`;
    $('#nextq').onclick = r.next;
    $('#nextq').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
}

// ---------- matches ----------
function examSet(n) { // n questions with the real exam's section weighting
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
  const qs = shuffle(D.playerQs(pid)).slice(0, 10);
  const opp = opponent(false);
  startMatch({ kind: 'qual', pid, opp: opp.code, qs, title: 'Qualifier · ' + pname(pid), pens: 3, ko: true });
};
function startMatch(o) {
  S = { type: 'match', ...o, i: 0, gf: 0, ga: 0, log: [], goals: {}, att: {}, streak: 0, roles: o.qs.map((_, i) => i % 2 ? 'def' : 'att') };
  if (o.kind === 'final') S.roles = o.qs.map(() => 'exam');
  preMatch();
}
function preMatch() {
  const t = teamBy(U.team), o = teamBy(S.opp);
  let scout = '';
  if (S.scouted) scout = `<div class="card small"><b>Scouting report:</b> ${o.name} will attack your weakest players: ${S.scouted.map(p => esc(pname(p)) + ' (' + rating(p) + '%)').join(', ')}.</div>`;
  view(`<div class="ft" style="padding-top:8vh"><div class="label">${esc(S.title).toUpperCase()}</div>
    <div style="font-size:54px;margin:16px 0">${flagEmoji(t.flag)} <span class="head" style="font-size:22px;vertical-align:middle;color:var(--muted)">vs</span> ${flagEmoji(o.flag)}</div>
    <div class="res">${t.name} v ${o.name}</div>
    <p class="small muted">${S.kind === 'final' ? `35 questions, just like the real exam. Get <b>${PASS}</b> right to lift the Cup.` : `${S.qs.length} questions. Attack questions score goals. Defend questions stop theirs.${S.ko ? ' A draw goes to penalties.' : ''}`}</p></div>
    ${scout}
    <button class="btn primary" onclick="matchQ()">Kick off</button>
    <button class="btn" onclick="go('#/home')">Not now</button>`);
}
const minute = () => Math.max(1, Math.round((S.i + 1) * 90 / S.qs.length));
function board() {
  const t = teamBy(U.team), o = teamBy(S.opp);
  if (S.kind === 'final') {
    const right = S.log.filter(l => l.ok).length;
    return `<div class="board"><div class="sc"><div class="tm">${flagEmoji(t.flag)} ${t.code}</div><div class="score num">${right}/${PASS}</div><div class="tm away">${o.code} ${flagEmoji(o.flag)}</div></div>
      <div class="final-meter" style="margin-top:8px"><div class="bar"><i style="width:${right / 35 * 100}%;background:var(--gold)"></i></div></div>
      <div class="meta"><span>The Final</span><span class="clock">Q ${Math.min(S.i + 1, 35)} / 35</span></div></div>`;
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
    return { next: () => { S.i++; S.i < S.qs.length ? matchQ() : fullTime(); } };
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
  penKick();
}
function penDots(arr, n) { let h = ''; for (let i = 0; i < Math.max(n, arr.length); i++) h += `<span class="dot ${arr[i] === 1 ? 'g' : arr[i] === 0 ? 'm' : ''}"></span>`; return h; }
function penKick() {
  const P = S.pen, t = teamBy(U.team), o = teamBy(S.opp);
  view(board() + `<div class="card" style="text-align:center"><div class="head" style="letter-spacing:.2em">Penalty shootout</div>
    <div class="pens"><span class="lbl">${t.code}</span>${penDots(P.us, 5)}</div><div class="pens"><span class="lbl">${o.code}</span>${penDots(P.them, 5)}</div>
    <p class="small muted" style="margin:6px 0 0">Every kick is a question you've missed before.</p></div><div id="qbox"></div>`);
  askQ($('#qbox'), P.qs[P.k % P.qs.length], 'pen', ok => {
    P.us.push(ok ? 1 : 0);
    const n = P.us.length;
    P.them.push(n <= 5 ? P.oppKicks[n - 1] : (Math.random() < 0.6 ? 1 : 0));
    P.k++;
    return { next: () => {
      const us = P.us.reduce((a, b) => a + b, 0), th = P.them.reduce((a, b) => a + b, 0);
      const left = Math.max(0, 5 - n);
      let done = null;
      if (n <= 5) { if (us > th + left) done = 'W'; else if (th > us + left) done = 'L'; else if (n === 5 && us !== th) done = us > th ? 'W' : 'L'; }
      else if (us !== th) done = us > th ? 'W' : 'L';
      if (done) { S.result = done; S.pensScore = us + '–' + th; afterMatch(); } else penKick();
    } };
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
    if (res === 'W') { U.quals[S.pid] = true; headline = qualsWon() === 11 ? 'All 11 qualifiers won. You\'re in the Cup.' : `Qualified · ${qualsWon()}/11`; }
    else headline = 'Not this time. Train up and replay it.';
    buttons = `<button class="btn primary" onclick="go('${qualsWon() === 11 && res === 'W' ? '#/cup' : '#/quals'}')">${qualsWon() === 11 && res === 'W' ? 'To the Cup' : 'Qualifiers'}</button>`;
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
  S = { ...S, type: 'done' };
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
  if (qualsWon() < 11) return go('#/quals');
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
    <button class="btn gold" ${st.id === 'F' && notReady().length ? 'disabled' : ''} onclick="playCup()">Play: ${st.name}<small>${st.id === 'F' ? `35 questions · ${PASS} to win` : '10 questions' + (st.scout ? ' · they target your weakest players' : '')}</small></button>
    <button class="btn" onclick="if(confirm('Abandon this tournament? It will not count.')){U.dropped=[...(U.dropped||[]),U.cup.started];U.cup=null;save();go('#/home')}">Abandon tournament</button>`);
}
window.playCup = () => {
  const c = U.cup, st = STAGES[c.stage];
  if (st.id === 'F' && notReady().length) return scrCup();
  const opp = opponent(c.stage >= 4);
  if (st.id === 'F') {
    const qs = shuffle(examSet(35));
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
  return how === 'WIN' ? 'You won the Cup. Now go win the real one: pass the exam.' : 'Out at the ' + entry.finish.toLowerCase() + '. Your player ratings carry into the next tournament.';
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

// ---------- friendly (practice exam) + penalty practice ----------
function scrFriendly() {
  const opp = opponent(true);
  startMatch({ kind: 'final', friendly: true, opp: opp.code, qs: shuffle(examSet(35)), title: 'Friendly · practice exam' });
}
function friendlyEnd() {
  U.friendlies = [{ date: Date.now(), score: S.right }, ...(U.friendlies || [])].slice(0, 30);
  save();
  view(topbar('Friendly', false) + `<div class="ft"><div class="label">PRACTICE EXAM</div><div class="big num">${S.right}/35</div>
    <div class="res ${S.result === 'W' ? 'win' : 'loss'}">${S.result === 'W' ? 'Pass' : 'Not yet'} · need ${PASS}</div></div>
    ${finalReport()}<button class="btn primary" onclick="go('#/home')">Squad</button>`);
  S = { ...S, type: 'done' };
}
function scrPens() {
  const qs = shuffle(missedAll()).slice(0, 5);
  if (!qs.length) return go('#/home');
  S = { type: 'pp', qs, i: 0, res: [] };
  ppKick();
}
function ppKick() {
  view(topbar('Penalty shots', true) + `<div class="card" style="text-align:center"><div class="head" style="letter-spacing:.2em">Penalty shots</div>
    <div class="pens">${penDots(S.res, S.qs.length)}</div><p class="small muted" style="margin:6px 0 0">Questions you got wrong last time. Score one and it comes off the list.</p></div><div id="qbox"></div>`);
  askQ($('#qbox'), S.qs[S.i], 'pen', ok => { S.res.push(ok ? 1 : 0); return { next: () => { S.i++; S.i < S.qs.length ? ppKick() : ppEnd(); } }; });
}
function ppEnd() {
  const g = S.res.filter(Boolean).length, left = missedAll().length;
  view(topbar('Penalty shots', true) + `<div class="ft"><div class="label">SHOOTOUT OVER</div><div class="big num">${g}/${S.qs.length}</div>
    <div class="pens">${penDots(S.res, S.qs.length)}</div><p class="muted">${left} question${left === 1 ? '' : 's'} still on the penalty list.</p></div>
    ${left ? `<button class="btn primary" onclick="scrPens()">Take five more</button>` : ''}
    <button class="btn" onclick="go('#/home')">Squad</button>`);
}
window.scrPens = scrPens;

// ---------- scoreboard ----------
let BOARD = null;
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
const resWord = r => ({ W: 'W', D: 'D', L: 'L' }[r] || '');
async function scrBoard(uid) {
  if (!useCloud() || !Cloud.user) { view(topbar('Scoreboard', true) + '<p class="muted">Sign in to see the scoreboard.</p>'); return; }
  if (!uid || !BOARD) {
    view(topbar('Scoreboard', true) + '<p class="loading" style="padding:20vh 0">Loading…</p>');
    try { if (syncReady) await Cloud.flush(); BOARD = (await Cloud.board()).sort((a, b) => b.ovr - a.ovr || b.mastered - a.mastered); }
    catch (e) { view(topbar('Scoreboard', true) + '<p class="muted">Could not load the scoreboard. Check your connection.</p>'); return; }
  }
  if (uid) return boardDetail(BOARD.find(r => r.uid === uid));
  view(topbar('Scoreboard', true) + `<p class="small muted">Everyone in the club, ranked by team rating (OVR). Tap a squad for details.</p>
    <div class="list">${BOARD.map((r, i) => { const t = teamBy(r.team) || { flag: 'UN', name: '—' }; const me = r.uid === Cloud.user.uid;
      return `<button class="li" style="${me ? 'border-color:var(--accent)' : ''}" onclick="go('#/board/${r.uid}')">
        <span class="ico head" style="font-size:18px;color:var(--text)">${i + 1}</span>
        <span class="grow"><span class="t">${flagEmoji(t.flag)} ${esc(r.name)}${me ? ' <span class="tag">you</span>' : ''}</span>
          <div class="s">${r.mastered}/409 mastered · ${r.drills}/42 drills · qualifiers ${r.quals}/11</div>
          <div class="s">${r.cup ? '⚽ In the Cup: <b>' + esc(r.cup.stage) + '</b>' : r.best ? 'Best Cup: ' + esc(r.best) : 'Not in the Cup yet'}${r.cupsWon ? ' · 🏆×' + r.cupsWon : ''}${r.lastFriendly != null ? ' · practice exam ' + r.lastFriendly + '/35' : ''}</div>
          <div class="s">Active ${ago(r.updated)}</div></span>
        <span class="head" style="font-size:28px;color:var(--gold)">${r.ovr}</span></button>`; }).join('')}</div>`);
}
function boardDetail(r) {
  if (!r) return go('#/board');
  const t = teamBy(r.team) || { flag: 'UN', name: '—' };
  view(topbar(r.name, true) + `<div class="card" style="display:flex;align-items:center;gap:14px"><span style="font-size:44px">${flagEmoji(t.flag)}</span>
      <div style="flex:1"><div class="head" style="font-size:24px">${esc(r.name)}</div><div class="small muted">${t.name} · active ${ago(r.updated)}</div></div>
      <div style="text-align:center"><div class="head" style="font-size:36px;color:var(--gold);line-height:1">${r.ovr}</div><div class="small muted">OVR</div></div></div>
    <div class="sect">Squad</div><div class="card"><div class="list">${D.players.map(p => { const v = (r.ratings || {})[p.id] || 0;
      return `<div><div style="display:flex;justify-content:space-between" class="small"><span>${p.pos} · ${p.name}</span><span class="rt ${rclass(v)} head">${v}%</span></div><div class="mini"><i style="width:${v}%"></i></div></div>`; }).join('')}</div></div>
    <div class="sect">Training</div><div class="card small">${r.mastered}/409 questions mastered · ${r.drills}/42 drills mastered · ${r.quals}/11 qualifiers won<br>
      Practice exams: ${r.friendlies || 0} taken${r.lastFriendly != null ? ` · last ${r.lastFriendly}/35 · best ${r.bestFriendly}/35` : ''} (pass = ${PASS})</div>
    ${r.cup ? `<div class="sect">Current Cup run</div><div class="card"><div class="list">${r.cup.results.map(x => { const o = teamBy(x.opp);
      return `<div class="small"><b>${x.s}</b> v ${o ? flagEmoji(o.flag) + ' ' + o.name : x.opp} · ${x.score}${x.pens ? ' (pens ' + x.pens + ')' : ''} · ${resWord(x.res)}</div>`; }).join('') || '<div class="small muted">No games played yet.</div>'}
      <div class="small muted">Next: ${esc(r.cup.stage)}</div></div></div>` : ''}
    <div class="sect">Trophy cabinet${r.cupsWon ? ' · 🏆×' + r.cupsWon : ''}</div>
    ${(r.cabinet || []).length ? `<div class="card"><div class="list">${r.cabinet.map(e => `<div class="small"><b style="color:${e.finish === 'Champions' ? 'var(--gold)' : 'var(--text)'}">${esc(e.finish)}</b> · ${new Date(e.date).toLocaleDateString()}
      ${e.semi ? ' · semi ' + e.semi : ''}${e.final ? ' · final ' + e.final : ''}${e.boot ? ' · 👟 ' + esc(e.boot) : ''}</div>`).join('')}</div></div>` : '<p class="small muted">No finished tournaments yet.</p>'}`);
}

// ---------- router ----------
function route() {
  const h = location.hash.slice(2).split('/');
  if (!U && !useCloud()) { const last = LS.get('last', null); if (last && profiles().includes(last)) openProfile(last); }
  if (!U || h[0] === 'who') return scrWho();
  if (!U.team || h[0] === 'team') return scrTeam();
  // leaving a live match by back button just drops it
  switch (h[0]) {
    case 'player': return scrPlayer(h[1]);
    case 'drill': return scrDrill(h[1]);
    case 'film': return scrFilm(h[1]);
    case 'train': return scrTrain();
    case 'quals': return scrQuals();
    case 'cup': return scrCup();
    case 'cabinet': return scrCabinet();
    case 'board': return scrBoard(h[1]);
    case 'friendly': return scrFriendly();
    case 'pens': return scrPens();
    default: return scrHome();
  }
}
window.go = go;
window.addEventListener('hashchange', route);
async function boot() {
  await loadData();
  if (Cloud.enabled) {
    try { await Cloud.init(); } catch (e) { console.warn('cloud unavailable, running local-only', e); cloudDown = true; }
    if (!cloudDown && Cloud.user) {
      const name = Cloud.user.displayName || LS.get('last', 'Player');
      openProfile(name, Cloud.user.uid); route();       // show local copy at once
      await enterAs(name, Cloud.user.uid);            // then merge the cloud copy
    }
  }
  route();
}
boot().catch(e => { $('#app').innerHTML = '<p class="loading">Could not load the question data.<br>' + esc(e.message) + '</p>'; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
