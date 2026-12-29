#!/usr/bin/env node
import {readFileSync, writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {check} from '../src/search.js';
import {trace, describe, parseTrace, replay, shrink} from '../src/trace.js';

const usage = `Rift • leader election model checker
  node bin/rift.js check [--size 3|5|7] [--fault volatile|duplicate|minority|fixed]
                         [--depth N] [--labeled] [--out trace.json]
  node bin/rift.js replay trace.json [--fixed]
  node bin/rift.js shrink trace.json [--out small.json]
  Add --json for machine-readable output. Use --assert-safe to fail on a violation or cutoff.`;

function run() {
  const {values, positionals: [command, file, ...rest]} = parseArgs({
    allowPositionals: true,
    options: Object.fromEntries([
      ...['size','fault','depth','out'].map(k => [k, {type: 'string'}]),
      ...['json','fixed','labeled','assert-safe','help'].map(k => [k, {type: 'boolean'}])
    ])
  });
  if (values.help || !command) return console.log(usage);
  const allowed = {
    check: ['size', 'fault', 'depth', 'out', 'labeled'],
    replay: ['fixed'],
    shrink: ['out']
  };
  if (!Object.hasOwn(allowed, command) || rest.length || !!file !== (command !== 'check'))
    throw Error(usage);
  for (const option of Object.keys(values)) {
    if (!['assert-safe', 'json', ...allowed[command]].includes(option))
      throw Error('Unexpected option --' + option);
  }
  let result, schedule;
  if (command === 'check') {
    result = check({
      size: Number(values.size ?? 5),
      fault: values.fault ?? 'volatile',
      depth: values.depth === undefined ? Infinity : Number(values.depth),
      symmetry: !values.labeled
    });
    if (result.status === 'violation') schedule = trace(result);
    if (values.out && !schedule) throw Error('No failing trace to export (' + result.status + ')');
    if (!values.json) console.log(
      result.status.toUpperCase(), '·', result.states, 'states ·', result.transitions,
      'transitions · depth', result.deepest, '·', result.fault
    );
  } else {
    schedule = parseTrace(readFileSync(file, 'utf8'));
    if (command === 'shrink') schedule = shrink(schedule);
    if (values.fixed) schedule.fault = 'fixed';
  }
  if (values.out) writeFileSync(values.out, JSON.stringify(schedule, null, 2) + '\n', {flag: 'wx'});
  if (schedule) {
    const frames = replay(schedule);
    result ??= {status: frames.at(-1).unsafe ? 'violation' : 'pass', ...schedule};
    if (!values.json) {
      for (const [i, frame] of frames.entries()) {
        const votes = 'A ' + frame.A + '  B ' + frame.B;
        console.log(String(i).padStart(2), votes, '│', describe(frame, schedule.fault));
      }
      console.log('Quorum', frames[0].needed, '·', result.status.toUpperCase());
    }
  }
  if (values.json) console.log(JSON.stringify(result));
  if (values['assert-safe'] && ['violation', 'cutoff'].includes(result.status)) process.exitCode = 1;
}
try {
  run();
} catch (err) {
  console.error('rift:', err.message);
  process.exitCode = 2;
}
