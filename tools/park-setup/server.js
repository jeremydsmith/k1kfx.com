#!/usr/bin/env node
// Park setup: a tiny private web page on the home server that creates a Wavelog station
// location for a POTA park (linked to the active logbook), so qFT8 can pick it. It also takes a
// Ham2K PoLo log and files each contact under its park. No packages.
// Runs on the home server (systemd), reached from the phone over the VPN. Never port-forward it.
//
//   node tools/park-setup/server.js [path/to/settings.env]
//
// settings.env (chmod 600, never commit it), default ~/.k1kfx-parks.env:
//   WAVELOG_URL=http://127.0.0.1:8086
//   WAVELOG_KEY=wl...          a Wavelog API key (Account → API keys) with READ+WRITE access.
//                              Not the v2 token the globe sync uses: that one stays read-only.
// Optional:
//   PORT=8087
//   HOST=0.0.0.0               address to listen on
//   PIN=1234                   asked once per phone, then remembered there
//   TEMPLATE_STATION_ID=12     location to copy callsign, DXCC and zones from
//                              (default: the newest location that has a POTA ref)
//   STATION_POWER=50           watts (default 50)
//   PARKS_URL=https://pota.k1kfx.com/data/parks.json   park list for name search (refreshed daily)
//   QRZ_API_KEY=XXXX-XXXX-XXXX-XXXX   QRZ logbook key: new parks upload to QRZ via Wavelog's
//                              scheduled job (set that job to run nightly). Leave out: QRZ upload off.
//
// Only private addresses may connect (LAN, WireGuard, Tailscale); anything else gets 403.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), crypto = require("crypto");

const envFile = process.argv[2] || path.join(os.homedir(), ".k1kfx-parks.env");
const cfg = Object.assign({}, readEnv(envFile), pick(process.env, ["WAVELOG_URL", "WAVELOG_KEY", "PORT", "HOST", "PIN", "TEMPLATE_STATION_ID", "STATION_POWER", "PARKS_URL", "MOCK_WAVELOG", "QRZ_API_KEY"]));
const PORT = +cfg.PORT || 8087, HOST = cfg.HOST || "0.0.0.0";
const QRZ_KEY = /^\s*([A-F0-9]{4}-){3}[A-F0-9]{4}\s*$/i.test(cfg.QRZ_API_KEY || "") ? cfg.QRZ_API_KEY.trim().toUpperCase() : "";
const PARKS_URL = cfg.PARKS_URL || "https://pota.k1kfx.com/data/parks.json";
const HOME = { lat: 40.8136, lon: -96.7026, state: "US-NE" };
const STATE_DIR = path.join(os.homedir(), ".k1kfx-parks");
const RECENT_FILE = path.join(STATE_DIR, "recent.json");

function readEnv(f) {
  if (!fs.existsSync(f)) return {};
  const o = {};
  fs.readFileSync(f, "utf8").split(/\r?\n/).forEach(l => {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(l);
    if (m) o[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  });
  return o;
}
function pick(o, keys) { const r = {}; keys.forEach(k => { if (o[k]) r[k] = o[k]; }); return r; }
const log = (...a) => console.log(new Date().toISOString().slice(0, 19) + "Z", ...a);
if (!cfg.WAVELOG_URL || !cfg.WAVELOG_KEY) { console.error("WAVELOG_URL and WAVELOG_KEY are needed (in " + envFile + ")"); process.exit(1); }

async function timed(url, opts = {}, ms = 20000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  t.unref();
  return fetch(url, Object.assign({}, opts, { signal: ac.signal }));
}

// ── Geography ──
function grid6(lat, lon) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWX";
  let x = lon + 180, y = lat + 90;
  const f1 = A[Math.floor(x / 20)], f2 = A[Math.floor(y / 10)];
  x %= 20; y %= 10;
  const s1 = Math.floor(x / 2), s2 = Math.floor(y);
  x %= 2; y %= 1;
  return f1 + f2 + s1 + s2 + A[Math.floor(x * 12)].toLowerCase() + A[Math.floor(y * 24)].toLowerCase();
}
function miles(a, b, c, d) {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}
const REF = /^[A-Z0-9]{1,4}-\d{4,5}$/;
// US zones. CQ goes by state; ITU by longitude (zone 6 west of 110°W, 7 to 90°W, 8 east of that).
const CQ3 = "WA OR CA NV ID UT AZ".split(" "), CQ5 = "ME NH VT MA RI CT NY NJ PA DE MD DC VA WV NC SC GA FL".split(" ");
function usZones(state, lon) {
  if (state === "AK") return { cq: "1", itu: lon < -141 ? "1" : "2" };
  if (state === "HI") return { cq: "31", itu: "61" };
  if (!state) return null;
  return { cq: CQ3.includes(state) ? "3" : CQ5.includes(state) ? "5" : "4", itu: lon < -110 ? "6" : lon < -90 ? "7" : "8" };
}
const normRef = s => String(s || "").trim().toUpperCase();

