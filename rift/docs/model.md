# Inside the election checker

## State and transitions

Two candidates, A and B, have already voted for themselves in the same term. They never crash or step down in this model. Every other node is a follower. Each candidate has one outstanding request to each follower. Candidates would reject each other’s requests because their self-votes are durable, so those exchanges are omitted.

Each follower stores four fields.

| Field | Domain | Meaning |
| --- | --- | --- |
| vote | null, A, B | Current local choice |
| restarted | true, false | Whether this voter used the cluster’s one restart |
| A, B | waiting, granted, rejected, counted, retried | Independent progress of each candidate’s request |

A **request** either reserves a vote and queues a positive response, or marks the request rejected. A **reply** delivers the grant. A **duplicate** delivers the same positive response once more. Each voter can grant at most one request per candidate.

A **restart** is an atomic crash and recovery. It can happen after a vote has been recorded. It preserves queued messages. Restarting before any vote would only spend the restart budget without changing the voting state, so the scheduler omits that case. A pending message can remain undelivered for an arbitrary prefix. Safety failures need only a finite prefix.

For a cluster of size N, the correct threshold is floor(N/2) + 1, counting distinct voters including the candidate. The safety property is that at most one candidate has reached the threshold in this term. Counts never decrease, so once a prefix fails, every extension also fails.

## Three ways to break the argument

Any two strict majorities share at least one voter. If every voter makes at most one durable choice and each response counts once, that voter cannot support two winners.

- **volatile** clears a voter’s local choice on restart. Its earlier grant may already have been delivered or may still be in flight.
- **duplicate** counts a repeated grant as another voter. One real voter can now occupy two places in a supposed majority.
- **minority** rounds the threshold down. The two winning sets need no common voter. With three nodes the two initial self-votes already violate safety, so the shortest trace has zero events.

The **fixed** protocol enforces all three assumptions. A pass says nothing about the progress of a stalled election.

## Why the witness is shortest

Every enabled transition costs one scheduled event. Breadth-first search visits states in nondecreasing distance from the initial state. A state’s first discovery supplies its shortest parent chain. The search checks the initial state and checks each newly discovered state for failure.

Five nodes require four positive responses in addition to the two self-votes. In the volatile case, each response needs one request and one delivery. The three followers cannot supply four grants without one restart, so the lower bound is nine events. [The fixture](../examples/restart.json) attains that bound.

A depth-limited run returns **cutoff** if it encounters an unseen successor beyond the bound. **Exhausted** means the reachable state space has closed. The number of discovered states on a failing run can change with tie-breaking even when the shortest length stays constant.

## Symmetry and independent counts

Only the voter identities are interchangeable. Renaming voters commutes with every transition if the scheduler renames the event’s voter too. Neither the tally nor the safety predicate observes the names. The search can therefore visit one representative per equivalence class without losing a shortest failure.

Each peer has 2 × 3 × 5 × 5 possible field combinations before reachability constraints. A mixed-radix encoding assigns each combination a different integer. Sorting those codes produces an exact multiset key. Queue entries retain the original voter order so a witness never changes identities halfway through. Disable this reduction if a new rule treats a particular voter differently.

The repaired protocol gives an independent way to count reachable states. A follower either has both requests waiting, or one chosen candidate, three possible grant phases, and two states for the other candidate’s request. This gives 1 + 2 × 3 × 2 = 13 local states. Of those, 12 can carry the restart flag.

For three followers the labeled count is 13³ + 3 × 12 × 13² = **8,281**. Counting multisets gives C(15, 3) + 12 × C(14, 2) = **1,547**. The tests verify both counts. The seven-node labeled search can consume substantially more memory. The browser always uses voter symmetry.

## Replay, sharing and minimization

A version 1 trace contains the size, protocol and an ordered array of scheduling decisions. Import validates known event tags and node IDs and reconstructs all state locally. URL fragments encode the same decisions plus the patch selection and cursor. No query service is required.

Replaying a fix can make a later action unavailable. For example, a rejected request produces no grant to deliver. The original slot stays in the timeline as a skipped event. This keeps a comparison aligned. Search itself only expands enabled events.

The shrinker tries deleting each action and reruns the trace after every deletion. It repeats until a complete pass removes nothing. This guarantees single-deletion minimality for that trace. Only the breadth-first search establishes a global minimum within the selected model.
