// Tests for merge.js — the one function that can lose a player's progress.
// Run from the study folder:  node src/test-merge.js
const assert = require('assert');
const merge = require('../merge.js');

const base = (o = {}) => ({ name: 'Sam', team: 'ARG', q: {}, days: {}, quals: {}, cup: null, cabinet: [], friendlies: [], dropped: [], epoch: 0, updated: 1, ...o });
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok', name); };

t('nothing in the cloud keeps the device copy', () => { const a = base(); assert.strictEqual(merge(a, null), a); });

t('a reset (newer epoch) wins outright', () => {
  const old = base({ q: { T1A01: { r: 5, w: 0, last: 1, t: 50 } }, updated: 99 });
  const reset = base({ epoch: 10, updated: 2 });
  assert.deepStrictEqual(merge(old, reset).q, {});
  assert.deepStrictEqual(merge(reset, old).q, {});
});

t('a fresh device (epoch 0, empty) never wipes cloud progress', () => {
  const cloud = base({ q: { T1A01: { r: 2, w: 1, last: 1, t: 50, s: 2 } }, quals: { gk: true }, updated: 5 });
  const fresh = base({ updated: 100 });
  const m = merge(fresh, cloud);
  assert.deepStrictEqual(m.q.T1A01, { r: 2, w: 1, last: 1, t: 50, s: 2 });
  assert.strictEqual(m.quals.gk, true);
});

t('per question: counts take the max, latest answer and streak come from the newer one', () => {
  const a = base({ q: { X: { r: 3, w: 1, last: 0, t: 200, s: 0 } } });
  const b = base({ q: { X: { r: 5, w: 0, last: 1, t: 100, s: 3 } } });
  assert.deepStrictEqual(merge(a, b).q.X, { r: 5, w: 1, last: 0, t: 200, s: 0 });
  assert.deepStrictEqual(merge(b, a).q.X, { r: 5, w: 1, last: 0, t: 200, s: 0 });
});

t('old records without a streak still merge', () => {
  const a = base({ q: { X: { r: 1, w: 0, last: 1, t: 10 } } }), b = base({ q: { X: { r: 0, w: 1, last: 0, t: 5 } } });
  assert.deepStrictEqual(merge(a, b).q.X, { r: 1, w: 1, last: 1, t: 10 });
});

t('day counts take the larger number', () => {
  const m = merge(base({ days: { '2026-12-14': 20, '2026-12-15': 3 } }), base({ days: { '2026-12-15': 9, '2026-12-13': 4 } }));
  assert.deepStrictEqual(m.days, { '2026-12-13': 4, '2026-12-14': 20, '2026-12-15': 9 });
});

t('qualifiers are OR-ed', () => {
  const m = merge(base({ quals: { gk: true } }), base({ quals: { st: true } }));
  assert.deepStrictEqual(m.quals, { st: true, gk: true });
});

t('the same Cup finished on two devices gives one cabinet entry', () => {
  const e1 = { date: 1000, started: 500, finish: 'Champions', won: true, results: [] };
  const e2 = { date: 1200, started: 500, finish: 'Champions', won: true, results: [] };
  const m = merge(base({ cabinet: [e1] }), base({ cabinet: [e2] }));
  assert.strictEqual(m.cabinet.length, 1);
});

t('different Cups are both kept, newest first', () => {
  const m = merge(base({ cabinet: [{ date: 1000, started: 1 }] }), base({ cabinet: [{ date: 2000, started: 2 }] }));
  assert.deepStrictEqual(m.cabinet.map(e => e.started), [2, 1]);
});

t('a finished or abandoned Cup run is not revived', () => {
  const run = { started: 7, stage: 3, results: [{}, {}, {}] };
  assert.strictEqual(merge(base({ cup: null, cabinet: [{ date: 9, started: 7 }] }), base({ cup: run })).cup, null);
  assert.strictEqual(merge(base({ cup: null, dropped: [7] }), base({ cup: run })).cup, null);
});

t('the further Cup run wins', () => {
  const a = { started: 7, stage: 1, results: [{}] }, b = { started: 7, stage: 3, results: [{}, {}, {}] };
  assert.strictEqual(merge(base({ cup: a }), base({ cup: b })).cup, b);
});

t('friendlies are joined by date and capped at 30', () => {
  const xs = Array.from({ length: 25 }, (_, i) => ({ date: i, score: 20 })), ys = Array.from({ length: 25 }, (_, i) => ({ date: i + 20, score: 25 }));
  const m = merge(base({ friendlies: xs }), base({ friendlies: ys }));
  assert.strictEqual(m.friendlies.length, 30);
  assert.strictEqual(m.friendlies[0].date, 44);
});

console.log(n + ' tests passed');