// ── Park list (POTA data that pota.k1kfx.com refreshes nightly) ──
let parks = [], parksAt = 0;
async function loadParks() {
  if (parks.length && Date.now() - parksAt < 24 * 3600e3) return;
  try {
    const r = await timed(PARKS_URL, {}, 30000);
    if (!r.ok) throw new Error("HTTP " + r.status);
    const list = await r.json();
    parks = list.map(p => Object.assign(p, { mi: miles(HOME.lat, HOME.lon, p.latitude, p.longitude), key: (p.reference + " " + p.name).toLowerCase() }));
    parksAt = Date.now();
    log("Park list:", parks.length, "parks");
  } catch (e) { log("Park list failed:", e.message); if (!parks.length) parksAt = 0; }
}
// One park by reference: from the list, else from api.pota.app (parks outside the list's area).
const parkCache = {};
async function park(ref) {
  await loadParks();
  const p = parks.find(x => x.reference === ref);
  if (p) return p;
  if (parkCache[ref]) return parkCache[ref];
  const r = await timed("https://api.pota.app/park/" + encodeURIComponent(ref));
  if (!r.ok) return null;
  const j = await r.json().catch(() => null);
  if (!j || !j.reference) return null;
  return (parkCache[ref] = {
    reference: j.reference, name: j.name + (j.parktypeDesc && !j.name.includes(j.parktypeDesc) ? " " + j.parktypeDesc : ""),
    latitude: j.latitude, longitude: j.longitude, grid: j.grid6 || grid6(j.latitude, j.longitude),
    locationDesc: j.locationDesc || "", activations: null, entityId: j.entityId,
    mi: miles(HOME.lat, HOME.lon, j.latitude, j.longitude)
  });
}
function search(q) {
  q = q.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/);
  const score = p => {
    if (p.reference.toLowerCase() === q) return 0;
    if (p.reference.toLowerCase().startsWith(q) || p.reference.toLowerCase().endsWith("-" + q)) return 1;
    if (!words.every(w => p.key.includes(w))) return 99;
    return p.name.toLowerCase().startsWith(words[0]) ? 2 : 3;
  };
  return parks.map(p => [score(p), p]).filter(x => x[0] < 99)
    .sort((a, b) => Math.min(a[0], 2) - Math.min(b[0], 2) || a[1].mi - b[1].mi) // a typed ref first, then nearest
    .slice(0, 15).map(x => x[1]);
}

// Parks outside the regional list, by name, from POTA's own search (only when the list has few matches).
async function potaSearch(q) {
  try {
    const r = await timed("https://api.pota.app/lookup?search=" + encodeURIComponent(q) + "&size=15", {}, 8000);
    const j = r.ok ? await r.json() : [];
    return (Array.isArray(j) ? j : []).filter(x => x.type === "park" && REF.test(x.value))
      .map(x => ({ reference: x.value, name: String(x.display || "").replace(/^\S+\s+/, ""), locationDesc: x.value.split("-")[0], grid: "", mi: null, activations: null }))
      .sort((a, b) => (b.reference.startsWith("US-") - a.reference.startsWith("US-"))); // US parks first
  } catch (e) { return []; }
}

