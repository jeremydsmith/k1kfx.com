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
    return { program: program.replace(/\s+/g, " ").trim(), header: hdr, records: recs };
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
    // FreeDV is a submode of DIGITALVOICE; on HF, plain DIGITALVOICE can only be FreeDV.
    if (mode === "FREEDV" || sub === "FREEDV") return "FreeDV";
    if (mode === "DIGITALVOICE") return sub ? sub : ((freq && freq < 30) || HF[band] ? "FreeDV" : "Digital voice");
    return mode || "?";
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
    if (!call || !t) return null;
    var freq = freqMHz(parseFloat(rec.freq) || 0);
    var band = String(rec.band || "").toLowerCase().trim();
    if (!BAND_NAMES[band]) band = bandFromFreq(freq) || band;
    var park = String(rec.my_pota_ref || (/pota/i.test(rec.my_sig || "") ? rec.my_sig_info : "") || "").toUpperCase().split(",")[0].trim();
    var q = {
      c: call,
      t: t,
      b: band,
      m: normMode(rec.mode, rec.submode, freq, band),
      f: freq || undefined,
      g: G.grid6(rec.gridsquare) || undefined,
      st: String(rec.state || "").toUpperCase() || undefined,
      d: rec.dxcc ? +rec.dxcc : undefined,
      p: park || undefined,
      mg: G.grid4(rec.my_gridsquare) || undefined,
      op: String(rec.station_callsign || rec.operator || "").toUpperCase() || undefined,
      rs: rec.rst_sent || undefined,
      rr: rec.rst_rcvd || undefined,
      src: [program]
    };
    // Some logbooks drop the submode: an MFSK contact whose comment says JS8 was JS8.
    if (q.m === "MFSK" && /\bJS8/i.test(rec.comment || "")) q.m = "JS8";
    // One fingerprint per logger copy, so re-uploading a file is recognised even after merging.
    // The band is part of it, so a copy whose band was corrected in the logger counts as an edit, not a dupe.
    q.fp = [program + "|" + t + "|" + q.m + "|" + band];
    if (!q.mg && rec.my_lat && rec.my_lon) {
      var la = adifCoord(rec.my_lat), lo = adifCoord(rec.my_lon);
      if (la != null && lo != null) q.mg = G.latLonToGrid(la, lo, 4);
    }
    if (!q.g && rec.lat && rec.lon) {
      var la2 = adifCoord(rec.lat), lo2 = adifCoord(rec.lon);
      if (la2 != null && lo2 != null) q.g = G.latLonToGrid(la2, lo2, 6);
    }
    // JJ00 is 0°,0° in the Gulf of Guinea: a logbook's "no position", never a real station.
    if (G.grid4(q.g) === "JJ00") delete q.g;
    if (G.grid4(q.mg) === "JJ00") delete q.mg;
    return q;
  }
  // ADIF location "N041 30.000" → 41.5
  function adifCoord(s) {
    var m = /^([NSEW])(\d{3}) (\d{2}\.\d{3})$/i.exec(String(s || "").trim());
    if (!m) return null;
    var v = +m[2] + +m[3] / 60;
    return /[SW]/i.test(m[1]) ? -v : v;
  }

  // ── merging ──
  function score(q) {
    var s = 0;
    if (q.src.some(function (x) { return AUTO.test(x); })) s += 4;
    if (q.g) s += 2;
    if (q.rs && !/^\+?0$/.test(q.rs)) s += 1;
    return s;
  }
  var FIELDS = ["c", "t", "b", "m", "f", "g", "st", "d", "p", "mg", "op", "rs", "rr"];
  function combine(a, b) {
    var hi = score(b) > score(a) ? b : a, lo = hi === a ? b : a, out = {};
    FIELDS.forEach(function (k) { var v = hi[k] != null ? hi[k] : lo[k]; if (v != null) out[k] = v; });
    // A call written with its portable prefix (VP2V/WE9G) says more than the bare one.
    if (lo.c.length > hi.c.length && G.callsMatch(lo.c, hi.c)) out.c = lo.c;
    // Likewise a six-character grid in the same square says more than a four-character one.
    if (lo.g && out.g && lo.g.length > out.g.length && G.grid4(lo.g) === G.grid4(out.g)) out.g = lo.g;
    out.src = uniq(hi.src.concat(lo.src));
    out.fp = uniq((hi.fp || []).concat(lo.fp || []));
    ["la", "lo", "q", "co", "ml", "km"].forEach(function (k) { if (hi[k] != null) out[k] = hi[k]; else if (lo[k] != null) out[k] = lo[k]; });
    unplaceIfGridMoved(out, hi.la != null ? hi : lo);
    return out;
  }
  // A better grid arrived: forget the old pin so it is placed again from the grid.
  function unplaceIfGridMoved(out, placed) {
    if (out.la != null && out.g && placed.g !== out.g) { delete out.la; delete out.lo; delete out.q; delete out.km; }
  }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function minutesApart(a, b) { return Math.abs(Date.parse(a.t) - Date.parse(b.t)) / 60000; }
  function shareSource(a, b) { return a.src.some(function (x) { return b.src.indexOf(x) >= 0; }); }
  var AGGREGATOR = /qrzlog|lotw|clublog|eqsl|hrdlog/i;
  function sharedAreAggregators(a, b) {
    return a.src.filter(function (x) { return b.src.indexOf(x) >= 0; }).every(function (x) { return AGGREGATOR.test(x); });
  }

  // Decide what an incoming record is relative to one already kept.
  //  "dupe"  – the same record uploaded again (same logger, same call/band/mode, same minute)
  //  "merge" – the same contact from a different logger (±10 min, mode may differ)
  function relation(kept, inc) {
    if (kept.b !== inc.b || !G.callsMatch(kept.c, inc.c)) return null;
    if (kept.fp && inc.fp && kept.fp.indexOf(inc.fp[0]) >= 0) return "dupe";
    // Logged at two different parks: two real contacts (a park-to-park or a second activation).
    if (kept.p && inc.p && kept.p !== inc.p) return null;
    // One logger never logs the same contact twice, but an online logbook (QRZ, LoTW…)
    // collects uploads from several loggers, so copies inside it are merged — but only when
    // they are close together, since its times are rounded rather than off by minutes.
    if (shareSource(kept, inc)) {
      if (!sharedAreAggregators(kept, inc)) return null;
      return minutesApart(kept, inc) <= 3 ? "merge" : null;
    }
    return minutesApart(kept, inc) <= 10 ? "merge" : null;
  }
  function brief(q) { return { t: q.t, m: q.m, c: q.c, b: q.b, src: (q.src || []).join(" + ") }; }

  /* merge(existing, incoming, opts) → { qsos, added, merged, dupes, edited }
     existing: already-published records; incoming: normalised new records.
     opts.separate: { fp: true } incoming copies the user chose not to merge
     opts.keepBoth: { fp: true } incoming copies the user chose not to treat as an edit
     Records get .note = { kind: "merge" | "edit", key, was, now, gap, flag } for the preview. */
  function merge(existing, incoming, opts) {
    opts = opts || {};
    var separate = opts.separate || {}, keepBoth = opts.keepBoth || {};
    var list = existing.map(function (q) {
      var c = Object.assign({}, q); c.src = (q.src || []).slice(); c.saved = true; c.savedSrc = c.src.slice();
      // Fingerprints saved before 2026-12-05 had no band: it was the record's own.
      c.fp = (q.fp || []).map(function (f) { return f.split("|").length === 3 ? f + "|" + q.b : f; });
      return c;
    });
    var stats = { added: 0, merged: 0, dupes: 0, edited: 0 };
    incoming.slice().sort(function (a, b) { return a.t < b.t ? -1 : 1; }).forEach(function (inc) {
      var key = inc.fp[0];
      var best = null, bestRel = null, bestDt = 1e9;
      for (var i = 0; i < list.length; i++) {
        var rel = relation(list[i], inc);
        if (!rel) continue;
        if (rel === "merge" && separate[key]) continue;
        var dt = minutesApart(list[i], inc);
        if (rel === "dupe") { best = i; bestRel = rel; break; }
        if (dt < bestDt) { best = i; bestRel = rel; bestDt = dt; }
      }
      // An older copy of a contact that was since edited (band or mode corrected) is a dupe too.
      if (bestRel !== "dupe" && list.some(function (k) { return k.fp && k.fp.indexOf(key) >= 0 && G.callsMatch(k.c, inc.c); })) bestRel = "dupe";
      if (bestRel === "dupe") { stats.dupes++; return; }
      if (bestRel === "merge") {
        var was = list[best];
        var gap = minutesApart(was, inc);
        list[best] = combine(was, inc);
        ["isNew", "saved", "savedSrc"].forEach(function (k) { if (was[k]) list[best][k] = was[k]; });
        list[best].wasMerged = true;
        list[best].note = { kind: "merge", key: key, was: brief(was), now: brief(inc), gap: gap, flag: gap > 3 || was.m !== inc.m };
        stats.merged++;
        return;
      }
      // Same logger, same station, within 10 minutes of a saved contact, but not the same
      // copy: almost always the contact was edited in the logger and exported again.
      if (!keepBoth[key]) {
        for (var j = 0; j < list.length; j++) {
          var old = list[j];
          if (!old.saved || old.savedSrc.indexOf(inc.src[0]) < 0 || !G.callsMatch(old.c, inc.c) || minutesApart(old, inc) > 10) continue;
          if (old.p && inc.p && old.p !== inc.p) continue;
          var out = {};
          FIELDS.forEach(function (k) { var v = inc[k] != null ? inc[k] : old[k]; if (v != null) out[k] = v; });
          out.src = uniq(old.src.concat(inc.src));
          out.fp = uniq((old.fp || []).concat(inc.fp));
          if (old.c !== inc.c || old.g !== out.g) { /* placed again below */ } else ["la", "lo", "q", "co", "km"].forEach(function (k) { if (old[k] != null) out[k] = old[k]; });
          out.saved = true; out.savedSrc = old.savedSrc; out.wasEdited = true;
          out.note = { kind: "edit", key: key, was: brief(old), now: brief(inc), gap: minutesApart(old, inc), flag: true };
          list[j] = out;
          stats.edited++;
          return;
        }
      }
      var n = Object.assign({}, inc); n.isNew = true;
      list.push(n); stats.added++;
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
        if (!opts.parkLookup) { if (q.mg) parks[q.p] = q.mg; return; }
        return opts.parkLookup(q.p).then(function (g) {
          if (g) { parks[q.p] = g; q.mg = g; } else if (q.mg) parks[q.p] = q.mg;
        }, function () { if (q.mg) parks[q.p] = q.mg; });
      })
      .then(function () {
        // The fallback is for the files being added now, never for contacts already published.
        if (!q.mg && opts.fallbackGrid && (q.isNew || q.wasEdited)) { q.mg = G.grid4(opts.fallbackGrid); q.usedFallback = true; }
        if (!needContact) return;
        if (q.g) return setContact(q, G.gridToLatLon(q.g), "grid");
        if (opts.qrz) {
          return opts.qrz(G.locationPart(q.c) || q.c).then(function (r) {
            if (r && (r.grid || r.lat != null)) {
              if (!q.d && r.dxcc) q.d = +r.dxcc;
              if (!q.st && r.state) q.st = String(r.state).toUpperCase();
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
    var e = (q.d && G.entityByDxcc(q.d)) || G.prefixLookup(q.c);
    if (e) { q.co = e.name; if (!q.d && e.dxcc) q.d = e.dxcc; }
    q.usa = q.d ? G.isUSA(q.d) : false;
    q.ml = q.mg ? G.gridToLatLon(q.mg) : undefined;
    if (q.ml && q.la != null) q.km = Math.round(G.distKm(q.ml, [q.la, q.lo]));
    else delete q.km;
  }

  // ── public output: only what the globe needs (no names, comments or exact homes) ──
  var PUBLIC = ["c", "t", "b", "m", "g", "st", "d", "co", "usa", "p", "mg", "la", "lo", "ml", "km", "q", "rs", "rr", "src", "fp"];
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
      qsos: qsos.map(publicRecord)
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
        var v = String(rec[k] == null ? "" : rec[k]).trim();
        // The other station's grid keeps six characters; K1KFX's own location stays at four.
        if (k === "gridsquare") v = G.grid6(v);
        if (k === "my_gridsquare") v = G.grid4(v);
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
