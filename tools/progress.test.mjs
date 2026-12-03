// Kleiner Test fuer js/progress.js (Zuruecksetzen), laeuft in Node mit einem localStorage-Ersatz.
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};

const p = await import('../js/progress.js');
const saved = () => JSON.parse(store.get('rlearning.progress.v1')).items;

p.record('b1-a', true);
p.record('b1-b', false);
p.record('b3-a', true);
p.record('wt-x', true);
assert.equal(p.countStored(), 4);
assert.equal(p.countStored(['b1-a', 'b1-b', 'b1-c']), 2);

assert.equal(p.resetIds(['b1-a', 'b1-b', 'b1-c']), 2);
assert.equal(p.get('b1-a'), undefined);
assert.ok(p.isSolved('b3-a'));
assert.deepEqual(Object.keys(saved()).sort(), ['b3-a', 'wt-x']);
assert.deepEqual(p.dueIds(['b1-a', 'b1-b']), []);

assert.equal(p.resetIds(['nichts']), 0);

p.reset();
assert.equal(p.countStored(), 0);
assert.deepEqual(saved(), {});

console.log('progress.js: alle Tests bestanden');