// Nearest town, for the location's city field (OpenStreetMap; one call per new park).
const townCache = {};
async function town(p) {
  if (p.reference in townCache) return townCache[p.reference];
  try {
    const r = await timed("https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&accept-language=en&lat=" + p.latitude + "&lon=" + p.longitude,
      { headers: { "User-Agent": "k1kfx-park-setup/1.0" } }, 8000);
    const a = (await r.json()).address || {};
    return (townCache[p.reference] = a.city || a.town || a.village || a.hamlet || a.municipality || a.county || "");
  } catch (e) { return ""; }
}

// ── Wavelog (v1 API: /api/station_info/<key>, /api/create_station/<key>) ──
const wl = p => cfg.WAVELOG_URL.replace(/\/+$/, "") + "/index.php/api/" + p + "/" + encodeURIComponent(cfg.WAVELOG_KEY);
async function stations() {
  if (cfg.MOCK_WAVELOG) return mock.list;
  const r = await timed(wl("station_info"));
  const t = await r.text();
  if (!r.ok) throw new Error("Wavelog answered " + r.status + ": " + t.slice(0, 150));
  const j = JSON.parse(t);
  if (!Array.isArray(j)) throw new Error("Wavelog: unexpected station list");
  return j;
}
async function createStation(loc) {
  loc = Object.fromEntries(Object.entries(loc).filter(([, v]) => v !== "" && v != null)); // Wavelog fills in its defaults
  if (cfg.MOCK_WAVELOG) { mock.list.push(Object.assign({ station_id: String(100 + mock.list.length), station_state: loc.state }, loc)); return { status: 201, body: '{"status":"success","imported":1}' }; }
  const r = await timed(wl("create_station"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify([loc]) }, 30000);
  return { status: r.status, body: await r.text() };
}
const mock = { list: [
  { station_id: "1", station_profile_name: "Lincoln", station_callsign: "K1KFX", station_gridsquare: "EN10PR", station_pota: "", station_dxcc: "291", station_cq: "4", station_itu: "7", station_state: "NE" },
  { station_id: "9", station_profile_name: "Pawnee State Recreation Area US-5649", station_callsign: "K1KFX", station_gridsquare: "EN10nu", station_pota: "US-5649", station_dxcc: "291", station_cq: "4", station_itu: "7", station_state: "NE" }
] };
// A location's parks: its POTA field, a POTA SIG, or refs in its name (older locations).
const refsOf = s => [...new Set([s.station_pota, /pota/i.test(s.station_sig || "") ? s.station_sig_info : "", s.station_profile_name]
  .join(" ").toUpperCase().match(/\b[A-Z0-9]{1,4}-\d{4,5}\b/g) || [])];

// The location for exactly these parks: by its POTA field, or (one park) by its name.
function locationFor(list, refs) {
  const key = refs.slice().sort().join(",");
  return list.find(s => String(s.station_pota || "").toUpperCase().split(/[\s,]+/).filter(Boolean).sort().join(",") === key)
    || (refs.length === 1 ? list.find(s => refsOf(s).length === 1 && refsOf(s)[0] === refs[0]) : null) || null;
}

// Parks K1KFX has activated: the ones with contacts in the published log (refreshed hourly).
let activated = new Map(), activatedAt = 0; // park -> set of UTC days with contacts there (POTA counts by UTC day)
async function loadActivated() {
  if (Date.now() - activatedAt < 3600e3) return;
  activatedAt = Date.now();
  try {
    const d = await (await timed("https://k1kfx.com/logs/qsos.json", {}, 30000)).json();
    const m = new Map();
    (d.qsos || []).forEach(q => { if (!q.p || !q.t) return; String(q.p).toUpperCase().split(/[\s,]+/).forEach(p => { if (!m.has(p)) m.set(p, new Set()); m.get(p).add(q.t.slice(0, 10)); }); });
    activated = m;
  } catch (e) { log("Activated parks failed:", e.message); activatedAt = 0; }
}
function template(list) {
  if (cfg.TEMPLATE_STATION_ID) {
    const t = list.find(s => String(s.station_id) === String(cfg.TEMPLATE_STATION_ID));
    if (t) return t;
  }
  const withPota = list.filter(s => refsOf(s).length).sort((a, b) => b.station_id - a.station_id);
  return withPota[0] || list.find(s => s.station_callsign) || null;
}

