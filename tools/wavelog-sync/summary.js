// log/summary.json: the log in plain words, for a person or an AI assistant to read
// (the /log page draws the same things in the browser). Built from the public qsos.json only.
//
//   node tools/wavelog-sync/summary.js logs/qsos.json   prints it (park names left as refs)
"use strict";

const TZ = "America/Chicago", MI = 0.621371;
const miles = km => Math.round(km * MI);
const day = t => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD, Central
const weekday = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long" });
const isDX = q => q.co && q.co !== "United States";
// A state code that isn't a real one (a typo like "0R") is left out rather than counted.
const STATES = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" "));
const uniq = a => [...new Set(a.filter(Boolean))];
// POTA counts a station once per park, band and mode group (CW, phone, data) per UTC day.
const modeGroup = m => /^CW$/i.test(m) ? "CW" : /^(SSB|USB|LSB|AM|FM|PHONE)$/i.test(m) ? "PH" : "DATA";
const potaKey = q => q.p + "|" + q.t.slice(0, 10) + "|" + q.c + "|" + q.b + "|" + modeGroup(q.m);

// First-ever contact with each country and US state: the drive-home "first time" moments.
let FIRST = new Set();
function firsts(qs) {
  const seen = {}, out = new Set();
  qs.forEach(q => {
    [q.co && "co:" + q.co, q.usa && q.st && "st:" + q.st].filter(Boolean).forEach(k => { if (!seen[k]) { seen[k] = 1; out.add(q.t + "|" + q.c + "|" + k); } });
  });
  return out;
}
const isFirst = (q, kind) => FIRST.has(q.t + "|" + q.c + "|" + kind + ":" + (kind === "co" ? q.co : q.st));

function contact(q, names) {
  const o = { call: q.c, time_utc: q.t, band: q.b, mode: q.m, country: q.co };
  if (q.usa && q.st) o.state = q.st;
  if (q.km) o.miles = miles(q.km);
  if (q.p) o.from_park = q.p + (names[q.p] ? " " + names[q.p] : "");
  if (q.pp) o.their_park = q.pp;
  if (isDX(q) && isFirst(q, "co")) o.first_time_country = true;
  if (q.usa && q.st && isFirst(q, "st")) o.first_time_state = true;
  return o;
}
function bestPerCountry(list) {
  const best = {};
  list.forEach(q => { if (isDX(q) && q.km && (!best[q.co] || q.km > best[q.co].km)) best[q.co] = q; });
  return Object.values(best).sort((a, b) => b.km - a.km);
}

function build(file, names) {
  names = names || {};
  const qs = (file.qsos || []).filter(q => q.c && q.t).sort((a, b) => a.t < b.t ? -1 : 1)
    .map(q => q.st && !STATES.has(q.st) ? Object.assign({}, q, { st: undefined }) : q);
  FIRST = firsts(qs);
  const byDay = {};
  qs.forEach(q => { if (q.p) (byDay[day(q.t)] = byDay[day(q.t)] || []).push(q); });

  const outings = Object.keys(byDay).sort().reverse().map(d => {
    const list = byDay[d], refs = uniq(list.map(q => q.p));
    return {
      date: d, weekday: weekday(d), contacts: list.length,
      countries_outside_us: uniq(list.filter(isDX).map(q => q.co)),
      us_states: uniq(list.filter(q => q.usa).map(q => q.st)).length,
      first_time_countries: uniq(list.filter(q => isDX(q) && isFirst(q, "co")).map(q => q.co)),
      first_time_states: uniq(list.filter(q => q.usa && q.st && isFirst(q, "st")).map(q => q.st)),
      parks: refs.map(ref => {
        const pq = list.filter(q => q.p === ref), seen = new Set(), dupes = [];
        pq.forEach(q => { const k = potaKey(q); if (seen.has(k)) dupes.push(q.c + " " + q.b + " " + q.m); else seen.add(k); });
        return {
          park: ref, name: names[ref] || null, contacts: pq.length,
          pota_credit: seen.size, // what POTA should accept: contacts minus duplicates
          likely_duplicates: dupes,
          first_utc: pq[0].t, last_utc: pq[pq.length - 1].t,
          bands: uniq(pq.map(q => q.b)), modes: uniq(pq.map(q => q.m)),
          dx: bestPerCountry(pq).map(q => contact(q, names)),
          park_to_park: pq.filter(q => q.pp).map(q => contact(q, names))
        };
      })
    };
  });

  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const all = bestPerCountry(qs), far = qs.reduce((m, q) => (q.km || 0) > ((m && m.km) || 0) ? q : m, null);
  return {
    about: "Amateur radio log of K1KFX (Jeremy, Lincoln, Nebraska): Parks on the Air outings and contacts from home, HF only. " +
      "Distances are miles from where K1KFX was. Dates are US Central time; times are UTC. An outing is a day with park contacts. " +
      "Every contact: https://k1kfx.com/logs/qsos.json (keys: c call, t UTC time, b band, m mode, co country, st US state, " +
      "p K1KFX's park, pp the other station's park, km distance in km). pota_credit counts a station once per park, band and mode group per UTC day, as POTA does. Pages: https://k1kfx.com/log/ and https://k1kfx.com/globe/",
    updated: file.updated,
    totals: {
      contacts: qs.length,
      countries: uniq(qs.map(q => q.co)).length,
      us_states: uniq(qs.filter(q => q.usa).map(q => q.st)).length,
      parks_activated: uniq(qs.map(q => q.p)).length,
      park_outings: outings.length,
      park_to_park_contacts: qs.filter(q => q.pp && q.p).length,
      parks_hunted_from_home: qs.filter(q => q.pp && !q.p).length,
      farthest: far ? contact(far, names) : null
    },
    latest_outing: outings[0] || null,
    farthest_per_country: all.map(q => contact(q, names)),
    dx_last_30_days: bestPerCountry(qs.filter(q => q.t >= since)).map(q => contact(q, names)),
    first_time_last_30_days: qs.filter(q => q.t >= since && ((isDX(q) && isFirst(q, "co")) || (q.usa && q.st && isFirst(q, "st")))).map(q => contact(q, names)),
    parks_hunted_from_home_last_30_days: qs.filter(q => q.t >= since && q.pp && !q.p).map(q => contact(q, names)),
    outings
  };
}

module.exports = { build };

if (require.main === module) {
  const f = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"));
  console.log(JSON.stringify(build(f), null, 1));
}
