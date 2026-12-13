# Exploratory question after reading aggregate results

The first output showed 1,038 kits across nine shifts, eight recorded failures and 190 successful jobs that missed their deadline. Overall A-B was 18 jobs. One shift was particularly late. Before inspecting job-level late subgroups, we defined this follow-up. It is exploratory and uses the same observations.

1. Of 190 late successes how many were already late before their job starts? Use job start strictly after due time, then also use first operation start because logging clocks may lag. Count how many of these were late even under a 60 second grace period. Repeat for the eight failures separately.
2. If each of the remaining jobs kept its actual execution time but had no pre-start wait, how many could arithmetically fit? This is a diagnostic upper bound. Removing all waits simultaneously is not a feasible plan on one device. Do not recommend any dispatch changes.
3. Most extreme 10% shifts, approximated with one shift here, could dominate. Show total excluding the shift with most late successes and the full range of leave-one-shift-out counts. Examine all eight other shifts. Show counts for both job-level success and punctual service at the assembly milestone.
4. Use a pre-existing second independent dataset for a prospective comparison if feasible. Without one, make no claim of generalization. Never claim delayed dispatch caused the misses or that hardware or staff are unnecessary. Long charging, station blockage, load, allocation or failure upstream might all affect later starts.