// ── Setting up: preview, then create ──
async function plan(refsIn) {
  const refs = [...new Set(refsIn.map(normRef))].filter(r => REF.test(r)).slice(0, 6);
  if (!refs.length) throw new Error("No park reference given");
  const found = [];
  for (const r of refs) {
    const p = await park(r);
    if (!p) throw new Error(r + " is not a POTA park");
    found.push(p);
  }
  const list = await stations();
  const tpl = template(list);
  if (!tpl) throw new Error("No Wavelog location to copy settings from (set TEMPLATE_STATION_ID)");
  const same = locationFor(list, refs);
  const partly = found.map(p => ({ ref: p.reference, station: list.find(s => refsOf(s).includes(p.reference)) }))
    .filter(x => x.station).map(x => ({ ref: x.ref, name: x.station.station_profile_name }));
  const first = found[0];
  const city = await town(first);
  const name = found.map(p => p.name).join(" + ") + " " + refs.join(" ");
  const loc = {
    station_profile_name: name,
    station_callsign: tpl.station_callsign,
    station_gridsquare: (first.grid || grid6(first.latitude, first.longitude)).toUpperCase().slice(0, 4) + (first.grid || "").slice(4, 6).toLowerCase(),
    station_city: city,
    state: (first.locationDesc.split(",")[0].split("-")[1] || "").slice(0, 2),
    station_pota: refs.join(","),
    station_dxcc: tpl.station_dxcc || (first.entityId ? String(first.entityId) : "291"),
    station_cq: tpl.station_cq || "",
    station_itu: tpl.station_itu || "",
    station_power: cfg.STATION_POWER || "50",
    // With QRZ_API_KEY set, new parks upload to QRZ through Wavelog's scheduled job ("Enabled", not
    // "Realtime"); schedule that job for the night so the day is reviewed first. Without it: off.
    qrzapikey: QRZ_KEY || "",
    qrzrealtime: QRZ_KEY ? "0" : "-1",
    station_uuid: crypto.randomUUID(),
    link_active_logbook: "1"
  };
  if (!first.reference.startsWith("US-")) { // outside the US: the template's DXCC doesn't apply
    loc.station_dxcc = first.entityId ? String(first.entityId) : first.reference.startsWith("CA-") ? "1" : "";
  }
  const z = first.reference.startsWith("US-") ? usZones(loc.state, first.longitude) : null;
  if (z) { loc.station_cq = z.cq; loc.station_itu = z.itu; }
  else if (loc.state !== String(tpl.station_state || "").toUpperCase()) loc.station_cq = loc.station_itu = ""; // unknown: blank, never wrong
  return {
    parks: found.map(p => ({ ref: p.reference, name: p.name, grid: p.grid, where: p.locationDesc, mi: Math.round(p.mi), activations: p.activations })),
    location: { qrz: !!QRZ_KEY, name, grid: loc.station_gridsquare, city, state: loc.state, callsign: loc.station_callsign, power: loc.station_power, cq: loc.station_cq, itu: loc.station_itu, copiedFrom: tpl.station_profile_name },
    exists: same ? same.station_profile_name : null, partly, loc
  };
}

let recent = [];
try { recent = JSON.parse(fs.readFileSync(RECENT_FILE, "utf8")); } catch (e) {}
function remember(name) {
  recent.unshift({ name, at: new Date().toISOString() });
  recent = recent.slice(0, 20);
  try { fs.mkdirSync(STATE_DIR, { recursive: true }); fs.writeFileSync(RECENT_FILE, JSON.stringify(recent)); } catch (e) {}
}

