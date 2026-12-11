// logs/summary.json: the log in plain words, for a person or an AI assistant to read
// (the /log page draws the same things in the browser). Built from the public qsos.json only.
//
//   node tools/wavelog-sync/summary.js logs/qsos.json   prints it (park names left as refs)
"use strict";

const TZ = "America/Chicago", MI = 0.621371;
const miles = km => Math.round(km * MI);
const day = t => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD, Central
const weekday = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long" });
const isDX = q => q.co && q.co !== "United States";
const uniq = a => [...new Set(a.filter(Boolean))];

function contact(q, names) {
  const o = { call: q.c, time_utc: q.t, band: q.b, mode: q.m, country: q.co };
  if (q.usa && q.st) o.state = q.st;
  if (q.km) o.miles = miles(q.km);
  if (q.p) o.from_park = q.p + (names[q.p] ? " " + names[q.p] : "");
  if (q.pp) o.their_park = q.pp;
  return o;
}
function bestPerCountry(list) {
  const best = {};
  list.forEach(q => { if (isDX(q) && q.km && (!best[q.co] || q.km > best[q.co].km)) best[q.co] = q; });
  return Object.values(best).sort((a, b) => b.km - a.km);
}

function build(file, names) {
  names = names || {};
  const qs = (file.qsos || []).filter(q => q.c && q.t).sort((a, b) => a.t < b.t ? -1 : 1);
  const byDay = {};
  qs.forEach(q => { if (q.p) (byDay[day(q.t)] = byDay[day(q.t)] || []).push(q); });

  const outings = Object.keys(byDay).sort().reverse().map(d => {
    const list = byDay[d], refs = uniq(list.map(q => q.p));
    return {
      date: d, weekday: weekday(d), contacts: list.length,
      countries_outside_us: uniq(list.filter(isDX).map(q => q.co)),
      us_states: uniq(list.filter(q => q.usa).map(q => q.st)).length,
      parks: refs.map(ref => {
        const pq = list.filter(q => q.p === ref);
        return {
          park: ref, name: names[ref] || null, contacts: pq.length,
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
      "p K1KFX's park, pp the other station's park, km distance in km). Pages: https://k1kfx.com/log/ and https://k1kfx.com/globe/",
    updated: file.updated,
    totals: {
      contacts: qs.length,
      countries: uniq(qs.map(q => q.co)).length,
      us_states: uniq(qs.filter(q => q.usa).map(q => q.st)).length,
      parks_activated: uniq(qs.map(q => q.p)).length,
      park_outings: outings.length,
      park_to_park_contacts: qs.filter(q => q.pp).length,
      farthest: far ? contact(far, names) : null
    },
    latest_outing: outings[0] || null,
    farthest_per_country: all.map(q => contact(q, names)),
    dx_last_30_days: bestPerCountry(qs.filter(q => q.t >= since)).map(q => contact(q, names)),
    outings
  };
}

module.exports = { build };

if (require.main === module) {
  const f = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"));
  console.log(JSON.stringify(build(f), null, 1));
}
