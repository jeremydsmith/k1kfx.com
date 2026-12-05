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
    else if (text.trim().charAt(0) !== "<") { header = text; body = ""; }
    var hdr = readFields(header).fields;
    var program = hdr.programid || "";
    if (!program) {
      var first = header.split(/\r?\n/)[0] || "";
      program = (first.replace(/<.*$/, "").replace(/ADIF Export.*$/i, "").trim()) || "Unknown logger";
    }
    var recs = [], rest = body;
    while (true) {
      var r = readFields(rest, true);
      if (!r.ended) break;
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
      var len = m[2] ? +m[2] : 0;
      f[name] = s.substr(re.lastIndex, len);
      re.lastIndex += len;
    }
    return { fields: f, ended: !stopAtEor, next: s.length };
  }

  // ── normalise one record ──
  var BANDS = [[1.8, 2, "160m"], [3.5, 4, "80m"], [5.06, 5.45, "60m"], [7, 7.3, "40m"], [10.1, 10.15, "30m"], [14, 14.35, "20m"],
    [18.068, 18.168, "17m"], [21, 21.45, "15m"], [24.89, 24.99, "12m"], [28, 29.7, "10m"], [50, 54, "6m"], [144, 148, "2m"], [420, 450, "70cm"]];
  function bandFromFreq(f) {
    for (var i = 0; i < BANDS.length; i++) if (f >= BANDS[i][0] && f <= BANDS[i][1]) return BANDS[i][2];
    return "";
  }
  function normMode(mode, sub, freq) {
    mode = String(mode || "").toUpperCase(); sub = String(sub || "").toUpperCase();
    if (sub === "FT4") return "FT4";
    if (mode === "USB" || mode === "LSB" || sub === "USB" || sub === "LSB") return "SSB";
    if (mode === "MFSK" && sub) return sub;
    // FreeDV is a submode of DIGITALVOICE; on HF, plain DIGITALVOICE can only be FreeDV.
    if (mode === "FREEDV" || sub === "FREEDV") return "FreeDV";
    if (mode === "DIGITALVOICE") return sub ? sub : (freq && freq < 30 ? "FreeDV" : "Digital voice");
    return mode || "?";
  }
  function isoTime(d, t) {
    if (!/^\d{8}$/.test(d || "")) return "";
    t = String(t || "0000").replace(/\D/g, "");
    while (t.length < 6) t += "0";
    return d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6, 8) + "T" + t.slice(0, 2) + ":" + t.slice(2, 4) + ":" + t.slice(4, 6) + "Z";
  }
  var AUTO = /qft8|wsjt|jtdx|mshv|ft8cn|js8|jtalert|gridtracker|sdc|decodium/i;

  function normalise(rec, program) {
    var call = String(rec.call || "").toUpperCase().trim();
    var t = isoTime(rec.qso_date, rec.time_on);
    if (!call || !t) return null;
    var freq = parseFloat(rec.freq) || 0;
    var band = String(rec.band || "").toLowerCase() || bandFromFreq(freq);
    var park = String(rec.my_pota_ref || (/pota/i.test(rec.my_sig || "") ? rec.my_sig_info : "") || "").toUpperCase().split(",")[0].trim();
    var q = {
      c: call,
      t: t,
      b: band,
      m: normMode(rec.mode, rec.submode, freq),
      f: freq || undefined,
      g: G.grid4(rec.gridsquare) || undefined,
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
    q.fp = [program + "|" + t + "|" + q.m];
    if (!q.mg && rec.my_lat && rec.my_lon) {
      var la = adifCoord(rec.my_lat), lo = adifCoord(rec.my_lon);
      if (la != null && lo != null) q.mg = G.latLonToGrid(la, lo, 4);
    }
    if (!q.g && rec.lat && rec.lon) {
      var la2 = adifCoord(rec.lat), lo2 = adifCoord(rec.lon);
      if (la2 != null && lo2 != null) q.g = G.latLonToGrid(la2, lo2, 4);
    }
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
    out.src = uniq(hi.src.concat(lo.src));
    out.fp = uniq((hi.fp || []).concat(lo.fp || []));
    ["la", "lo", "q", "co", "ml", "km"].forEach(function (k) { if (hi[k] != null) out[k] = hi[k]; else if (lo[k] != null) out[k] = lo[k]; });
    return out;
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
    // One logger never logs the same contact twice, but an online logbook (QRZ, LoTW…)
    // collects uploads from several loggers, so copies inside it are merged like any others.
    if (shareSource(kept, inc) && !sharedAreAggregators(kept, inc)) return null;
    return minutesApart(kept, inc) <= 10 ? "merge" : null;
  }

  /* merge(existing, incoming) → { qsos, added, merged, dupes }
     existing: already-published records; incoming: normalised new records. */
  function merge(existing, incoming) {
    var list = existing.map(function (q) { var c = Object.assign({}, q); c.src = (q.src || []).slice(); return c; });
    var stats = { added: 0, merged: 0, dupes: 0, changed: [] };
    incoming.slice().sort(function (a, b) { return a.t < b.t ? -1 : 1; }).forEach(function (inc) {
      var best = null, bestRel = null, bestDt = 1e9;
      for (var i = 0; i < list.length; i++) {
        var rel = relation(list[i], inc);
        if (!rel) continue;
        var dt = minutesApart(list[i], inc);
        if (rel === "dupe") { best = i; bestRel = rel; break; }
        if (dt < bestDt) { best = i; bestRel = rel; bestDt = dt; }
      }
      if (bestRel === "dupe") { stats.dupes++; return; }
      if (bestRel === "merge") {
        var was = list[best];
        list[best] = combine(was, inc);
        if (was.isNew) list[best].isNew = true;
        list[best].wasMerged = true;
        stats.merged++;
        stats.changed.push(list[best]);
        return;
      }
      var n = Object.assign({}, inc); n.isNew = true;
      list.push(n); stats.added++;
    });
    list.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
    return { qsos: list, added: stats.added, merged: stats.merged, dupes: stats.dupes };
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
        if (!q.mg && opts.fallbackGrid) q.mg = G.grid4(opts.fallbackGrid);
        if (!needContact) return;
        if (q.g) return setContact(q, G.gridToLatLon(q.g), "grid");
        if (opts.qrz) {
          return opts.qrz(G.locationPart(q.c) || q.c).then(function (r) {
            if (r && (r.grid || r.lat != null)) {
              if (!q.d && r.dxcc) q.d = +r.dxcc;
              if (!q.st && r.state) q.st = String(r.state).toUpperCase();
              var g4 = G.grid4(r.grid);
              if (!g4 && r.lat != null && r.lon != null) g4 = G.latLonToGrid(+r.lat, +r.lon, 4);
              if (g4 === "JJ00") g4 = ""; // 0°,0°: the lookup had no real position
              if (g4) { q.g = g4; return setContact(q, G.gridToLatLon(g4), r.how || "qrz"); }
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

  // ── cleaned ADIF for the archive: drop personal fields, shorten grids ──
  var DROP = /^(name|name_intl|comment|comment_intl|notes|notes_intl|qth|qth_intl|address|address_intl|email|web|lat|lon|my_lat|my_lon|my_street|my_street_intl|my_postal_code|my_city|my_city_intl|my_name|my_name_intl|qslmsg|qslmsg_intl|app_.*)$/;
  function cleanAdif(parsed) {
    var out = "Cleaned for k1kfx.com/logs (names, comments and exact locations removed)\n<ADIF_VER:5>3.1.5\n<PROGRAMID:" + parsed.program.length + ">" + parsed.program + "\n<EOH>\n";
    parsed.records.forEach(function (r) {
      var parts = [];
      Object.keys(r).forEach(function (k) {
        if (DROP.test(k)) return;
        var v = r[k];
        if (k === "gridsquare" || k === "my_gridsquare") v = G.grid4(v);
        if (v === "" || v == null) return;
        parts.push("<" + k.toUpperCase() + ":" + v.length + ">" + v);
      });
      out += parts.join(" ") + " <EOR>\n";
    });
    return out;
  }

  var api = { parseAdif: parseAdif, normalise: normalise, merge: merge, locate: locate, buildFile: buildFile, cleanAdif: cleanAdif, publicRecord: publicRecord };
  root.K1Adif = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
