#!/usr/bin/env node
/* Turn a hops.py result into the small file the propagation page reads.
 *
 *   node propagation/tools/publish-path.js <hops.json> [more hops.json ...]
 *
 * For each input it writes propagation/paths/<CALL>-<YYYYMMDDTHHMMZ>.json and refreshes
 * propagation/paths/index.json. It keeps only what the page draws (the most likely path in
 * full, the other hop counts as a one-line summary), adds plain place names to the events
 * ("Canada", "the Atlantic Ocean") and works out where the sun had set along the path.
 * Country names come from Natural Earth 1:110m (world-atlas countries-110m), fetched once
 * from jsDelivr, or from a local copy given with COUNTRIES=/path/to/countries-110m.json.
 */
"use strict";
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "..", "paths");
const COUNTRIES_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json";

// ── country outlines (TopoJSON decode, no libraries) ──
function decodeCountries(topo) {
  const tf = topo.transform;
  const arcs = topo.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map((p) => {
      if (tf) { x += p[0]; y += p[1]; return [x * tf.scale[0] + tf.translate[0], y * tf.scale[1] + tf.translate[1]]; }
      return p;
    });
  });
  function ring(idx) {
    const pts = [];
    idx.forEach((i) => {
      const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i];
      a.forEach((p, k) => { if (k || !pts.length) pts.push(p); });
    });
    return pts;
  }
  return topo.objects.countries.geometries.map((g) => {
    const polys = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
    return { name: g.properties && g.properties.name, polys: polys.map((p) => p.map(ring)) };
  });
}
function inRing(r, lng, lat) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function countryAt(countries, lat, lng) {
  for (const c of countries) {
    for (const poly of c.polys) {
      if (poly.length && inRing(poly[0], lng, lat) && !poly.slice(1).some((h) => inRing(h, lng, lat))) return c.name;
    }
  }
  return null;
}
// Rough boxes are enough to name the water a ray touched.
function waterAt(lat, lng) {
  if (lat > 51 && lat < 64 && lng > -95 && lng < -77) return "Hudson Bay";
  if (lat > 18 && lat < 31 && lng > -98 && lng < -81) return "the Gulf of Mexico";
  if (lat > 9 && lat < 22 && lng > -89.5 && lng < -60) return "the Caribbean Sea";
  if (lat > 30 && lat < 46 && lng > -6 && lng < 36) return "the Mediterranean Sea";
  if (lat < -60) return "the Southern Ocean";
  if (lat > 66) return "the Arctic Ocean";
  if (lng >= 20 && lng < 120 && lat < 30) return "the Indian Ocean";
  if (lng > -70 && lng < 20) return "the Atlantic Ocean";
  if (lng >= -100 && lng <= -70 && lat > 8) return "the Atlantic Ocean";
  return "the Pacific Ocean";
}
const PRETTY = { "United States of America": "the United States", "United Kingdom": "the United Kingdom", "Netherlands": "the Netherlands", "Philippines": "the Philippines", "W. Sahara": "Western Sahara", "Dem. Rep. Congo": "DR Congo", "Central African Rep.": "the Central African Republic", "S. Sudan": "South Sudan", "Dominican Rep.": "the Dominican Republic", "Bosnia and Herz.": "Bosnia and Herzegovina", "Eq. Guinea": "Equatorial Guinea", "Solomon Is.": "the Solomon Islands", "Falkland Is.": "the Falkland Islands", "Fr. S. Antarctic Lands": "the French Southern Lands", "N. Cyprus": "Cyprus", "Côte d'Ivoire": "Ivory Coast", "eSwatini": "Eswatini" };
function placeAt(countries, lat, lng, over) {
  const c = countryAt(countries, lat, lng);
  if (c) return PRETTY[c] || c;
  return over === "land" ? null : waterAt(lat, lng);
}

