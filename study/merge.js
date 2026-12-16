/* Technician Cup — combine two copies of one player's progress (this device + cloud)
   without losing anything earned on either. Pure function; tested by src/test-merge.js. */
'use strict';
(function (root) {
  function mergeProgress(a, b) {
    if (!b) return a; if (!a) return b;
    if ((a.epoch || 0) !== (b.epoch || 0)) return (a.epoch || 0) > (b.epoch || 0) ? a : b; // a deliberate reset wins
    const newer = (a.updated || 0) >= (b.updated || 0) ? a : b;
    // per question: counts take the max, latest answer (and its streak) comes from the newer timestamp
    const q = { ...(b.q || {}) };
    for (const [id, x] of Object.entries(a.q || {})) {
      const y = q[id];
      if (!y) { q[id] = x; continue; }
      const n = (x.t || 0) >= (y.t || 0) ? x : y;
      q[id] = { r: Math.max(x.r || 0, y.r || 0), w: Math.max(x.w || 0, y.w || 0), last: n.last, t: Math.max(x.t || 0, y.t || 0), ...(n.s != null ? { s: n.s } : {}) };
    }
    // answers per day (for streaks): take the larger count
    const days = { ...(b.days || {}) };
    for (const [d, n] of Object.entries(a.days || {})) days[d] = Math.max(n, days[d] || 0);
    const union = (xs, ys, key) => {
      const m = new Map();
      [...(xs || []), ...(ys || [])].forEach(e => m.set(key(e), e));
      return [...m.values()].sort((p, r) => r.date - p.date);
    };
    const cabinet = union(a.cabinet, b.cabinet, e => e.started || e.date); // one entry per tournament
    const dropped = [...new Set([...(a.dropped || []), ...(b.dropped || [])])];
    const gone = new Set([...cabinet.map(e => e.started), ...dropped].filter(Boolean));
    const cups = [a.cup, b.cup].filter(c => c && !gone.has(c.started))
      .sort((x, y) => (y.results.filter(Boolean).length - x.results.filter(Boolean).length) || (y.started - x.started));
    return {
      ...newer, q, days, quals: { ...(b.quals || {}), ...(a.quals || {}) }, cabinet, dropped, cup: cups[0] || null,
      friendlies: union(a.friendlies, b.friendlies, e => e.date).slice(0, 30), updated: Math.max(a.updated || 0, b.updated || 0),
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = mergeProgress;
  else root.mergeProgress = mergeProgress;
})(this);