async function create(refs) {
  const p = await plan(refs);
  if (p.exists) return { ok: true, already: true, name: p.exists };
  const res = await createStation(p.loc);
  let body = {}; try { body = JSON.parse(res.body); } catch (e) {}
  if (res.status === 403) throw new Error("The Wavelog key is read-only: make one with read and write access");
  if (res.status === 401) throw new Error("Wavelog refused the key (" + (body.reason || "401") + ")");
  if (res.status >= 400) throw new Error("Wavelog answered " + res.status + ": " + (body.reason || res.body.slice(0, 150)));
  // Wavelog gives no id back: confirm by our uuid.
  const list = await stations();
  const made = list.find(s => s.station_uuid === p.loc.station_uuid) || list.find(s => s.station_profile_name === p.loc.station_profile_name);
  if (!made) throw new Error("Wavelog answered " + res.status + " (" + (body.status || "?") + ") but the location isn't in its list");
  log("Created", made.station_id, p.loc.station_profile_name);
  remember(p.loc.station_profile_name);
  return { ok: true, name: made.station_profile_name, id: made.station_id };
}

// ── PoLo logs: read the ADIF (whatever the file is called) and file each contact under its park ──
function parseAdif(text) {
  text = String(text || "");
  const eoh = /<eoh>/i.exec(text), tag = /<([a-z0-9_]+)(?::(\d+)(?::[^>]*)?)?>/gi, out = [];
  if (eoh) tag.lastIndex = eoh.index + eoh[0].length;
  let rec = {}, m;
  while ((m = tag.exec(text))) {
    const k = m[1].toLowerCase();
    if (k === "eor") { if (rec.call) out.push(rec); rec = {}; continue; }
    if (m[2] == null) continue;
    rec[k] = text.substr(tag.lastIndex, +m[2]).trim();
    tag.lastIndex += +m[2];
  }
  return out;
}
// Not sent: PoLo's own notes, and our grid. The park's location supplies the grid, and Wavelog skips
// a contact whose MY_GRIDSQUARE differs from it, which happens when the phone's GPS is a grid over.
const DROP = /^(app_|my_gridsquare|my_vucc_grids)/;
const toAdif = q => Object.entries(q).filter(([k, v]) => v && !DROP.test(k)).map(([k, v]) => "<" + k.toUpperCase() + ":" + [...v].length + ">" + v).join("") + "<EOR>";

