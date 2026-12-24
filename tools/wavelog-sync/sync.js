#!/usr/bin/env node
// Wavelog → k1kfx.com globe. Runs on the home server (cron), not in the browser.
//
// Wavelog is the master log. Each run reads every QSO from Wavelog's API (read-only token),
// rebuilds logs/qsos.json with the same code the /logs/ page uses (HF only, no names or
// comments, K1KFX's own grid at 4 characters), and commits it to GitHub only when Wavelog has
// contacts the globe doesn't. Each commit starts a GitHub Pages build, so fixes and deletions
// made in Wavelog wait and go out with the next new contact (or now, with FORCE=1).
// Places already worked out are reused, so only new stations are looked up (callook.info).
// Each publish also writes log/summary.json (summary.js): the log in plain words, for an AI
// assistant to read; both files go out in one commit.
//
//   node tools/wavelog-sync/sync.js [path/to/settings.env]
//
// settings.env (keep it chmod 600, never commit it):
//   WAVELOG_URL=http://<server>:8086
//   WAVELOG_TOKEN=wl2_...        v2 token with the qso:read scope only
//   GITHUB_TOKEN=github_pat_...  fine-grained, jeremydsmith/k1kfx.com only, Contents: read and write
// Optional:
//   WAVELOG_TOKEN_SAMUEL=wl2_...  same kind of token from KG0ANE's own Wavelog account: his
//                    contacts go to logs/kg0ane.json, for the globe's "Contacts from" switch.
//                    A separate step after K1KFX's, so neither can hold up or change the other
//   GITHUB_REPO=jeremydsmith/k1kfx.com
//   FORCE=1          publish fixes and deletions now, even with no new contacts; also
//                    looks up again the stations that only got a rough (state or country) pin
//   ALLOW_SHRINK=1   allow a run that would drop more than 5 contacts (after deleting in Wavelog)
//   DRY_RUN=out.json write the result to a file instead of GitHub
//   LOCAL_QSOS=path  read the current log from a file instead of GitHub (testing)
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
global.K1Geo = require(path.join(__dirname, "../../globe/geo.js"));
const G = global.K1Geo, A = require(path.join(__dirname, "../../logs/adif.js"));
const S = require(path.join(__dirname, "summary.js"));

const ME = "K1KFX";
const envFile = process.argv[2] || path.join(os.homedir(), ".k1kfx-sync.env");
const cfg = Object.assign({}, readEnv(envFile), pick(process.env, ["WAVELOG_URL", "WAVELOG_TOKEN", "WAVELOG_TOKEN_SAMUEL", "GITHUB_TOKEN", "GITHUB_REPO", "ALLOW_SHRINK", "FORCE", "DRY_RUN", "LOCAL_QSOS"]));
const REPO = cfg.GITHUB_REPO || "jeremydsmith/k1kfx.com";
const QPATH = "logs/qsos.json", SPATH = "log/summary.json";
const OTHERS = [{ call: "KG0ANE", token: "WAVELOG_TOKEN_SAMUEL", path: "logs/kg0ane.json" }];
const FORCE = cfg.FORCE === "1", ALLOW_SHRINK = cfg.ALLOW_SHRINK === "1"; // "0" means off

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
function need(k) { if (!cfg[k]) throw new Error("missing " + k + " (in " + envFile + ")"); return cfg[k]; }
const log = (...a) => console.log(new Date().toISOString().slice(0, 19) + "Z", ...a);

async function timed(url, opts = {}, ms = 20000) {
  // The timer keeps running while the caller reads the body, so a stalled body can't hang the
  // run either (aborting a finished request does nothing). unref: it never holds the process open.
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  t.unref();
  return fetch(url, Object.assign({}, opts, { signal: ac.signal }));
}