// Which continent the far station is on, for the page's "Pick a contact" list. Rough boxes,
// checked in this order; good enough for naming an example, not for awards.
function continentAt(lat, lng) {
  if (lat < -60) return "Antarctica";
  if (lat < -10 && (lng > 110 || lng < -150)) return "Oceania";
  if (lat > 18 && lat < 23 && lng > -161 && lng < -154) return "Oceania"; // Hawaii (Oceania in ham radio)
  if (lat > 7 && lat < 19 && lng > -93 && lng < -77) return "Central America";
  if (lat < 13 && lng > -92 && lng < -30) return "South America";
  if (lat > 36 && lat < 41 && lng > -32 && lng <= -24) return "Europe"; // the Azores (Portugal)
  if (lat > 35 && lng > -25 && lng < 45) return "Europe";
  if (lat > 63 && lng > -25 && lng < 60) return "Europe";
  if (lat <= 37 && lat > -36 && lng > -20 && lng < 52) return "Africa";
  if (lng >= 25 && lng <= 180) return "Asia";
  return "North America";
}
const CONTINENT_ORDER = ["Africa", "Antarctica", "Asia", "Central America", "Europe", "Oceania", "South America", "North America"];

// ── where the sun had set (or risen) along the path ──
function sunChanges(iono, countries) {
  const out = [];
  for (let i = 1; i < iono.length; i++) {
    const a = iono[i - 1], b = iono[i];
    if ((a.sun_deg >= 0) !== (b.sun_deg >= 0)) {
      const t = a.sun_deg / (a.sun_deg - b.sun_deg);
      const lat = a.lat + t * (b.lat - a.lat), lng = a.lng + t * (b.lng - a.lng);
      out.push({ km: Math.round(a.km + t * (b.km - a.km)), kind: a.sun_deg >= 0 ? "sunset" : "sunrise",
        place: countries ? placeAt(countries, lat, lng, null) : null });
    }
  }
  return out;
}

function stamp(utc) {
  const d = new Date(utc);
  const p = (n) => String(n).padStart(2, "0");
  // Round to the minute, the way the contact time is shown.
  const m = new Date(Math.round(d.getTime() / 60e3) * 60e3);
  return m.getUTCFullYear() + p(m.getUTCMonth() + 1) + p(m.getUTCDate()) + "T" + p(m.getUTCHours()) + p(m.getUTCMinutes()) + "Z";
}

// A contact the model can't explain (no take-off angle lands on the far station) is still
// published, as a "mystery": the page shows the rays that set off toward it instead of a path.
// Each ray is cut where it first lands, or at the far station, whichever comes first.
function fanRays(h) {
  const D = h.contact.ground_km;
  return (h.fan || []).map((r) => {
    const pts = [];
    let km = 0, prev = null;
    for (const p of r.path) {
      if (prev) km += gcKm(prev, p);
      prev = p;
      if (km > D) break;
      pts.push(p);
    }
    return { elev_deg: r.elev_deg, escaped: r.escaped, lands_km: r.lands_km, path: pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1) };
  });
}
function gcKm(a, b) {
  const r = Math.PI / 180, la1 = a[0] * r, la2 = b[0] * r, dl = (b[1] - a[1]) * r;
  const c = Math.sin(la1) * Math.sin(la2) + Math.cos(la1) * Math.cos(la2) * Math.cos(dl);
  return 6371 * Math.acos(Math.max(-1, Math.min(1, c)));
}

// Extras kept by hand in contacts/<call>.json: the far station's time zone (so the page shows
// real local time) and, for a mystery, a hand-written "why".
function extras(call) {
  const f = path.join(__dirname, "contacts", call.toLowerCase().replace(/[^a-z0-9]+/g, "_") + ".json");
  if (!fs.existsSync(f)) return {};
  const c = JSON.parse(fs.readFileSync(f, "utf8"));
  return { tz: c.tz, why: c.why };
}
function withExtras(contact) {
  const x = extras(contact.call), out = Object.assign({}, contact);
  if (x.tz) out.to = Object.assign({}, contact.to, { tz: x.tz });
  return out;
}

