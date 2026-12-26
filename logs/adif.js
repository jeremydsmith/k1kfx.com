/* K1KFX Logs: read ADIF from any logger, merge the same contact logged on
   several devices, and turn it into the public qsos.json the globe draws.
   Needs ../globe/geo.js (K1Geo). Works in the browser and in Node. */
(function (root) {
  "use strict";
  var G = root.K1Geo || (typeof require !== "undefined" ? require("../globe/geo.js") : null);

  // ── parse ──
  function parseAdif(text) {
    text = String(text || "");
    var headerEnd = text.search(/<eoh>/i), header = "", body = text;
    if (headerEnd >= 0) { header = text.slice(0, headerEnd); body = text.slice(headerEnd + 5); }
    else {
      // No <EOH>: any text before the first field is a preamble, the rest is records.
      var firstTag = text.search(/<[A-Za-z0-9_]+:\d+/);
      if (firstTag < 0) { header = text; body = ""; }
      else { header = text.slice(0, firstTag); body = text.slice(firstTag); }
    }
    var hdr = readFields(header).fields;
    var program = hdr.programid || "";
    if (!program) {
      var first = header.split(/\r?\n/)[0] || "";
      program = (first.replace(/<.*$/, "").replace(/ADIF Export.*$/i, "").trim()) || "Unknown logger";
    }
    var recs = [], rest = body;
    while (true) {
      var r = readFields(rest, true);
      if (!r.ended) {
        // A last record whose <EOR> went missing still counts if it has a call.
        if (r.fields.call) recs.push(r.fields);
        break;
      }
      if (Object.keys(r.fields).length) recs.push(r.fields);
      rest = rest.slice(r.next);
    }
    // The name ends up in fingerprints, commit messages and file names: keep it short and plain.
    program = program.replace(/[^\w .\/+-]/g, "").replace(/\s+/g, " ").trim().slice(0, 40) || "Unknown logger";
    return { program: program, header: hdr, records: recs };
  }
  // Reads <name:len[:type]>value tokens until <eor> (when stopAtEor) or the end.
  function readFields(s, stopAtEor) {
    var re = /<([A-Za-z0-9_]+)(?::(\d+)(?::[A-Za-z])?)?>/g, f = {}, m;
    while ((m = re.exec(s))) {
      var name = m[1].toLowerCase();
      if (name === "eor") return { fields: f, ended: true, next: re.lastIndex };
      if (name === "eoh") continue;
      var len = m[2] ? +m[2] : 0, start = re.lastIndex;
      var end = valueEnd(s, start, len);
      f[name] = s.slice(start, end);
      re.lastIndex = end;
    }
    return { fields: f, ended: !stopAtEor, next: s.length };
  }
  // ADIF lengths count bytes (UTF-8), but some loggers count characters. Take whichever
  // reading lands just before the next tag, so José or Игорь can't swallow the next field.
  function valueEnd(s, start, len) {
    var byChars = Math.min(s.length, start + len);
    var i = start, b = 0;
    while (i < s.length && b < len) {
      var c = s.codePointAt(i);
      b += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
      i += c > 0xffff ? 2 : 1;
    }
    var byBytes = i;
    if (byBytes === byChars) return byChars;
    function clean(e) { return /^\s*(<|$)/.test(s.slice(e, e + 40)); }
    if (clean(byBytes) && !clean(byChars)) return byBytes;
    if (clean(byChars) && !clean(byBytes)) return byChars;
    return byBytes;
  }

  // ── normalise one record ──
  var BANDS = [[0.1357, 0.1378, "2200m"], [0.472, 0.479, "630m"], [1.8, 2, "160m"], [3.5, 4, "80m"], [5.06, 5.45, "60m"], [7, 7.3, "40m"],
    [10.1, 10.15, "30m"], [14, 14.35, "20m"], [18.068, 18.168, "17m"], [21, 21.45, "15m"], [24.89, 24.99, "12m"], [28, 29.7, "10m"],
    [50, 54, "6m"], [144, 148, "2m"], [222, 225, "1.25m"], [420, 450, "70cm"], [902, 928, "33cm"], [1240, 1300, "23cm"]];
  var BAND_NAMES = {};
  BANDS.forEach(function (b) { BAND_NAMES[b[2]] = 1; });
  var HF = { "2200m": 1, "630m": 1, "160m": 1, "80m": 1, "60m": 1, "40m": 1, "30m": 1, "20m": 1, "17m": 1, "15m": 1, "12m": 1, "10m": 1 };
  function bandFromFreq(f) {
    for (var i = 0; i < BANDS.length; i++) if (f >= BANDS[i][0] && f <= BANDS[i][1]) return BANDS[i][2];
    return "";
  }
  // FREQ should be MHz, but some loggers write kHz (14074) or Hz (14074000).
  function freqMHz(f) {
    if (!f || bandFromFreq(f)) return f;
    if (bandFromFreq(f / 1000)) return f / 1000;
    if (bandFromFreq(f / 1e6)) return f / 1e6;
    return f;
  }
  function normMode(mode, sub, freq, band) {
    mode = String(mode || "").toUpperCase().trim(); sub = String(sub || "").toUpperCase().trim();
    if (sub === "FT4") return "FT4";
    if (mode === "USB" || mode === "LSB" || sub === "USB" || sub === "LSB") return "SSB";
    if (mode === "MFSK" && sub) return sub;
    if (mode === "MFSK" && freq) return digiByFreq(freq) || "MFSK";
    // FreeDV is a submode of DIGITALVOICE; on HF, plain DIGITALVOICE can only be FreeDV.
    if (mode === "FREEDV" || sub === "FREEDV") return "FreeDV";
    if (mode === "DIGITALVOICE") return sub ? sub : ((freq && freq < 30) || HF[band] ? "FreeDV" : "Digital voice");
    return mode || "?";
  }
  // Some logbooks (QRZ) drop FT8/FT4/JS8 to plain MFSK. Their standard dial frequencies tell
  // them apart: a signal sits 0–3.2 kHz above the dial. Where two modes share a dial, no guess.
  var DIALS = {
    FT8: [1.84, 3.573, 5.357, 7.074, 10.136, 14.074, 18.1, 21.074, 24.915, 28.074],
    FT4: [3.575, 7.0475, 10.14, 14.08, 18.104, 21.14, 24.919, 28.18],
    JS8: [3.578, 7.078, 10.13, 14.078, 18.104, 21.078, 24.922, 28.078]
  };
  function digiByFreq(f) {
    var hits = Object.keys(DIALS).filter(function (m) { return DIALS[m].some(function (d) { return f >= d - 0.0001 && f <= d + 0.0032; }); });
    return hits.length === 1 ? hits[0] : "";
  }
  function isoTime(d, t) {
    d = String(d || "").trim();
    if (!/^\d{8}$/.test(d)) return "";
    t = String(t || "0000").replace(/\D/g, "");
    if (t.length === 3 || t.length === 5) t = "0" + t; // 930 → 0930
    while (t.length < 6) t += "0";
    var iso = d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6, 8) + "T" + t.slice(0, 2) + ":" + t.slice(2, 4) + ":" + t.slice(4, 6) + "Z";
    var ms = Date.parse(iso);
    // Reject impossible dates and times (Feb 30, 25:00) instead of publishing them.
    if (isNaN(ms) || new Date(ms).toISOString().slice(0, 19) + "Z" !== iso) return "";
    return iso;
  }
  var AUTO = /qft8|wsjt|jtdx|mshv|ft8cn|js8|jtalert|gridtracker|sdc|decodium/i;

  function normalise(rec, program) {
    var call = String(rec.call || "").toUpperCase().trim();
    var t = isoTime(rec.qso_date, rec.time_on);
    if (!CALL_RE.test(call) || !t) return null;
    var freq = freqMHz(parseFloat(rec.freq) || 0);
    var band = String(rec.band || "").toLowerCase().trim();
    if (!BAND_NAMES[band]) band = bandFromFreq(freq) || band;
    // A band label is trusted over the frequency (a fixed band often keeps the old frequency),
    // except that a VHF/UHF frequency always wins: the log is HF only.
    var fb = bandFromFreq(freq);
    if (fb && !HF[fb]) band = fb;
    var park = String(rec.my_pota_ref || (/pota/i.test(rec.my_sig || "") ? rec.my_sig_info : "") || "").toUpperCase().split(",")[0].trim();
    // The other station's park(s), for park-to-park contacts.
    var theirs = String(rec.pota_ref || (/pota/i.test(rec.sig || "") ? rec.sig_info : "") || "").toUpperCase().split(/[\s,]+/)
      .map(function (r) { return r.replace(/@.*$/, ""); }).filter(function (r) { return REF.test(r); });
    var q = {
      c: call,
      t: t,
      b: band,
      m: normMode(rec.mode, rec.submode, freq, band),
      f: freq || undefined,
      g: G.grid6(rec.gridsquare) || undefined,
      st: shaped("state", rec.state) || undefined,
      d: rec.dxcc && /^\d{1,3}$/.test(String(rec.dxcc).trim()) ? +rec.dxcc : undefined,
      p: REF.test(park) ? park : undefined,
      pp: theirs.length ? theirs.slice(0, 6).join(",") : undefined,
      mg: G.grid4(rec.my_gridsquare) || undefined,
      op: shaped("station_callsign", rec.station_callsign) || shaped("operator", rec.operator) || undefined,
      rs: shaped("rst_sent", rec.rst_sent) || undefined,
      rr: shaped("rst_rcvd", rec.rst_rcvd) || undefined,
      src: [program]
    };
    // Some logbooks drop the submode: an MFSK contact whose comment says JS8 was JS8.
    if (q.m === "MFSK" && /\bJS8/i.test(rec.comment || "")) q.m = "JS8";
    if (!/^[A-Z0-9][A-Z0-9 -]{0,15}$/i.test(q.m)) q.m = "?";
    // One fingerprint per logger copy, so re-uploading a file is recognised even after merging:
    // logger | time | mode | band | a short check of what it says (call, grid, state, park, reports).
    // The band and the check make a copy corrected in the logger count as an edit, not a dupe.
    if (!q.mg && rec.my_lat && rec.my_lon) {
      var la = adifCoord(rec.my_lat), lo = adifCoord(rec.my_lon);
      if (la != null && lo != null) q.mg = G.latLonToGrid(la, lo, 4);
    }
    if (!q.g && rec.lat && rec.lon) {
      var la2 = adifCoord(rec.lat), lo2 = adifCoord(rec.lon);
      if (la2 != null && lo2 != null) q.g = G.latLonToGrid(la2, lo2, 6);
    }
    // At sea or in the air: no state or country (ADIF DXCC 0), and the portable rule below
    // must not throw away the ship's grid.
    if (G.atSea(q.c)) { delete q.st; delete q.d; }
    // W1AW/7WY: the call itself says Wyoming, whatever country the logger made of "7WY".
    var here = G.portableState && G.portableState(q.c);
    if (here) { q.st = here; q.d = 291; }
    // JJ00 is 0°,0° in the Gulf of Guinea: a logbook's "no position", never a real station.
    if (G.grid4(q.g) === "JJ00") delete q.g;
    if (G.grid4(q.mg) === "JJ00") delete q.mg;
    q.fp = [program + "|" + t + "|" + q.m + "|" + band + "|" + contentHash(q)];
    return q;
  }
  function contentHash(q) {
    var s = [q.c, q.g || "", q.st || "", q.p || "", q.rs || "", q.rr || ""].join("|"), h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  // Values must look like what the field holds, so a name typed into OPERATOR (or junk in a
  // signal report) never reaches the public log or archive.
  var CALL_RE = /^(?=.*\d)(?=.*[A-Z])[A-Z0-9\/]{3,20}$/;
  var REF = /^[A-Z0-9]{1,4}-\d{1,6}$/;
  var SHAPE = {
    call: CALL_RE, station_callsign: CALL_RE, operator: CALL_RE,
    rst_sent: /^[+-]?\d{1,3}$/, rst_rcvd: /^[+-]?\d{1,3}$/,
    state: /^[A-Z]{2,3}$/, my_state: /^[A-Z]{2,3}$/,
    qso_date: /^\d{8}$/, qso_date_off: /^\d{8}$/, time_on: /^\d{3,6}$/, time_off: /^\d{3,6}$/,
    band: /^[0-9.]{1,6}(m|cm|mm)$/i, band_rx: /^[0-9.]{1,6}(m|cm|mm)$/i,
    freq: /^\d{1,7}(\.\d{1,9})?$/, freq_rx: /^\d{1,7}(\.\d{1,9})?$/,
    mode: /^[A-Z0-9-]{1,16}$/i, submode: /^[A-Z0-9-]{1,16}$/i, tx_pwr: /^\d{1,5}(\.\d{1,3})?\s*W?$/i,
    dxcc: /^\d{1,3}$/, my_dxcc: /^\d{1,3}$/, cqz: /^\d{1,2}$/, ituz: /^\d{1,2}$/, my_cq_zone: /^\d{1,2}$/, my_itu_zone: /^\d{1,2}$/,
    cont: /^[A-Z]{2}$/i, pfx: /^[A-Z0-9]{1,8}$/i,
    sig: /^[A-Z0-9 _-]{1,16}$/i, my_sig: /^[A-Z0-9 _-]{1,16}$/i,
    sig_info: /^[A-Z0-9\/@,. -]{1,80}$/i, my_sig_info: /^[A-Z0-9\/@,. -]{1,80}$/i,
    pota_ref: /^[A-Z0-9\/@,. -]{1,80}$/i, my_pota_ref: /^[A-Z0-9\/@,. -]{1,80}$/i,
    sota_ref: /^[A-Z0-9\/-]{1,20}$/i, my_sota_ref: /^[A-Z0-9\/-]{1,20}$/i,
    wwff_ref: /^[A-Z0-9-]{1,20}$/i, my_wwff_ref: /^[A-Z0-9-]{1,20}$/i,
    iota: /^[A-Z]{2}-\d{3}$/i, my_iota: /^[A-Z]{2}-\d{3}$/i,
    prop_mode: /^[A-Z0-9-]{1,12}$/i, sat_name: /^[A-Z0-9 -]{1,20}$/i
  };
  // → the trimmed value if it has the right shape, else "".
  function shaped(k, v) {
    v = String(v == null ? "" : v).trim();
    if (/^(call|station_callsign|operator|state|my_state)$/.test(k)) v = v.toUpperCase();
    return v && (!SHAPE[k] || SHAPE[k].test(v)) ? v : "";
  }
  // ADIF location "N041 30.000" → 41.5
  function adifCoord(s) {
    var m = /^([NSEW])(\d{3}) (\d{2}\.\d{3})$/i.exec(String(s || "").trim());
    if (!m) return null;
    var v = +m[2] + +m[3] / 60;
    return /[SW]/i.test(m[1]) ? -v : v;
  }

  // ── merging ──
  var LIVE = /K1KFX Globe live/i;
  var LOOKUP = { qrz: 1, callook: 1 }; // places found by looking the call up, not written in a log
  function score(q) {
    var s = 0;
    if (q.src.some(function (x) { return AUTO.test(x); })) s += 4;
    if (q.g && !LOOKUP[q.q]) s += 2; // a grid the logger itself recorded
    if (q.rs && !/^\+?0$/.test(q.rs)) s += 1;
    // A contact tapped in live mode is a quick note: any real logger's copy beats it.
    if (q.src.length && q.src.every(function (x) { return LIVE.test(x); })) s -= 20;
    return s;
  }
  var FIELDS = ["c", "t", "b", "m", "f", "g", "st", "d", "p", "mg", "op", "rs", "rr"];
  var PLACE = ["la", "lo", "q", "co", "ml", "km"];
  // A looked-up location is a guess about the station's home. Drop it when the other copy has
  // a grid of its own, or writes the call so it says somewhere else (VP2V/WE9G vs WE9G), so the
  // contact is placed again from what the logs say.
  function forgetLookup(q, other) {
    if (!LOOKUP[q.q]) return q;
    var moved = G.locationPart(other.c) !== G.locationPart(q.c);
    if (!moved && !(other.g && !LOOKUP[other.q])) return q;
    var c = Object.assign({}, q);
    ["g", "la", "lo", "q", "km", "co"].forEach(function (k) { delete c[k]; });
    if (moved) { delete c.st; delete c.d; }
    return c;
  }
  function combine(a0, b0) {
    var a = forgetLookup(a0, b0), b = forgetLookup(b0, a0);
    var hi = score(b) > score(a) ? b : a, lo = hi === a ? b : a, out = {};
    FIELDS.forEach(function (k) { var v = hi[k] != null ? hi[k] : lo[k]; if (v != null) out[k] = v; });
    // A call written with its portable prefix (VP2V/WE9G) says more than the bare one.
    if (lo.c.length > hi.c.length && G.callsMatch(lo.c, hi.c)) out.c = lo.c;
    // Likewise a six-character grid in the same square says more than a four-character one.
    if (lo.g && out.g && lo.g.length > out.g.length && G.grid4(lo.g) === G.grid4(out.g)) out.g = lo.g;
    out.src = uniq(hi.src.concat(lo.src));
    out.fp = uniq((hi.fp || []).concat(lo.fp || []));
    PLACE.forEach(function (k) { if (hi[k] != null) out[k] = hi[k]; else if (lo[k] != null) out[k] = lo[k]; });
    if (out.la == null) PLACE.forEach(function (k) { if (k !== "ml") delete out[k]; });
    unplaceIfGridMoved(out, hi.la != null ? hi : lo);
    return out;
  }
  // A better grid arrived: forget the old pin so it is placed again from the grid.
  function unplaceIfGridMoved(out, placed) {
    if (out.la != null && out.g && placed.g !== out.g) { delete out.la; delete out.lo; delete out.q; delete out.km; }
  }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  var msCache = {};
  function ms(t) { var v = msCache[t]; if (v === undefined) v = msCache[t] = Date.parse(t); return v; }
  function minutesApart(a, b) { return Math.abs(ms(a.t) - ms(b.t)) / 60000; }
  function shareSource(a, b) { return a.src.some(function (x) { return b.src.indexOf(x) >= 0; }); }
  var AGGREGATOR = /qrzlog|lotw|clublog|eqsl|hrdlog/i;
  function sharedAreAggregators(a, b) {
    return a.src.filter(function (x) { return b.src.indexOf(x) >= 0; }).every(function (x) { return AGGREGATOR.test(x); });
  }
  function diffParks(a, b) { return !!(a.p && b.p && a.p !== b.p); }

  // Is this the same contact from a different logger? (±10 min, mode may differ)
  function sameContact(kept, inc) {
    if (kept.b !== inc.b || !G.callsMatch(kept.c, inc.c)) return false;
    // Logged at two different parks: two real contacts (a park-to-park or a second activation).
    if (diffParks(kept, inc)) return false;
    // One logger never logs the same contact twice, but an online logbook (QRZ, LoTW…)
    // collects uploads from several loggers, so copies inside it are merged — but only when
    // they are close together, since its times are rounded rather than off by minutes.
    if (shareSource(kept, inc)) {
      if (!sharedAreAggregators(kept, inc)) return false;
      return minutesApart(kept, inc) <= 3;
    }
    return minutesApart(kept, inc) <= 10;
  }
  function brief(q) { return { t: q.t, m: q.m, c: q.c, b: q.b, src: (q.src || []).join(" + ") }; }
  // Fingerprint: logger | time | mode | band | content check. Older ones lack the last part (or two).
  function fpBase(f) { return f.split("|").slice(0, 4).join("|"); }
  function fpProgram(f) { return f.split("|")[0]; }
  function callKeys(c) { return uniq([G.baseCall(c)].concat(String(c).split("/").filter(Boolean))); }

  /* merge(existing, incoming, opts) → { qsos, added, merged, dupes, edited }
     existing: already-published records; incoming: normalised new records.
     opts.separate: { key: true } incoming copies the user chose not to merge
     opts.keepBoth: { key: true } incoming copies the user chose not to treat as an edit
     (key = the copy's fingerprint + "|" + its base call, as in note.key)
     Records get .note = { kind: "merge" | "edit", key, was, now, gap, flag } for the preview. */
  function merge(existing, incoming, opts) {
    opts = opts || {};
    var separate = opts.separate || {}, keepBoth = opts.keepBoth || {};
    var list = [], byFp = {}, byCall = {}, byMinute = {}, consumed = {};
    function index(i) {
      var q = list[i];
      (q.fp || []).forEach(function (f) { byFp[f] = i; });
      callKeys(q.c).forEach(function (k) { (byCall[k] = byCall[k] || []).push(i); });
      var mk = q.t.slice(0, 16);
      (byMinute[mk] = byMinute[mk] || []).push(i);
    }
    existing.forEach(function (q) {
      var c = Object.assign({}, q); c.src = (q.src || []).slice(); c.saved = true; c.savedSrc = c.src.slice();
      // Fingerprints saved before 2026-12-05 had no band: it was the record's own.
      c.fp = (q.fp || []).map(function (f) { return f.split("|").length === 3 ? f + "|" + q.b : f; });
      list.push(c); index(list.length - 1);
    });
    // Every copy in this upload, so a saved contact whose own copy is still in the files is
    // never mistaken for one that was edited away.
    var incFull = {}, incBase = {};
    incoming.forEach(function (q) { q.fp.forEach(function (f) { incFull[f] = 1; incBase[fpBase(f)] = 1; }); });
    function copyStillHere(old, prog) {
      return (old.fp || []).some(function (f) {
        if (fpProgram(f) !== prog) return false;
        return f.split("|").length >= 5 ? !!incFull[f] : !!incBase[f];
      });
    }
    function candidates(inc) {
      var seen = {}, out = [];
      callKeys(inc.c).concat([]).forEach(function (k) { (byCall[k] || []).forEach(function (i) { if (!seen[i]) { seen[i] = 1; out.push(i); } }); });
      return out;
    }
    var stats = { added: 0, merged: 0, dupes: 0, edited: 0 };
    function replaceWithEdit(j, inc, key) {
      var old = list[j];
      var base = forgetLookup(old, inc), out = {};
      FIELDS.forEach(function (k) { var v = inc[k] != null ? inc[k] : base[k]; if (v != null) out[k] = v; });
      out.src = uniq(old.src.concat(inc.src));
      out.fp = uniq((old.fp || []).concat(inc.fp));
      // Same call and grid: the pin stays. Anything else is placed again.
      if (old.c === out.c && old.g === out.g && base.la != null) ["la", "lo", "q", "co", "km"].forEach(function (k) { if (base[k] != null) out[k] = base[k]; });
      out.saved = true; out.savedSrc = old.savedSrc; out.wasEdited = true;
      out.note = { kind: "edit", key: key, was: brief(old), now: brief(inc), gap: minutesApart(old, inc), flag: true };
      list[j] = out; consumed[j] = 1; index(j);
      stats.edited++;
    }
    // Two passes. First every copy that is already in, or that corrects a saved contact from the
    // same logger; then the rest are matched with other loggers' copies or added. So a band fixed
    // in one logger is applied before another logger's copy of that contact looks for its partner.
    var rest = [], seenInc = {};
    incoming.slice().sort(function (a, b) { return a.t < b.t ? -1 : 1; }).forEach(function (inc) {
      var f = inc.fp[0], base = fpBase(f), prog = inc.src[0];
      var key = f + "|" + G.baseCall(inc.c);
      // The same copy twice in this upload (a file dropped twice, a repeated line).
      if (seenInc[f]) { stats.dupes++; return; }
      seenInc[f] = 1;
      // 1. This very copy is already in the log (even if that contact was edited since).
      if (byFp[f] !== undefined) { stats.dupes++; return; }
      var cands = candidates(inc), i, k;
      // An older fingerprint without the content check: nothing more to compare, so a dupe.
      for (i = 0; i < cands.length; i++) {
        k = list[cands[i]];
        if (G.callsMatch(k.c, inc.c) && !diffParks(k, inc) && (k.fp || []).indexOf(base) >= 0) { stats.dupes++; return; }
      }
      // 2. The same logger's copy at the same time, band and mode now says something else
      //    (a fixed grid, report, state or prefix), and the old version isn't in this upload.
      if (!keepBoth[key]) {
        for (i = 0; i < cands.length; i++) {
          var j0 = cands[i]; k = list[j0];
          if (!k.saved || consumed[j0] || !G.callsMatch(k.c, inc.c) || diffParks(k, inc)) continue;
          if (!(k.fp || []).some(function (x) { return fpBase(x) === base; }) || copyStillHere(k, prog)) continue;
          replaceWithEdit(j0, inc, key);
          return;
        }
      }
      // 4. Edited in the logger and exported again: the same logger's saved copy is gone from
      //    this upload, and this one is close to it. A time fix keeps band and mode; a band or
      //    mode fix keeps the time; a callsign fix keeps time (to the second), band and mode.
      if (!keepBoth[key]) {
        var pool = cands.slice();
        if (!/:00Z$/.test(inc.t)) (byMinute[inc.t.slice(0, 16)] || []).forEach(function (x) { if (pool.indexOf(x) < 0) pool.push(x); });
        for (i = 0; i < pool.length; i++) {
          var j = pool[i], old = list[j];
          if (!old.saved || consumed[j] || old.savedSrc.indexOf(prog) < 0 || diffParks(old, inc)) continue;
          if (copyStillHere(old, prog)) continue;
          var sameMin = old.t.slice(0, 16) === inc.t.slice(0, 16), sameBM = old.b === inc.b && old.m === inc.m;
          var ok = G.callsMatch(old.c, inc.c) ? minutesApart(old, inc) <= 10 && (sameMin || sameBM)
            : old.t === inc.t && sameBM && !/:00Z$/.test(inc.t);
          if (!ok) continue;
          replaceWithEdit(j, inc, key);
          return;
        }
      }
      rest.push(inc);
    });
    rest.forEach(function (inc) {
      var key = inc.fp[0] + "|" + G.baseCall(inc.c), cands = candidates(inc), i;
      // 3. The same contact from another logger.
      var best = null, bestDt = 1e9;
      if (!separate[key]) {
        for (i = 0; i < cands.length; i++) {
          if (!sameContact(list[cands[i]], inc)) continue;
          var dt = minutesApart(list[cands[i]], inc);
          if (dt < bestDt) { best = cands[i]; bestDt = dt; }
        }
      }
      if (best != null) {
        var was = list[best];
        list[best] = combine(was, inc);
        ["isNew", "saved", "savedSrc"].forEach(function (x) { if (was[x]) list[best][x] = was[x]; });
        list[best].wasMerged = true;
        list[best].note = { kind: "merge", key: key, was: brief(was), now: brief(inc), gap: bestDt, flag: bestDt > 3 || was.m !== inc.m };
        index(best);
        stats.merged++;
        return;
      }
      var n = Object.assign({}, inc); n.isNew = true;
      list.push(n); index(list.length - 1); stats.added++;
    });
    list.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
    return { qsos: list, added: stats.added, merged: stats.merged, dupes: stats.dupes, edited: stats.edited };
  }

  /* Place each contact and work out where the operator was.
     opts.parks: { "US-13629": "EN10" } known park grids (updated in place)
     opts.qrz(call) → Promise<{grid, lat, lon, dxcc, country, state}|null> (optional)
     opts.parkLookup(ref) → Promise<grid4|null> (optional)
     opts.fallbackGrid: grid for records with no park and no grid of their own
     opts.force: re-place everything, not only records missing a location */
  function locate(qsos, opts) {
    opts = opts || {};
    var parks = opts.parks || {};
    var chain = Promise.resolve();
    qsos.forEach(function (q) {
      chain = chain.then(function () { return placeOne(q, parks, opts); });
    });
    return chain.then(function () { return qsos; });
  }
  var PRECISE = { grid: 1, qrz: 1, callook: 1 };
  function placeOne(q, parks, opts) {
    var needContact = opts.force || q.la == null || q.q === "none" || (opts.improve && !PRECISE[q.q]);
    return Promise.resolve()
      .then(function () {
        // At a park, the park's own location wins: some logbooks (QRZ) stamp the home grid on everything.
        if (!q.p) return;
        if (parks[q.p]) { q.mg = parks[q.p]; return; }
        // Only the POTA site's answer is remembered for the park. If it can't be reached, this
        // record keeps its own grid, and the park is asked about again next time.
        if (!opts.parkLookup) return;
        return opts.parkLookup(q.p).then(function (g) {
          if (g) { parks[q.p] = g; q.mg = g; }
        }, function () {});
      })
      .then(function () {
        // The fallback is for the files being added now, never for contacts already published.
        if (!q.mg && opts.fallbackGrid && (q.isNew || q.wasEdited)) { q.mg = G.grid4(opts.fallbackGrid); q.usedFallback = true; }
        if (!needContact) return;
        // At sea or in the air: only the logged grid says where. No lookup (it finds the home
        // address) and no rough place; with no grid there is no pin.
        if (G.atSea(q.c)) {
          if (q.g) return setContact(q, G.gridToLatLon(q.g), "grid");
          q.q = "none"; delete q.la; delete q.lo; return;
        }
        // A portable station (W1AW/4, VE3/K1ABC) isn't at home: some logbooks fill in the home
        // grid anyway. If it is far from the state the log gives, trust the state instead.
        var portable = q.c.indexOf("/") >= 0, sc = q.st && G.stateCentre(q.st, q.d || (G.prefixLookup(q.c) || {}).dxcc);
        if (q.g && portable && sc && G.distKm([sc.lat, sc.lon], G.gridToLatLon(q.g)) > 900) delete q.g;
        // A grid on the far side of the world from the station's own country is a logging slip
        // (UT3UPR, Ukraine, arrived with FK49, the Dominican Republic): use the country instead.
        if (q.g && gridFarFromCountry(q)) delete q.g;
        if (!q.g && G.baseGrid && G.baseGrid(q.c)) q.g = G.baseGrid(q.c); // a known Antarctic base
        if (q.g) return setContact(q, G.gridToLatLon(q.g), "grid");
        // A lookup finds the home address, which is wrong for a portable call with a known state.
        if (portable && sc) return roughPlace(q);
        if (opts.qrz) {
          return opts.qrz(G.locationPart(q.c) || q.c).then(function (r) {
            // A state or country is worth keeping even when the lookup has no position.
            if (r && !q.d && r.dxcc) q.d = +r.dxcc;
            if (r && !q.st && /^[A-Z]{2,3}$/i.test(r.state || "")) q.st = String(r.state).toUpperCase();
            if (r && (r.grid || r.lat != null)) {
              var g6 = G.grid6(r.grid);
              if (!g6 && r.lat != null && r.lon != null) g6 = G.latLonToGrid(+r.lat, +r.lon, 6);
              if (G.grid4(g6) === "JJ00") g6 = ""; // 0°,0°: the lookup had no real position
              if (g6) { q.g = g6; return setContact(q, G.gridToLatLon(g6), r.how || "qrz"); }
            }
            return roughPlace(q);
          }, function () { return roughPlace(q); });
        }
        return roughPlace(q);
      })
      .then(function () { finish(q); });
  }
  // How far (km) a station can be from the point geo.js keeps for its country, which is often
  // the capital, not the middle. Big countries get more room; Vancouver is 3,450 km from Ottawa.
  var COUNTRY_REACH = { 13: 5000, 1: 5500, 15: 6500, 318: 4000, 327: 5000, 108: 3500, 150: 4000 };
  function gridFarFromCountry(q) {
    var ll = G.gridToLatLon(q.g), e = (q.d && G.entityByDxcc(q.d)) || G.prefixLookup(q.c);
    if (!ll || !e || e.lat == null) return false;
    return G.distKm([e.lat, e.lon], ll) > (COUNTRY_REACH[e.dxcc] || 3000);
  }
  function roughPlace(q) {
    var s = G.stateCentre(q.st, q.d || (G.prefixLookup(q.c) || {}).dxcc);
    if (s) return setContact(q, [s.lat, s.lon], "state");
    var e = (q.d && G.entityByDxcc(q.d)) || null;
    if (e) return setContact(q, [e.lat, e.lon], "dxcc");
    e = G.prefixLookup(q.c);
    if (e) return setContact(q, [e.lat, e.lon], "prefix");
    q.q = "none"; delete q.la; delete q.lo;
  }
  function setContact(q, ll, how) {
    if (!ll) { q.q = "none"; return; }
    q.la = ll[0]; q.lo = ll[1]; q.q = how;
  }
  function finish(q) {
    var e = G.atSea(q.c) ? null : (q.d && G.entityByDxcc(q.d)) || G.prefixLookup(q.c);
    if (!e) { delete q.co; if (G.atSea(q.c)) delete q.d; }
    if (e) { q.co = e.name; if (!q.d && e.dxcc) q.d = e.dxcc; }
    q.usa = q.d ? G.isUSA(q.d) : false;
    q.ml = q.mg ? G.gridToLatLon(q.mg) : undefined;
    if (q.ml && q.la != null) q.km = Math.round(G.distKm(q.ml, [q.la, q.lo]));
    else delete q.km;
  }

  // ── public output: only what the globe needs (no names, comments or exact homes) ──
  var PUBLIC = ["c", "t", "b", "m", "g", "st", "d", "co", "usa", "p", "pp", "mg", "la", "lo", "ml", "km", "q", "rs", "rr", "src", "fp"];
  function publicRecord(q) {
    var o = {};
    PUBLIC.forEach(function (k) { if (q[k] != null && q[k] !== "") o[k] = q[k]; });
    if (o.rs && /^\+?0$/.test(o.rs) && /^\+?0$/.test(o.rr || "")) { delete o.rs; delete o.rr; }
    return o;
  }
  function buildFile(qsos, parks) {
    return {
      v: 1,
      updated: new Date().toISOString(),
      parks: parks || {},
      qsos: qsos.filter(onHF).map(publicRecord) // HF only, whatever came in
    };
  }

  // ── cleaned ADIF for the archive: keep only the fields the log needs ──
  // An allowlist, so free-text fields (QSL_VIA addresses, notes, user fields…) can never slip through.
  var KEEP = {
    call: 1, qso_date: 1, time_on: 1, qso_date_off: 1, time_off: 1, band: 1, band_rx: 1, freq: 1, freq_rx: 1,
    mode: 1, submode: 1, rst_sent: 1, rst_rcvd: 1, tx_pwr: 1, gridsquare: 1, my_gridsquare: 1,
    state: 1, my_state: 1, dxcc: 1, my_dxcc: 1, cqz: 1, ituz: 1, my_cq_zone: 1, my_itu_zone: 1, cont: 1, pfx: 1,
    sig: 1, sig_info: 1, my_sig: 1, my_sig_info: 1, pota_ref: 1, my_pota_ref: 1, sota_ref: 1, my_sota_ref: 1,
    wwff_ref: 1, my_wwff_ref: 1, iota: 1, my_iota: 1, prop_mode: 1, sat_name: 1, station_callsign: 1, operator: 1
  };
  function utf8Len(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.codePointAt(i);
      n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
      if (c > 0xffff) i++;
    }
    return n;
  }
  /* opts.keep(record) → false leaves a record out (e.g. another station's contacts).
     opts.mode(record) → the mode the log uses, so a re-upload of the archive matches it. */
  function cleanAdif(parsed, opts) {
    opts = opts || {};
    var out = "Cleaned for k1kfx.com/logs (only call, time, band, mode, signal reports, rounded grids, states and award references kept)\n<ADIF_VER:5>3.1.5\n<PROGRAMID:" + utf8Len(parsed.program) + ">" + parsed.program + "\n<EOH>\n";
    parsed.records.forEach(function (r) {
      if (opts.keep && !opts.keep(r)) return;
      var rec = Object.assign({}, r);
      // Detected modes that the archive could not otherwise show (JS8 found in a comment).
      var q = normalise(r, parsed.program), m = opts.mode ? opts.mode(r, q) : q && q.m;
      if (q && m && m !== "?" && normMode(rec.mode, rec.submode, q.f, q.b) !== m && String(rec.mode || "").toUpperCase() === "MFSK") rec.submode = m;
      var parts = [];
      Object.keys(rec).forEach(function (k) {
        if (!KEEP[k]) return;
        var v = shaped(k, rec[k]);
        // The other station's grid keeps six characters; K1KFX's own location stays at four.
        if (k === "gridsquare") v = G.grid6(v);
        if (k === "my_gridsquare") v = G.grid4(v);
        if ((k === "gridsquare" || k === "my_gridsquare") && G.grid4(v) === "JJ00") v = "";
        if (v === "") return;
        parts.push("<" + k.toUpperCase() + ":" + utf8Len(v) + ">" + v);
      });
      out += parts.join(" ") + " <EOR>\n";
    });
    return out;
  }

  // The globe is about HF: VHF and up (6m, 2m, 70cm…) is local and stays out of the log.
  function onHF(q) { return !!(q && HF[q.b]); }

  var api = { onHF: onHF, parseAdif: parseAdif, normalise: normalise, merge: merge, locate: locate, buildFile: buildFile, cleanAdif: cleanAdif, publicRecord: publicRecord, PRECISE: PRECISE };
  root.K1Adif = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
