// One term. A and B have already voted for themselves and requested every
// follower's vote. A scheduler decides which messages arrive and in what order.
export const faults = ['volatile', 'duplicate', 'minority', 'fixed'];
export const candidates = ['A', 'B'];
export const sizes = [3, 5, 7];

export function initial(size = 5) {
  if (!sizes.includes(size)) throw new RangeError('Expected 3, 5 or 7 nodes');
  return Array.from({length: size - 2}, () => ({
    vote: null, restarted: false, A: 'waiting', B: 'waiting'
  }));
}

export function voterId(index) {
  return String.fromCharCode(67 + index);
}

export function quorum(size, fault) {
  return (size - 1) / 2 + Number(fault !== 'minority');
}

export function tally(state, candidate, fault) {
  let votes = 1; // self vote
  for (const peer of state) {
    const phase = peer[candidate];
    if (phase === 'counted' || phase === 'retried') votes++;
    if (phase === 'retried' && fault === 'duplicate') votes++;
  }
  return votes;
}

export function inspect(state, fault) {
  const needed = quorum(state.length + 2, fault);
  const A = tally(state, 'A', fault);
  const B = tally(state, 'B', fault);
  const leaders = candidates.filter(id => (id === 'A' ? A : B) >= needed);
  return {A, B, needed, leaders, unsafe: leaders.length > 1};
}

const nextAction = {waiting: 'request', granted: 'reply', counted: 'duplicate'};

// Fixed tie-breaking gives reproducible witnesses. The search can choose
// any enabled event. The order affects which of equal-length witnesses wins.
export function* enabled(state) {
  const canRestart = !state.some(peer => peer.restarted);
  for (let j = 1; j <= state.length; j++) {
    const i = j % state.length;
    const peer = state[i];
    for (const candidate of i === 0 || i % 2 ? candidates : ['B', 'A']) {
      const type = nextAction[peer[candidate]];
      if (type) yield {type, voter: voterId(i), candidate};
    }
  }
  if (canRestart) {
    for (let i = 0; i < state.length; i++) {
      if (state[i].vote) yield {type: 'restart', voter: voterId(i)};
    }
  }
}

// Pure reducer. Replaying a schedule against a different protocol can turn
// an original delivery into a no-op (e.g. there is no longer a reply).
export function step(state, action, fault) {
  const {type, voter, candidate} = action;
  const i = voter.charCodeAt(0) - 67;
  const peer = state[i];
  if (!peer || voter !== voterId(i)) throw new RangeError('Unknown voter');
  const next = {...peer};
  if (type === 'restart') {
    if (!peer.vote || state.some(p => p.restarted)) return state;
    next.restarted = true;
    if (fault === 'volatile') next.vote = null;
  } else {
    if (!candidates.includes(candidate)) throw new RangeError('Unknown candidate');
    if (nextAction[peer[candidate]] !== type) return state;
    if (type === 'request') {
      if (peer.vote === null || peer.vote === candidate) {
        next.vote = candidate;
        next[candidate] = 'granted';
      } else {
        next[candidate] = 'rejected';
      }
    } else {
      next[candidate] = type === 'reply' ? 'counted' : 'retried';
    }
  }
  const result = state.slice();
  result[i] = next;
  return result;
}

const phases = {waiting: 0, granted: 1, counted: 2, retried: 3, rejected: 4};

// 2 restart states * 3 vote values * 5^2 message states = 150 symbols.
// Only the visited key is sorted. Parent pointers keep concrete node names.
export function key(state, symmetry = true) {
  const codes = state.map(p => {
    const vote = p.vote === null ? 0 : p.vote === 'A' ? 1 : 2;
    return (p.restarted ? 75 : 0) + vote * 25 + phases[p.A] * 5 + phases[p.B];
  });
  if (symmetry) codes.sort((a, b) => a - b);
  return String.fromCharCode(...codes);
}
