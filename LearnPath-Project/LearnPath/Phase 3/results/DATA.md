# LearnPath experiment data

All episodes are simulations. The results describe this learner model only.

## Design

Each trained policy uses 20000 episodes per training seed. Training seeds are 42, 43, 44, 45, 46. Evaluation seeds in the same order are 2026, 12026, 22026, 32026, 42026. Each evaluation block contains 600 episodes per policy and the same number of learners from each profile.

The topic agent passes its choice to the format agent. Both agents use Q-learning (`q`) or both use SARSA (`sarsa`). The baseline (`random`) samples legal actions uniformly and has no training seed. Within a block, the three policies share the same initial profiles and response draws at matching episode and attempt indices.

## Reading the files

| File | Contents |
| --- | --- |
| summary.csv | Mean performance across equally weighted evaluation blocks. |
| summary.json | Configuration, means, individual blocks, subgroups and paired differences at full precision. |
| per_seed.csv | One row per policy and evaluation seed. |
| by_profile.csv | The same metrics for each starting profile separately. |
| paired_differences.csv | Left policy minus right policy, calculated within each block and then averaged. Percentages differ in percentage points. |
| episodes.csv | One row per simulated evaluation episode. Use evalSeed and episode together to match policies. |
| learning_curve.csv | Training averages over consecutive blocks with exploration enabled. The episode number ends each block. |
| trace.csv | Agent choices, response, reward and both explanations by step for a separate demonstration. |
| trace.json | The complete demonstration including Q values, margins, alternative states and edits. |

## Metrics

- **reward** is undiscounted episode return. The demonstration records each immediate reward separately.
- **successPct** is the share reaching level 3 in every topic within 12 checks. A single episode contributes either 0 or 100.
- **steps** counts attempted checks and includes timeouts.
- **accuracyPct** averages the percentage of successful checks within each episode, giving each episode equal weight.
- **SD** is the sample standard deviation across evaluation blocks. A single block gives no estimate, shown as an empty CSV cell or JSON null.

## Replaying the demonstration

Choose Builder, train with seed 42 for 20000 episodes, then simulate from response seed 42. The trace uses no manual answers. Levels are ordered Arithmetic, Fractions, Equations. Each importance score is an average absolute change in the chosen action’s Q value. Each counterfactual describes the nearest state where the greedy action changes. The format comparison keeps the topic message fixed.
