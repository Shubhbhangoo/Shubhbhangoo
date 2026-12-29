import {candidates, faults, initial, inspect, sizes, step, voterId} from './model.js';

// Store scheduling decisions only. No imported counts, state, verdicts or HTML.
export function trace({size, fault, actions}) {
  return {version: 1, size, fault, actions};
}

export function parseTrace(input) {
  if (typeof input !== 'string' || input.length > 65536) throw Error('Trace exceeds 64 KB');
  const data = JSON.parse(input);
  if (!data || data.version !== 1 || !sizes.includes(data.size) || !faults.includes(data.fault))
    throw Error('Expected a version 1 Rift trace with a supported cluster and protocol');
  const {size, fault, actions} = data;
  if (!Array.isArray(actions) || actions.length > 64) throw Error('Expected at most 64 events');
  const voters = initial(size).map((_, i) => voterId(i));
  const clean = actions.map((event, i) => {
    const {type, voter, candidate} = event ?? {};
    if (voters.includes(voter)) {
      if (type === 'restart') return {type, voter};
      if (['request', 'reply', 'duplicate'].includes(type) && candidates.includes(candidate))
        return {type, voter, candidate};
    }
    throw Error('Invalid event at step ' + (i + 1));
  });
  return trace({size, fault, actions: clean});
}

export function replay(schedule, fault = schedule.fault) {
  if (!faults.includes(fault)) throw Error('Unknown protocol');
  let state = initial(schedule.size);
  const frames = [{state, ...inspect(state, fault), action: null, skipped: false}];
  for (const action of schedule.actions) {
    const next = step(state, action, fault);
    frames.push({state: next, ...inspect(next, fault), action, skipped: next === state});
    state = next;
  }
  return frames;
}

export function describe(frame, fault) {
  if (!frame.action) return 'A and B vote for themselves';
  const {type, voter, candidate} = frame.action;
  if (frame.skipped) return type === 'reply' ? 'No reply from ' + voter : 'Event unavailable';
  const peer = frame.state[voter.charCodeAt(0) - 67];
  if (type === 'restart') return voter + ' restarts, ' + (peer.vote ? 'keeps vote' : 'forgets vote');
  if (type === 'request')
    return voter + (peer[candidate] === 'rejected' ? ' rejects ' : ' votes for ') + candidate;
  if (type === 'duplicate')
    return candidate + (fault === 'duplicate' ? ' counts ' + voter + ' again' : ' ignores ' + voter + '’s retry');
  return candidate + ' receives ' + voter + '’s vote';
}

// Repeated deletion until a fixed point, not a global shortest-path search.
// A removed prerequisite leaves a no-op, which the next pass can also delete.
export function shrink(schedule) {
  const fails = actions => replay({...schedule, actions}).at(-1).unsafe;
  let actions = schedule.actions.slice();
  if (!fails(actions)) throw Error('Cannot shrink a passing schedule');
  let previous;
  do {
    previous = actions.length;
    for (let i = actions.length - 1; i >= 0; i--) {
      const attempt = actions.slice(0, i).concat(actions.slice(i + 1));
      if (fails(attempt)) actions = attempt;
    }
  } while (previous > actions.length);
  return trace({...schedule, actions});
}

// Compact ASCII for shareable links. Each event is a tag and two node slots.
const tags = {request: 'q', reply: 'r', restart: 'x', duplicate: 'd'};
export function encodeLink(schedule, patched, cursor) {
  const events = schedule.actions.map(({type, voter, candidate}) =>
    tags[type] + voter + (candidate ?? '-')).join('');
  return [1, schedule.size, schedule.fault, Number(patched), cursor, events].join('.');
}

export function decodeLink(fragment) {
  const [version,size,fault,safe,pos,events,...rest] = fragment.split('.');
  if (version !== '1' || rest.length || !['0','1'].includes(safe) || !/^\d{1,2}$/.test(pos) ||
      typeof events !== 'string' || events.length % 3 || events.length > 192 || +pos > events.length/3)
    throw Error('Invalid replay link');
  const actions = [];
  for (let i = 0; i < events.length; i += 3) {
    const [tag,voter,candidate] = events.slice(i, i + 3);
    const type = Object.keys(tags).find(k => tags[k] === tag);
    if (type === 'restart' && candidate !== '-') throw Error('Invalid restart');
    actions.push(type === 'restart' ? {type, voter} : {type, voter, candidate});
  }
  const schedule = parseTrace(JSON.stringify({version:1, size:+size, fault, actions}));
  return {schedule, patched:safe === '1', cursor:+pos};
}
