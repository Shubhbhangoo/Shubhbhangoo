import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initial, inspect, enabled, step, key, faults, sizes} from '../src/model.js';
import {check} from '../src/search.js';
import {replay, parseTrace, shrink, encodeLink, decodeLink, trace} from '../src/trace.js';

const fixture = parseTrace(readFileSync(new URL('../examples/restart.json', import.meta.url), 'utf8'));

test('a single restart changes the second grant, not the first vote in flight', () => {
  const schedule = {size:3, fault:'volatile', actions:[
    {type:'request', voter:'C', candidate:'A'},
    {type:'restart', voter:'C'},
    {type:'request', voter:'C', candidate:'B'},
    {type:'reply', voter:'C', candidate:'A'},
    {type:'reply', voter:'C', candidate:'B'}
  ]};
  const bad = replay(schedule);
  assert.equal(bad[2].state[0].A, 'granted');
  assert.equal(bad[2].state[0].vote, null);
  assert.equal(bad[1].state[0].vote, 'A');
  assert.equal(bad.at(-1).unsafe, true);
  const good = replay(schedule, 'fixed');
  assert.equal(good[3].state[0].B, 'rejected');
  assert.equal(good.at(-1).skipped, true);
  assert.deepEqual(good.at(-1).leaders, ['A']);
});

test('the documented reproducer is a real shortest trace with a 3–2 repair', () => {
  assert.deepEqual(fixture, trace(check()));
  assert.ok(replay(fixture).at(-1).unsafe);
  const patched = replay(fixture, 'fixed').at(-1);
  assert.deepEqual([patched.A, patched.B, patched.unsafe], [3,2,false]);
});

test('a voter permutation changes the labeled key but preserves outcomes', () => {
  const state = replay(fixture)[2].state;
  const swapped = [state[1],state[0],state[2]];
  assert.equal(key(state), key(swapped));
  assert.notEqual(key(state,false), key(swapped,false));
  for (const fault of faults) assert.deepEqual(inspect(state,fault), inspect(swapped,fault));
});

test('a finite depth cutoff is distinct from exhausting the model', () => {
  assert.equal(check({depth:8}).status,'cutoff');
  assert.equal(check({depth:9}).status,'violation');
  assert.equal(check({fault:'fixed',depth:13}).status,'exhausted');
  assert.throws(() => check({depth:-1}));
  assert.throws(() => check({fault:'typo'}));
  assert.throws(() => initial(4));
});

for (const size of sizes) {
  for (const fault of faults) {
    test(size + ' nodes / ' + fault + ' / reachability and witness replay', () => {
      const found = check({size,fault});
      const lengths = {
        volatile: [5,9,13], duplicate: [null,6,10], minority: [0,4,8], fixed: [null,null,null]
      };
      const expected = lengths[fault][sizes.indexOf(size)];
      if (expected === null) {
        assert.equal(found.status, 'exhausted');
        assert.equal(found.expanded, found.states);
      } else {
        assert.equal(found.status, 'violation');
        assert.equal(found.actions.length,expected);
        const frames = replay(found);
        assert.ok(frames.at(-1).unsafe);
        assert.ok(frames.slice(0,-1).every(s => !s.unsafe));
        assert.ok(frames.every(s => !s.skipped));
        assert.ok(replay(found, 'fixed').every(s => !s.unsafe));
      }
      if (size <= 5) {
        const labeled = check({size,fault,symmetry:false});
        assert.equal(labeled.status,found.status);
        assert.equal(labeled.actions.length,found.actions.length);
        assert.ok(labeled.states >= found.states);
      }
    });
  }
}

test('independent per-voter count matches full reachability in the repaired model', () => {
  // Per voter: both requests waiting, or choose one of 2 candidates,
  // 3 grant phases and 2 states of the other request. A restart may
  // distinguish one of the 12 non-initial states at one voter.
  const n = 3;
  const expected = 13**n + n * 12 * 13**(n-1);
  assert.equal(check({size:5, fault:'fixed', symmetry:false}).states, expected);
  assert.equal(check({size:5, fault:'fixed'}).states, 1547);
});

test('every enabled fixed-protocol transition preserves one vote per voter', () => {
  const queue = [initial(5)], seen = new Set();
  for (const state of queue) {
    if (seen.has(key(state,false))) continue;
    seen.add(key(state,false));
    for (const action of enabled(state)) {
      const next = step(state, action, 'fixed');
      assert.notEqual(next,state);
      const summary = inspect(next,'fixed');
      assert.ok(summary.A + summary.B <= 5);
      assert.ok(!summary.unsafe);
      for (const [i,p] of state.entries()) if (p.vote) assert.equal(next[i].vote,p.vote);
      queue.push(next);
    }
  }
  assert.equal(seen.size,8281);
});

test('untrusted traces cannot inject state or markup', () => {
  const asInput = obj => parseTrace(JSON.stringify({...fixture, ...obj}));
  assert.deepEqual(asInput({leaders:['A','B'], html:'<script>'}),fixture);
  for (const invalid of [{version:2}, {fault:'toString'}, {size:4},
    {actions:[null]}, {actions:[{type:'request',candidate:'Z',voter:'C'}]},
    {actions:[{type:'restart',voter:'<strong>'}]}, {actions:Array(65).fill(fixture.actions[0])}])
    assert.throws(() => asInput(invalid));
  assert.throws(() => parseTrace(' '.repeat(65537)));
});

test('link codec preserves schedule, patch selection, and playback cursor', () => {
  for (const fault of faults) {
    const schedule = trace(check({fault}));
    for (const patched of [false,true]) {
      const cursor = schedule.actions.length;
      assert.deepEqual(decodeLink(encodeLink(schedule,patched,cursor)), {schedule,patched,cursor});
    }
  }
  for (const fragment of ['1.5.volatile.0.0.zDA','1.5.fixed.1.2.xC-', '1.7.fixed.0', '1.3.fixed.0.0.xCZ'])
    assert.throws(() => decodeLink(fragment));
});

test('the reducer produces a deletion-minimal failure without changing its input', () => {
  const noisy = {...fixture, actions:[...fixture.actions,{type:'duplicate',candidate:'B',voter:'E'}]};
  const minimal = shrink(noisy);
  assert.deepEqual(minimal,fixture);
  assert.equal(noisy.actions.length,10);
  for (let i=0; i<minimal.actions.length; i++) {
    const actions = minimal.actions.filter((_, j) => i !== j);
    assert.ok(!replay({...minimal,actions}).at(-1).unsafe);
  }
  assert.throws(() => shrink({...noisy,fault:'fixed'}));
});
