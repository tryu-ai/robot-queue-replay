# What if idle robots had somewhere else to wait?

Follow-up written after seeing the [first experiment](plan.md) and reading the simulator's waiting rule, before building or running the changes below. The original case does not configure waiting places. The 300/hour traffic setting finished all jobs on zero of 64 streams with either 12 or 16 robots even though no passing cycle was reported. This justifies another question. It does not identify an explanation.

## Three configurations

Use a new block of seeds 301–332. Keep the same grid, eight terminals, initial positions, first 900 seconds of incoming jobs, 900 seconds to finish, timestep, disturbances and reporting periods. Use both traffic rules, both 12 and 16 robots and the same four rates as in the first experiment. Cross those conditions with three settings.

1. **Original.** No waiting configuration or extra space.
2. **Unused.** Append one 8 m spur outward from each of the eight nodes along the top edge and eight along the bottom edge. Each new place is connected only to its parent in both directions and is never a pickup or drop. Do not configure waiting. This checks whether adding the layout alone changes the comparison.
3. **Assigned.** Same extra places. Tell the simulator they are waiting places via its scenario waiting list. No other edits. This changes both idle behavior and travel. Its effect is not an estimate of the independent value of new floor space or software.

The scenario remains illustrative. A real site could lack the space or need a different arrangement, modeling and testing. Making 16 waiting places has a cost. An idle move could change the rest of a schedule and the order of subsequent disturbances.

## Scoring

Main follow-up at offered rate 300/hour with traffic. Report all 32 paired outcomes, changes in mean completions at 15 and 30 minutes, the number of fully cleared runs, and detected cycles and overlaps. Compare assigned vs unused for each fleet separately. Compare the marginal benefit of 16 vs 12 under each setting. A reversal in the *mean* requires opposite signs at the same horizon (zero is neutral). Compute how many pairs also reverse, distinguishing the two directions. Use observed counts. No inference about industry rates.

Report all 1,536 scenarios even if the control changes, if waiting reduces completions, or if a final minute remains busy. Controls need not keep identical internal identifiers. Count changes in per-minute completion vectors and in finished totals. Recheck the observed direction at other loads and under the other controller. A second look with seeds 401–432 will repeat the primary 300/hour block for all three settings, both fleet sizes and both policies without further changes. Keep that 384-run confirmation distinct from the four-load set. Total 1,920 extra runs. No pooling with the original 2,688. Local hashes only.