function poloGroups(files) {
  const groups = new Map(), seen = new Map();
  let total = 0, noPark = 0;
  (Array.isArray(files) ? files : []).slice(0, 20).forEach(f => parseAdif(f).forEach(q => {
    // The same minute, band and mode twice is one contact. PoLo can write one row per park when the other
    // station is at several: keep every park, as a list, since POTA credits each.
    const id = [q.call, q.qso_date, (q.time_on || "").slice(0, 4), q.band, q.submode || q.mode, q.my_pota_ref || q.my_sig_info].join("|").toUpperCase();
    const theirs = x => (x.pota_ref || (/^pota$/i.test(x.sig || "") ? x.sig_info : "") || "").toUpperCase().split(/[\s,]+/).filter(Boolean);
    const had = seen.get(id);
    if (had) {
      const all = [...new Set(theirs(had).concat(theirs(q)))];
      if (all.length) had.pota_ref = all.join(",");
      return;
    }
    seen.set(id, q); total++;
    const mine = q.my_pota_ref || (/^pota$/i.test(q.my_sig || "") ? q.my_sig_info : "") || "";
    const refs = [...new Set(mine.toUpperCase().split(/[\s,]+/).map(r => r.split("@")[0]).filter(r => REF.test(r)))].sort();
    if (!refs.length) { noPark++; return; }
    const key = refs.join(",");
    if (!groups.has(key)) groups.set(key, { refs, qs: [] });
    groups.get(key).qs.push(q);
  }));
  if (!total) throw new Error("No contacts found in that file. In PoLo, export the ADIF.");
  return { groups: [...groups.values()], total, noPark };
}
const when = q => (q.qso_date || "").replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3") + "T" + (q.time_on || "0000").replace(/^(\d\d)(\d\d).*$/, "$1:$2") + ":00Z";
// What Wavelog already has at a location. Its own duplicate check also compares band and mode, so a
// contact corrected in Wavelog (15m to 20m) would come back as new: compare here first, and Wavelog wins.
async function logged(stationId) {
  if (cfg.MOCK_WAVELOG) return [];
  const r = await timed(cfg.WAVELOG_URL.replace(/\/+$/, "") + "/index.php/api/get_contacts_adif", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key: cfg.WAVELOG_KEY, station_id: String(stationId), fetchfromid: 0, output_format: "json", fields: ["CALL", "QSO_DATE", "TIME_ON", "BAND", "MODE"] }) }, 30000);
  const t = await r.text();
  let j = null; try { j = JSON.parse(t); } catch (e) {}
  if (!r.ok || !j || j.status !== "successful") throw new Error("Couldn't check what's already in Wavelog, so nothing was sent: " + ((j && j.reason) || "answer " + r.status));
  return (j.qsos || []).map(q => ({ call: cleanCall(q.CALL), date: String(q.QSO_DATE), time: String(q.TIME_ON), band: String(q.BAND || "").toLowerCase(), mode: String(q.MODE || "").toUpperCase() }));
}
const cleanCall = c => String(c || "").toUpperCase().replace(/Ø/g, "0").trim();
// Splits a park's contacts into new ones and ones Wavelog has, noting where Wavelog's copy differs.
function compare(qs, have) {
  const min = (d, t) => d + String(t || "").slice(0, 4), byCall = new Map(), used = new Set(), fresh = [], kept = [];
  have.forEach(h => byCall.set(h.call + "|" + min(h.date, h.time), h));
  const note = (q, h) => {
    const a = [], b = [], add = (x, y) => { if (x && y && x !== y) { a.push(y); b.push(x); } };
    add(cleanCall(q.call), h.call); add((q.band || "").toLowerCase(), h.band); add((q.mode || "").toUpperCase(), h.mode);
    kept.push(a.length ? h.call + ": keeping Wavelog's " + a.join(" ") + " (PoLo says " + b.join(" ") + ")" : "");
  };
  const rest = qs.filter(q => {
    const h = byCall.get(cleanCall(q.call) + "|" + min(q.qso_date, q.time_on));
    if (h) { used.add(h); note(q, h); }
    return !h;
  });
  // A call fixed in Wavelog: the same second and mode, and no other contact in this file claims it.
  // Times on the exact minute may be typed in by hand, so they don't count as the same second.
  rest.forEach(q => {
    const t = q.time_on || "", h = /^\d{6}$/.test(t) && !t.endsWith("00") &&
      have.find(x => !used.has(x) && x.date === q.qso_date && x.time === t && x.mode === (q.mode || "").toUpperCase());
    if (h) { used.add(h); note(q, h); } else fresh.push(q);
  });
  return { fresh, already: kept.length, notes: kept.filter(Boolean) };
}
async function poloPreview(files) {
  const { groups, total, noPark } = poloGroups(files), list = await stations();
  const out = [];
  for (const g of groups) {
    const loc = locationFor(list, g.refs), p = loc ? null : await park(g.refs[0]).catch(() => null);
    const modes = {}, times = g.qs.map(when).sort();
    g.qs.forEach(q => { const m = (q.submode || q.mode || "?").toUpperCase(); modes[m] = (modes[m] || 0) + 1; });
    const cmp = compare(g.qs, loc ? await logged(loc.station_id) : []);
    out.push({ refs: g.refs, count: g.qs.length, fresh: cmp.fresh.length, already: cmp.already, notes: cmp.notes, modes, first: times[0], last: times[times.length - 1],
      name: loc ? loc.station_profile_name : (p ? p.name + " " : "") + g.refs.join(" "), isNew: !loc });
  }
  return { total, noPark, parks: out.sort((a, b) => (a.first < b.first ? -1 : 1)) };
}
async function postQsos(stationId, adif, count) {
  if (cfg.MOCK_WAVELOG) return { status: 201, body: JSON.stringify({ status: "created", adif_count: count, messages: [""] }) };
  const r = await timed(cfg.WAVELOG_URL.replace(/\/+$/, "") + "/index.php/api/qso", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key: cfg.WAVELOG_KEY, station_profile_id: String(stationId), type: "adif", string: adif }) }, 60000);
  return { status: r.status, body: await r.text() };
}
async function poloSend(files) {
  const { groups, noPark } = poloGroups(files), out = [];
  for (const g of groups) { // one park failing doesn't stop the others; sending again is safe (see logged)
    const res = { name: g.refs.join(" "), added: 0, already: 0, problems: [] };
    out.push(res);
    try {
      let loc = locationFor(await stations(), g.refs);
      if (!loc) { await create(g.refs); loc = locationFor(await stations(), g.refs); }
      if (!loc) throw new Error("no Wavelog location for this park");
      res.name = loc.station_profile_name;
      const cmp = compare(g.qs, await logged(loc.station_id)); // checked again: the preview may be old
      res.already = cmp.already;
      if (!cmp.fresh.length) continue;
      const r = await postQsos(loc.station_id, cmp.fresh.map(toAdif).join(""), cmp.fresh.length);
      let b = null; try { b = JSON.parse(r.body); } catch (e) {}
      if (r.status === 403) throw new Error("The Wavelog key is read-only: make one with read and write access");
      if (!b || b.adif_count == null) throw new Error("Wavelog answered " + r.status + ": " + ((b && b.reason) || r.body.slice(0, 150)));
      // Wavelog answers 400 if anything was skipped, but still saves the rest. One message per skipped contact.
      const msgs = (b.messages || []).join("<br>").split(/<br\s*\/?>/i).map(x => x.replace(/<[^>]*>/g, "").trim()).filter(Boolean);
      res.already += msgs.filter(x => /Duplicate for/i.test(x)).length;
      res.problems = msgs.filter(x => !/Duplicate for/i.test(x));
      res.added = Math.max(0, b.adif_count - msgs.length);
      log("PoLo log:", res.name, "+" + res.added, "already " + res.already, "problems " + res.problems.length);
    } catch (e) {
      res.error = e.name === "AbortError" ? "Timed out reaching Wavelog. Send it again: nothing gets added twice." : e.message;
      log("PoLo log:", res.name, "failed:", res.error);
    }
  }
  return { noPark, parks: out };
}