function slim(h, countries) {
  const iono0 = h.ionosphere || [];
  h = Object.assign({}, h, { contact: withExtras(h.contact) });
  if (!h.modes || !h.modes.length) {
    return {
      v: 1, model: h.model, contact: h.contact, f107: h.f107, r12: h.r12, sun: h.sun,
      sun_home_deg: iono0.length ? iono0[0].sun_deg : null,
      sun_far_deg: iono0.length ? iono0[iono0.length - 1].sun_deg : null,
      sun_changes: sunChanges(iono0, countries),
      mystery: true, best: null, fan: fanRays(h), why: extras(h.contact.call).why || null,
      min_foF2: iono0.reduce((m, x) => (x.foF2 != null && x.foF2 < m ? x.foF2 : m), 99)
    };
  }
  const best = h.modes[0];
  const events = best.events.map((e) => {
    const ev = Object.assign({}, e);
    if (e.kind !== "bent back") ev.place = placeAt(countries, e.lat, e.lng, e.over);
    else ev.place = placeAt(countries, e.lat, e.lng, null);
    return ev;
  });
  const iono = h.ionosphere || [];
  return {
    v: 1,
    model: h.model,
    contact: h.contact,
    f107: h.f107,
    r12: h.r12,
    sun: h.sun,
    sun_home_deg: iono.length ? iono[0].sun_deg : null,
    sun_far_deg: iono.length ? iono[iono.length - 1].sun_deg : null,
    sun_changes: sunChanges(iono, countries),
    best: {
      hops: best.hops, sky_bounces: best.sky_bounces, elev_deg: best.elev_deg, path_km: best.path_km,
      loss_db: best.loss_db, hop_list: best.hop_list, events, path: best.path
    },
    others: h.modes.slice(1).map((m) => ({ hops: m.hops, sky_bounces: m.sky_bounces, elev_deg: m.elev_deg, total_db: m.loss_db.total })),
    escaped_above_deg: (h.fan || []).filter((f) => f.escaped).map((f) => f.elev_deg).sort((a, b) => a - b)[0] || null
  };
}

async function main() {
  const args = process.argv.slice(2);
  // --remove <file.json> takes a published path off the page (file and index entry).
  if (args[0] === "--remove") {
    const idxFile = path.join(OUT, "index.json");
    const idx = JSON.parse(fs.readFileSync(idxFile, "utf8"));
    for (const name of args.slice(1)) {
      idx.paths = idx.paths.filter((p) => p.file !== path.basename(name));
      const pf = path.join(OUT, path.basename(name));
      if (fs.existsSync(pf)) fs.unlinkSync(pf);
      console.log("removed", path.basename(name));
    }
    fs.writeFileSync(idxFile, JSON.stringify(idx, null, 1) + "\n");
    return;
  }
  const files = args;
  if (!files.length) { console.error("usage: node publish-path.js <hops.json> [...]   |   node publish-path.js --remove <file.json> [...]"); process.exit(2); }
  const topo = process.env.COUNTRIES
    ? JSON.parse(fs.readFileSync(process.env.COUNTRIES, "utf8"))
    : await fetch(COUNTRIES_URL).then((r) => {
      if (!r.ok) throw new Error("couldn't fetch country outlines (" + r.status + "); set COUNTRIES=<countries-110m.json> to work offline");
      return r.json();
    });
  const countries = decodeCountries(topo);
  fs.mkdirSync(OUT, { recursive: true });
  const idxFile = path.join(OUT, "index.json");
  const idx = fs.existsSync(idxFile) ? JSON.parse(fs.readFileSync(idxFile, "utf8")) : { v: 1, paths: [] };
  for (const f of files) {
    const h = JSON.parse(fs.readFileSync(f, "utf8"));
    const s = slim(h, countries);
    const name = s.contact.call.replace(/[^A-Z0-9]+/gi, "_") + "-" + stamp(s.contact.utc) + ".json";
    fs.writeFileSync(path.join(OUT, name), JSON.stringify(s));
    const entry = {
      file: name, call: s.contact.call, band: s.contact.band, mode: s.contact.mode, utc: s.contact.utc,
      to: s.contact.to.name, lat: s.contact.to.lat, lng: s.contact.to.lng, continent: continentAt(s.contact.to.lat, s.contact.to.lng),
      km: s.contact.ground_km, sky_bounces: s.best ? s.best.sky_bounces : null
    };
    if (s.mystery) entry.mystery = true;
    idx.paths = idx.paths.filter((p) => p.file !== name).concat([entry]);
    console.log(name, fs.statSync(path.join(OUT, name)).size, "bytes");
    if (s.mystery) console.log("    mystery: no path in the model;", s.fan.length, "rays kept");
    else s.best.events.forEach((e) => console.log("   ", e.kind, e.km + " km", e.height_km + " km up", e.place || ""));
  }
  idx.paths.sort((a, b) => (CONTINENT_ORDER.indexOf(a.continent) - CONTINENT_ORDER.indexOf(b.continent)) || b.km - a.km);
  idx.updated = new Date().toISOString();
  fs.writeFileSync(idxFile, JSON.stringify(idx, null, 1) + "\n");
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });
