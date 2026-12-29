import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const cli = fileURLToPath(new URL('../bin/rift.js',import.meta.url));
function run(...args) {
  return spawnSync(process.execPath, [cli, ...args], {encoding:'utf8'});
}

test('machine-readable verdicts distinguish failing, passing and incomplete checks', () => {
  for (const [args, status, code] of [
    [[], 'violation', 1],
    [['--depth','4'], 'cutoff', 1],
    [['--fault','fixed'], 'exhausted', 0]
  ]) {
    const result = run('check', '--json', '--assert-safe', ...args);
    assert.equal(result.status, code);
    assert.equal(JSON.parse(result.stdout).status, status);
  }
});

test('export, replay and shrink round-trip without overwriting a file', t => {
  const dir = mkdtempSync(join(tmpdir(),'rift-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const original = join(dir,'original.json');
  const minimal = join(dir,'minimal.json');
  assert.equal(run('check','--out',original).status,0);
  assert.equal(run('check','--fault','minority','--out',original).status,2);
  assert.match(run('replay',original).stdout,/VIOLATION/);
  assert.equal(run('replay',original,'--fixed','--assert-safe').status,0);
  assert.equal(run('shrink',original,'--out',minimal).status,0);
  assert.deepEqual(readFileSync(minimal),readFileSync(original));
});

test('a malformed option or unknown protocol fails with an input error', () => {
  assert.equal(run('check','--fault','unknown').status,2);
  assert.equal(run('replay','--fixed').status,2);
  assert.equal(run('check','--fixed').status,2);
});