// ── Wavelog: all QSOs as ADIF, page by page (ascending id) ──
async function wavelogAdif(key = "WAVELOG_TOKEN") {
  const base = need("WAVELOG_URL").replace(/\/+$/, ""), token = need(key);
  let since = 0, pages = [];
  for (let guard = 0; guard < 200; guard++) {
    const url = base + "/index.php/api/v2/qso?format=adif&per_page=5000&since_id=" + since;
    const r = await timed(url, { headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
    if (!r.ok) throw new Error("Wavelog answered " + r.status + " " + (await r.text()).slice(0, 200));
    const j = await r.json(), d = (j && j.data) || {};
    if (!d.exported || !d.adif) break;
    pages.push(d.adif);
    if (!(+d.lastfetchedid > since)) break;
    since = +d.lastfetchedid;
  }
  return pages;
}

// ── GitHub: read and write logs/qsos.json ──
const gh = (p, opts = {}) => timed("https://api.github.com/repos/" + REPO + p, Object.assign({}, opts, {
  headers: Object.assign({ Authorization: "Bearer " + need("GITHUB_TOKEN"), Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "k1kfx-wavelog-sync" }, opts.headers || {})
}));
async function readCurrent(file = QPATH) {
  if (cfg.LOCAL_QSOS && file !== QPATH) return { json: { parks: {}, qsos: [] }, sha: null };
  if (cfg.LOCAL_QSOS) return { json: JSON.parse(fs.readFileSync(cfg.LOCAL_QSOS, "utf8")), sha: null };
  const r = await gh("/contents/" + file);
  if (r.status === 404) return { json: { parks: {}, qsos: [] }, sha: null };
  if (!r.ok) throw new Error("GitHub read " + r.status);
  const j = await r.json();
  let text = j.content ? Buffer.from(j.content, "base64").toString("utf8") : "";
  if (!text) { // over 1 MB: the contents API leaves content out, so read the blob
    const b = await gh("/git/blobs/" + j.sha);
    if (!b.ok) throw new Error("GitHub blob " + b.status);
    text = Buffer.from((await b.json()).content, "base64").toString("utf8");
  }
  return { json: JSON.parse(text), sha: j.sha };
}
// The previous summary: its park names are reused (null if there is none yet, {} if unreadable).
async function readSummary() {
  if (cfg.LOCAL_QSOS) return null;
  try {
    const r = await gh("/contents/" + SPATH);
    if (r.status === 404) return null;
    if (!r.ok) return {}; // unreadable just now: don't treat it as missing (that would publish every run)
    return JSON.parse(Buffer.from((await r.json()).content || "", "base64").toString("utf8"));
  } catch (e) { return {}; }
}
async function parkNames(refs, old) {
  const names = {};
  ((old && old.outings) || []).forEach(o => o.parks.forEach(p => { if (p.name) names[p.park] = p.name; }));
  for (const ref of refs) {
    if (names[ref]) continue;
    try {
      const r = await timed("https://api.pota.app/park/" + encodeURIComponent(ref), {}, 10000);
      const j = r.ok ? await r.json() : null;
      if (j && j.name) names[ref] = j.name + (j.parktypeDesc && !j.name.includes(j.parktypeDesc) ? " " + j.parktypeDesc : "");
    } catch (e) {}
  }
  return names;
}
// Both files in one commit (one Pages build). The branch update is not forced, so a commit
// that landed meanwhile makes this run fail, and the next run starts again from the new state.
async function writeFiles(files, message) {
  if (cfg.DRY_RUN) {
    files.forEach((f, i) => { const out = f.path !== QPATH && f.path !== SPATH ? cfg.DRY_RUN.replace(/(\.json)?$/, "." + path.basename(f.path)) : i ? cfg.DRY_RUN.replace(/(\.json)?$/, ".summary.json") : cfg.DRY_RUN; fs.writeFileSync(out, f.text); log("dry run: wrote", out); });
    return;
  }
  const who = { name: "K1KFX log sync", email: "280459966+jeremydalesmith-websites@users.noreply.github.com", date: new Date().toISOString() };
  const call = async (p, body, method) => {
    const r = await gh(p, body ? { method: method || "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {});
    if (!r.ok) throw new Error("GitHub " + p + " " + r.status + " " + (await r.text()).slice(0, 200));
    return r.json();
  };
  const ref = await call("/git/ref/heads/main");
  const head = await call("/git/commits/" + ref.object.sha);
  const tree = await call("/git/trees", { base_tree: head.tree.sha, tree: files.map(f => ({ path: f.path, mode: "100644", type: "blob", content: f.text })) });
  const commit = await call("/git/commits", { message, tree: tree.sha, parents: [head.sha], author: who, committer: who });
  await call("/git/refs/heads/main", { sha: commit.sha, force: false }, "PATCH");
}

// ── lookups (callook, POTA park grid) ──
const US = { 291: 1, 6: 1, 110: 1, 202: 1, 9: 1, 103: 1, 123: 1, 166: 1, 182: 1, 285: 1, 297: 1, 515: 1 };
async function callook(call) {
  const e = G.prefixLookup(call);
  if (e && !US[e.dxcc]) return null;
  try {
    const r = await timed("https://callook.info/" + encodeURIComponent(call) + "/json", {}, 8000);
    const j = r.ok ? await r.json() : null;
    if (!j || j.status !== "VALID" || !j.location) return null;
    if (!+j.location.latitude && !+j.location.longitude) j.location = { gridsquare: "" };
    let st = /,\s*([A-Z]{2})\s+\d{5}/.exec((j.address && j.address.line2) || "");
    st = st && G.STATES[st[1]] && !G.CA_PROV[st[1]] ? st[1] : "";
    const dx = st ? (st === "AK" ? 6 : st === "HI" ? 110 : 291) : (e && e.dxcc) || 291;
    return { grid: j.location.gridsquare || "", lat: j.location.latitude != null ? +j.location.latitude : null, lon: j.location.longitude != null ? +j.location.longitude : null, state: st, dxcc: dx, how: "callook" };
  } catch (err) { return null; }
}
async function parkGrid(ref) {
  try {
    const r = await timed("https://api.pota.app/park/" + encodeURIComponent(ref), {}, 8000);
    const j = r.ok ? await r.json() : null;
    return j && j.latitude != null ? G.latLonToGrid(+j.latitude, +j.longitude, 4) : null;
  } catch (err) { return null; }
}

const keyOf = q => q.c + "|" + q.t.slice(0, 16) + "|" + q.b;
const contactKey = q => keyOf(q) + "|" + q.m;
const stable = f => JSON.stringify(Object.assign({}, f, { updated: "" }));

async function main() {
  const pages = await wavelogAdif();
  const fresh = [], seen = new Set();
  let records = 0, notMe = 0, notHF = 0;
  for (const text of pages) {
    const parsed = A.parseAdif(text);
    for (const r of parsed.records) {
      records++;
      const op = String(r.station_callsign || r.operator || "").toUpperCase();
      if (op && !G.callsMatch(op, ME)) { notMe++; continue; }
      const q = A.normalise(r, "Wavelog");
      if (!q) continue;
      if (!A.onHF(q)) { notHF++; continue; }
      const k = keyOf(q) + "|" + q.m;
      if (seen.has(k)) continue;
      seen.add(k);
      fresh.push(q);
    }
  }
  log("Wavelog:", records, "records,", fresh.length, "HF contacts for the globe", notHF ? "(" + notHF + " not HF)" : "", notMe ? "(" + notMe + " other stations)" : "");

  const cur = await readCurrent();
  const old = cur.json.qsos || [];
  if (!fresh.length && old.length) throw new Error("Wavelog returned no contacts; leaving the globe alone");
  if (old.length - fresh.length > 5 && !ALLOW_SHRINK) {
    throw new Error("Wavelog has " + fresh.length + " contacts but the globe has " + old.length + ". If you deleted them on purpose, run once with ALLOW_SHRINK=1.");
  }

  // Reuse placements already worked out, so known stations are not looked up again.
  const before = new Map();
  old.forEach(o => { const k = keyOf(o); if (!before.has(k)) before.set(k, o); });
  let reused = 0;
  for (const q of fresh) {
    const o = before.get(keyOf(q));
    // A ship or plane (/MM, /AM) is placed from its logged grid only, never from an old home lookup.
    if (!o || G.atSea(q.c)) continue;
    // A state or province found earlier (Wavelog may not have one) is kept. This also means a
    // state blanked in Wavelog comes back; correct it there instead of clearing it.
    if (!q.st && o.st) q.st = o.st;
    if (!q.d && o.d) q.d = o.d;
    if (o.la == null || q.g) continue; // a logged grid always wins
    if (FORCE && !A.PRECISE[o.q]) continue; // a rough pin: look the station up again
    q.la = o.la; q.lo = o.lo; q.q = o.q;
    if (o.g) q.g = o.g;
    reused++;
  }
  // A US state code that isn't a real state (a typo like "0R", carried over from an old upload)
  // is dropped, so the lookup below can find the right one.
  let badStates = 0;
  for (const q of fresh) if (q.st && [291, 6, 110].includes(q.d) && !G.stateCentre(q.st, q.d)) { delete q.st; badStates++; }
  if (badStates) log("dropped", badStates, "state code" + (badStates === 1 ? "" : "s") + " that aren't US states");
  const parks = Object.assign({}, cur.json.parks || {});
  await A.locate(fresh, { parks, qrz: callook, parkLookup: parkGrid });
  fresh.sort((a, b) => a.t < b.t ? -1 : a.t > b.t ? 1 : 0);

  const had = new Set(old.map(contactKey));
  const publishing = FORCE || fresh.some(q => !had.has(contactKey(q)));
  // qFT8 logs a grid but no state, and a logged grid needs no lookup to place the pin, so those
  // US contacts never got a state and didn't count toward "US states". Before a publish, look
  // the state up (callook, home address) for US contacts that still have none. Only when
  // publishing, so a call callook can't place isn't asked about every 10 minutes. Portable calls
  // (W1ABC/4) are skipped: their home state isn't where they were.
  if (publishing) {
    let filled = 0;
    for (const q of fresh) {
      if (q.st || !q.usa || q.c.indexOf("/") >= 0 || G.atSea(q.c)) continue;
      const r = await callook(q.c);
      if (!r || !r.state) continue;
      // The address is home; the logged grid is where they were. If they disagree badly (W2MM:
      // Georgia address, grid on the Maine line), leave the state empty rather than guess.
      const sc = G.stateCentre(r.state, q.d);
      if (q.g && sc && G.distKm([sc.lat, sc.lon], G.gridToLatLon(q.g)) > 900) continue;
      q.st = r.state; filled++;
    }
    if (filled) log("looked up", filled, "missing state" + (filled === 1 ? "" : "s"));
  }

  const file = A.buildFile(fresh, parks);
  const oldSummary = await readSummary();
  if (stable(file) === stable(cur.json) && (oldSummary || cfg.LOCAL_QSOS)) { log("no change (" + file.qsos.length + " contacts)"); return; }
  const newOnes = file.qsos.filter(q => !had.has(contactKey(q))).length;
  const freshKeys = new Set(file.qsos.map(contactKey));
  const gone = old.filter(o => !freshKeys.has(contactKey(o)));
  if (!newOnes && !FORCE && (oldSummary || cfg.LOCAL_QSOS)) { // the first summary goes out at once
    log("no new contacts (" + file.qsos.length + "); fixes or deletions wait for the next new contact, or run with FORCE=1");
    return;
  }
  const added = file.qsos.length - old.length;
  const msg = "Log: sync from Wavelog (" + file.qsos.length + " contacts, " + newOnes + " new" + (added !== newOnes ? ", " + (added > 0 ? "+" : "") + added + " overall" : "") + ")";
  if (gone.length) log("dropping (no longer in Wavelog):", gone.map(o => o.c + " " + o.t.slice(0, 16)).join(", "));
  const names = await parkNames([...new Set(file.qsos.map(q => q.p).filter(Boolean))], oldSummary);
  await writeFiles([{ path: QPATH, text: JSON.stringify(file) }, { path: SPATH, text: JSON.stringify(S.build(file, names), null, 1) }], msg);
  log(msg, "| reused", reused, "known places");
}

// ── another operator's log, into a file of its own (never K1KFX's log or summary) ──
async function syncOther(o) {
  if (!cfg[o.token]) return;
  const fresh = [], seen = new Set();
  let records = 0, notHF = 0, notThem = 0;
  for (const text of await wavelogAdif(o.token)) {
    for (const r of A.parseAdif(text).records) {
      records++;
      // Only contacts that plainly say they are theirs.
      if (!G.callsMatch(String(r.station_callsign || r.operator || "").toUpperCase(), o.call)) { notThem++; continue; }
      const q = A.normalise(r, "Wavelog");
      if (!q) continue;
      if (!A.onHF(q)) { notHF++; continue; }
      if (seen.has(contactKey(q))) continue;
      seen.add(contactKey(q));
      fresh.push(q);
    }
  }
  log(o.call + ":", records, "records,", fresh.length, "HF contacts", notHF ? "(" + notHF + " not HF)" : "", notThem ? "(" + notThem + " other stations)" : "");
  const cur = (await readCurrent(o.path)).json, old = cur.qsos || [];
  if (!fresh.length && !old.length) return;
  if (!ALLOW_SHRINK && (!fresh.length || old.length - fresh.length > 5)) throw new Error("Wavelog has " + fresh.length + " contacts but the globe has " + old.length + "; leaving it alone");
  const had = new Map(old.map(q => [contactKey(q), q]));
  const newOnes = fresh.filter(q => !had.has(contactKey(q))).length;
  if (!newOnes && !FORCE) { log(o.call + ": no new contacts"); return; }
  for (const q of fresh) {
    const was = had.get(contactKey(q));
    if (was && !q.st && was.st && !G.atSea(q.c)) q.st = was.st;
    if (q.st && [291, 6, 110].includes(q.d) && !G.stateCentre(q.st, q.d)) delete q.st;
  }
  const parks = Object.assign({}, cur.parks || {});
  await A.locate(fresh, { parks, qrz: callook, parkLookup: parkGrid });
  for (const q of fresh) { // a missing US state, as in main()
    if (q.st || !q.usa || q.c.indexOf("/") >= 0 || G.atSea(q.c)) continue;
    const r = await callook(q.c), sc = r && r.state && G.stateCentre(r.state, q.d);
    if (sc && !(q.g && G.distKm([sc.lat, sc.lon], G.gridToLatLon(q.g)) > 900)) q.st = r.state;
  }
  fresh.sort((a, b) => a.t < b.t ? -1 : a.t > b.t ? 1 : 0);
  const msg = "Log: sync " + o.call + " from Wavelog (" + fresh.length + " contacts, " + newOnes + " new)";
  await writeFiles([{ path: o.path, text: JSON.stringify(A.buildFile(fresh, parks)) }], msg);
  log(msg);
}

(async () => {
  try { await main(); } catch (e) { log("ERROR", e.message); process.exitCode = 1; }
  for (const o of OTHERS) {
    try { await syncOther(o); } catch (e) { log(o.call, "ERROR", e.message); process.exitCode = 1; }
  }
})();
