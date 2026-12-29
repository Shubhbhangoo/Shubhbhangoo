# Rift · Election safety lab

**How can two servers both win a majority in the same election?** Run a search, replay the shortest failure, then change one rule and replay the same messages.

[**Open the live debugger**](https://rift-election-lab.strollingdonkey16.chatgpt.site) · [Jump to the restart](https://rift-election-lab.strollingdonkey16.chatgpt.site/#1.5.volatile.0.7.qDArDAqEBrEBqCArCAxC-qCBrCB) · [See the repaired run](https://rift-election-lab.strollingdonkey16.chatgpt.site/#1.5.volatile.1.9.qDArDAqEBrEBqCArCAxC-qCBrCB)

[![A restarted voter gives two majorities when its vote is volatile. With a durable vote, only A wins.](docs/election.svg)](https://rift-election-lab.strollingdonkey16.chatgpt.site)

## Try it in 30 seconds

1. Select **Find failure**. A and B each need three votes. A gets there first.
2. At step 7, voter C restarts. Its earlier reply still counts for A, but C has forgotten giving it. B gets C’s next vote.
3. Select **Apply fix**. C now remembers A, rejects B and sends no second grant. B finishes with two votes.
4. Click any earlier step and **Branch from step**. Schedule a different message or a restart. Share the resulting replay as a link or export its JSON.

The browser and CLI use the same deterministic JavaScript reducer. The search runs locally. The app needs no account, API key or external runtime dependency.

## Run from source

Use Node.js 20 or newer. No package installation is needed.

```sh
git clone --depth 1 https://github.com/Shubhbhangoo/Shubhbhangoo.git
cd Shubhbhangoo/rift
npm test
node bin/rift.js check --size 5 --fault volatile
node bin/rift.js replay examples/restart.json --fixed
node bin/rift.js check --size 5 --fault fixed --assert-safe
npm run build
```

Open `dist/index.html` directly to use the offline debugger. Run `npm run bench` to print all 12 protocol and cluster combinations with local timings.

## What the checker found

These are reproducible state counts for **five nodes**, with equivalent voter permutations merged. Search stops at the first failure or when every reachable state has been expanded.

| Rule | Shortest failure | States discovered | Transitions tested |
| --- | ---: | ---: | ---: |
| Forget a vote on restart | 9 events | 1,809 | 6,471 |
| Count a duplicate reply | 6 events | 220 | 648 |
| Accept two votes out of five | 4 events | 44 | 97 |
| Durable votes, deduplication, strict majority | None in model | 1,547 | 6,902 |

With `--labeled`, the repaired five-node search explores **8,281** distinct states. Grouping equivalent voter permutations reduces that to 1,547, about **81% fewer states**. Both searches reach the same verdict. [See the counting argument and model boundaries](docs/model.md).

## How it works

- [Election model](src/model.js) separates requests, grants and reply delivery. A restart can occur while an earlier vote is in flight.
- [Search](src/search.js) explores states in breadth-first order. Parent pointers recover a shortest concrete schedule even when the visited set merges symmetric states.
- [Replay and reduction](src/trace.js) re-execute scheduling decisions against either protocol. The shrinker removes events until no single deletion keeps the failure.
- [Debugger](web/app.js) supports time travel, manual branching, shared links, JSON interchange and side-by-side reasoning about the same trace.
- [Tests](tests) compare reduced and labeled searches, exercise every reachable repaired five-node state, verify link round trips and test CLI exit codes.

## Use a trace as a regression test

```sh
node bin/rift.js check --fault duplicate --out duplicate.json
node bin/rift.js shrink duplicate.json --out reduced.json
node bin/rift.js replay reduced.json --fixed --assert-safe
node bin/rift.js check --depth 8 --json
```

Output files are created exclusively. Choose a new filename for a second run. With `--assert-safe`, a violation or depth cutoff exits with code 1. Invalid input exits with code 2. A cutoff is inconclusive.

## Scope

Rift models one term with two candidates, 3, 5 or 7 total nodes, at most one voter restart and at most one duplicate per granted reply. It checks election safety. It does not cover log replication, leader leases, liveness, membership changes or unbounded executions. A passing replay covers one schedule. An exhausted search covers the finite model described above.
