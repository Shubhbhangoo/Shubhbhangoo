import {enabled, faults, initial, inspect, key, step} from './model.js';

function pathTo(queue, cursor) {
  const actions = [];
  while (cursor > 0) {
    const entry = queue[cursor];
    actions.push(entry.action);
    cursor = entry.parent;
  }
  return actions.reverse();
}

// Level-order exploration of the reachable state graph. A finite depth
// bound can be used for iterative debugging. A cutoff is never a safety proof.
export function check({size = 5, fault = 'volatile', depth = Infinity, symmetry = true} = {}) {
  if (!faults.includes(fault)) throw new RangeError('Unknown protocol');
  if (depth !== Infinity && (!Number.isSafeInteger(depth) || depth < 0))
    throw new RangeError('Invalid depth');
  const root = initial(size);
  const queue = [{state: root, level: 0}];
  const seen = new Set([key(root, symmetry)]);
  let transitions = 0;
  let deepest = 0;
  let truncated = false;
  let expanded = 0;
  const result = (status, actions = []) => ({
    status, size, fault, symmetry, states: seen.size, expanded, transitions, deepest, actions
  });
  if (inspect(root, fault).unsafe) return result('violation');
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const {state, level} = queue[cursor];
    expanded++;
    for (const action of enabled(state)) {
      const next = step(state, action, fault);
      transitions++;
      const signature = key(next, symmetry);
      if (seen.has(signature)) continue;
      if (level === depth) {
        truncated = true;
        continue;
      }
      seen.add(signature);
      deepest = level + 1;
      queue.push({state: next, action, parent: cursor, level: deepest});
      if (inspect(next, fault).unsafe)
        return result('violation', pathTo(queue, queue.length - 1));
    }
    // Preserve ancestry for reconstruction without retaining the whole frontier.
    queue[cursor].state = null;
  }
  return result(truncated ? 'cutoff' : 'exhausted');
}
