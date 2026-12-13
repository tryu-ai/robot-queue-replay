# Can low average occupancy still produce long waits?

Local analysis plan, 2026-12-13 UTC. Written after inspecting the source card, metadata schema, a sample episode and published summary statistics, before running any queue simulation for this study. The companion hash is a local record, with no independent time attestation.

## Inputs

BodenAI RW-RL-HIL-Dataset revision 9290f5a96dc91ea58256e81d9ce2dd9621890b51. Use the nine normalized meta/episodes.jsonl files, including all zero-intervention episodes. Each range includes both endpoints on a retained 15 Hz grid. Expected source totals from the card are 3,347 episodes, 4,440,155 frames, 506,832 control frames in 6,408 runs. Stop if those or the per-episode ranges disagree. The dataset is selected for human intervention and is NOT a synchronized fleet or a sample of normal deployment rates.

## Main comparison

Create six hypothetical independent work lanes. Shuffle all episodes once per replay and deal them round robin in order, without dropping, trimming or resampling. Simulate a closed system. All lanes start together. A lane advances autonomously to a recorded run, makes a request, and its local clock stops while it waits. One helper is busy for the original duration of that run. After service the lane continues. There is no delay between episodes in the primary scenario. Helpers are identical and do not preempt. Earliest arriving request first, with ties broken by lane number. Keep exact integer frame ticks.

Compare **one versus two helpers** on the same 100 permutations. Shuffle lexicographically sorted task folders and ascending episode indices together via Fisher-Yates with xorshift32, seeds 1 through 100 inclusive, drawing an index by floor(u × n / 2^32) from each new unsigned state u. Each permutation creates one pair. No reordering after seeing the results.

Primary outcome is the per-replay fraction of all 6,408 requests waiting **strictly longer than five seconds before a helper starts**. Five seconds is an illustrative reporting threshold, not a service or safety target. Report median, 5th and 95th nearest ranks across permutations and paired change. Check whether one helper has more than 5% over threshold in a majority of replays even with total nominal load below one, and whether a second helper brings the fraction down. Report a negative result if that fails. Report actual numerators for seed 1. Secondary outcomes are p95 wait including zeros, total waiting time, maximum wait, and completion time for all lanes relative to unlimited helpers with the same overhead assumptions. These measure queue delay, not service quality, success or safety.

## Stress tests and limits

Use the same seeds for 2, 4, 6, 8 and 10 lanes and 1, 2 or 3 helpers (cap at lane count). Compare extra handoff time per request of 0 or 2 seconds and between-episode idle gaps of 0 or 15 seconds. Repeat the primary settings within each individual task. Do not treat variation under shuffling as a population confidence interval. Recheck at least the primary results using a second implementation with a distinct scheduler. Include synthetic tie, no-wait, overload, threshold boundary and empty-run checks.

The results can refute a general inference from averages. They cannot establish the staffing level at any site. Arrival clocks, task sequence across lanes, pausing, overheads, thresholds and assignment are hypothetical. Real operators may be occupied outside labelled control, waiting can change later actions, and common incidents, shifts, resets and interruptions require local evidence. A separate fixed-arrival CSV mode tests hypothetical observed arrivals with no lane feedback. Do not combine the two as if they were measurements of the same process.