// ── HTTP ──
function privateAddr(a) {
  a = String(a || "").replace(/^::ffff:/, "");
  if (a === "::1" || a === "127.0.0.1") return true;
  const m = /^(\d+)\.(\d+)\./.exec(a);
  if (m) {
    const x = +m[1], y = +m[2];
    return x === 10 || x === 127 || (x === 192 && y === 168) || (x === 172 && y >= 16 && y <= 31) || (x === 100 && y >= 64 && y <= 127);
  }
  return /^f[cd]/i.test(a) || /^fe80:/i.test(a); // IPv6 unique-local / link-local
}
function send(res, code, obj, type) {
  const body = typeof obj === "string" ? obj : JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": type || "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
  res.end(body);
}
function readBody(req, max = 1e4) {
  return new Promise((ok, bad) => {
    let s = "";
    req.setEncoding("utf8");
    req.on("data", c => { s += c; if (s.length > max) { bad(new Error("too big")); req.destroy(); } });
    req.on("end", () => { try { ok(JSON.parse(s || "{}")); } catch (e) { bad(e); } });
  });
}
const pinOk = req => !cfg.PIN || crypto.timingSafeEqual(Buffer.from(String(req.headers["x-pin"] || "").padEnd(64).slice(0, 64)), Buffer.from(String(cfg.PIN).padEnd(64).slice(0, 64)));
const PAGE = fs.readFileSync(path.join(__dirname, "page.html"), "utf8");
// Icons and the app manifest (bookmarks, home screen, installed app).
const STATIC = {
  "/manifest.webmanifest": "application/manifest+json", "/icon.svg": "image/svg+xml", "/favicon.ico": "image/png",
  "/icon-32.png": "image/png", "/icon-180.png": "image/png", "/apple-touch-icon.png": "image/png",
  "/icon-192.png": "image/png", "/icon-512.png": "image/png"
};
const FILES = { "/favicon.ico": "icon-32.png", "/apple-touch-icon.png": "icon-180.png" };

http.createServer(async (req, res) => {
  if (!privateAddr(req.socket.remoteAddress)) return send(res, 403, { error: "private network only" });
  const u = new URL(req.url, "http://x");
  try {
    if (req.method === "GET" && u.pathname === "/") return send(res, 200, PAGE, "text/html; charset=utf-8");
    if (req.method === "GET" && STATIC[u.pathname]) {
      res.writeHead(200, { "Content-Type": STATIC[u.pathname], "Cache-Control": "max-age=86400" });
      return res.end(fs.readFileSync(path.join(__dirname, FILES[u.pathname] || u.pathname.slice(1))));
    }
    if (!u.pathname.startsWith("/api/")) return send(res, 404, { error: "not found" });
    if (!pinOk(req)) return send(res, 401, { error: "pin" });
    if (req.method === "GET" && u.pathname === "/api/search") {
      await loadParks();
      await loadActivated();
      let list = [], warn = "";
      try { list = await stations(); } catch (e) { warn = "Couldn't read your Wavelog locations: " + e.message; }
      const setUp = new Set(list.flatMap(refsOf));
      const q = (u.searchParams.get("q") || "").trim();
      let found = search(q);
      if (found.length < 5 && q.length >= 3 && !REF.test(q.toUpperCase())) {
        const have = new Set(found.map(p => p.reference));
        found = found.concat((await potaSearch(q)).filter(p => !have.has(p.reference))).slice(0, 15);
      }
      return send(res, 200, { warn, results: found.map(p => ({ ref: p.reference, name: p.name, where: p.locationDesc, grid: p.grid, mi: p.mi == null ? null : Math.round(p.mi), activations: p.activations, setUp: setUp.has(p.reference), mine: activated.has(p.reference) ? activated.get(p.reference).size : 0 })) });
    }
    if (req.method === "GET" && u.pathname === "/api/recent") return send(res, 200, { recent });
    if (req.method === "POST" && u.pathname === "/api/preview") {
      const b = await readBody(req), p = await plan(b.refs || []);
      delete p.loc;
      return send(res, 200, p);
    }
    if (req.method === "POST" && u.pathname === "/api/create") {
      if (req.headers["content-type"] !== "application/json") return send(res, 415, { error: "json only" });
      const b = await readBody(req);
      return send(res, 200, await create(b.refs || []));
    }
    if (req.method === "POST" && (u.pathname === "/api/polo/preview" || u.pathname === "/api/polo/send")) {
      if (req.headers["content-type"] !== "application/json") return send(res, 415, { error: "json only" });
      const b = await readBody(req, 5e6);
      return send(res, 200, await (u.pathname.endsWith("send") ? poloSend : poloPreview)(b.files));
    }
    send(res, 404, { error: "not found" });
  } catch (e) {
    log("Error:", e.message);
    send(res, 400, { error: e.name === "AbortError" ? "Timed out reaching Wavelog or POTA" : e.message });
  }
}).listen(PORT, HOST, () => { log("Park setup on http://" + HOST + ":" + PORT + (cfg.MOCK_WAVELOG ? " (mock Wavelog)" : "")); loadParks(); loadActivated(); });
