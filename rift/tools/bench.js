import {check} from '../src/search.js';
import {faults, sizes} from '../src/model.js';

const rows = [];
for (const size of sizes) {
  for (const fault of faults) {
    const start = performance.now();
    const {status, states, transitions, deepest} = check({size, fault});
    rows.push({size, fault, status, states, transitions, deepest, ms: +(performance.now() - start).toFixed(2)});
  }
}
console.table(rows);
