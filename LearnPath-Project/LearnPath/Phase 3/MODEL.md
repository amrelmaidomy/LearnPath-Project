# LearnPath | model and experiment design

## Task

A simulated learner builds Arithmetic, Fractions and Equations skills. Each lesson is followed by a level-specific check. Its simulated pass probability reflects how well the activity prepares this learner for that check. This is a deliberately specified simulator, with no observed student records. All estimated benefits apply to the simulator only.

A shared state contains three integer skill levels from 0 to 3 and a fatigue flag. A value of 3 marks mastery. There are 128 encodings including two completed states. The topic agent sees this state and chooses an unmastered subject. The format agent sees that same state plus the topic message. It chooses Worked example, Guided practice or Challenge. Both observe the same outcome, next state and reward. They have separate Q-tables, with 128 × 3 and 384 × 3 allocated entries respectively, including unused entries. The episode ends when all skills reach 3 or 12 checks have been attempted. The clock is omitted from the tabular state, so decisions cannot condition on remaining time.

## Simulated responses

The following base probabilities use the current level of the selected topic.

| Level | Worked example | Guided practice | Challenge |
|---|---:|---:|---:|
| 0 | .91 | .57 | .28 |
| 1 | .60 | .91 | .59 |
| 2 | .40 | .71 | .94 |

Let A = max(0, 2 − Arithmetic) and F = max(0, 2 − Fractions). Subtract 0 for Arithmetic, .13 A for Fractions or .09 A + .12 F for Equations. If tired, also subtract .02, .08 or .32 for Worked example, Guided practice or Challenge respectively. Clip the probability to [.05, .98]. A uniform draw below the resulting probability is a pass. In a manual demo, the user can supply the outcome instead.

A pass raises only the selected topic by one. Failure leaves all levels unchanged. Worked example clears fatigue, Challenge sets it, and Guided practice sets it only on a failed check. Reward equals −0.5 per attempt, plus 2 for a pass or −1 for a failure, plus 1 on reaching level 3 in a topic and another 4 on completing all topics. Each bonus is paid once. The last step still earns these bonuses if successful at the limit.

## Training

Each experiment trains both agents with one algorithm. Each table updates the selected cell using Q ← Q + α (r + γ B − Q), with γ = .95. For Q-learning, B is the maximum valid value at the next observation. For SARSA, B is the value of the actual next ε-greedy action, which is carried into the next iteration. Both algorithms condition the next format observation on the next topic actually chosen by the topic agent. B = 0 for both agents on completion or timeout. This is independent learning with a shared payoff and changing partners, so single-agent convergence guarantees do not apply.

Over the training run, α declines linearly from .25 to .03. Each agent explores independently with ε declining linearly from .8 to .05 during the first 80% of training, then constant. Exploration is uniform over valid actions. Exploitation takes the first valid maximum in the displayed order, including ties. Both tables start at zero. Two thirds of training starts draw uniformly from the three profiles. The remaining third draw uniformly from all 126 unfinished state encodings to cover custom profiles.

## Evaluation

The final experiment uses five training seeds from 42 to 46. Each run trains for 20,000 episodes per algorithm and evaluates all three policies on 600 episodes each, divided equally among the three profiles. Test seeds are 2026, 12026, 22026, 32026 and 42026. The interactive episode and its training curve use the first training seed. The evaluation freezes all values and disables exploration. The three starting profiles are Starter (0,0,0, rested), Builder (2,1,0, rested) and Finisher (3,2,1, tired). The baseline samples uniformly among unfinished subjects and uniformly among all formats. A deterministic generator supplies a response seed per episode. Different policies face the same random numbers by episode and attempt, regardless of different stopping times. Baseline action draws use a separate stream. The evaluation draws new trajectories from the same simulator and profiles used for training.

The four metrics are mean undiscounted return, fraction fully mastered by the cap, mean checks used (timeouts included), and mean per-episode pass fraction. Curves average successive blocks of training episodes with exploration enabled, so compare policies using the frozen evaluation. Shorter starting profiles need fewer gains and permit lower maximum positive returns. Compare policies on matched mixes or the same profile.

## Explaining a frozen policy

1. For each input, replace its value with each other admissible value individually while retaining the selected topic as a legal option. Compute the mean absolute change in the original action's Q value. Higher scores identify local Q sensitivity in reward units. They include shifts in the estimated value of the learner state, even if the winner is unchanged.
2. Enumerate valid states with the actual topic still unmastered. Find one where the greedy action differs at the smallest sum of absolute level changes plus one for a fatigue flip. Break equal distances by the smallest state encoding. The format explanation always fixes the incoming topic, even if the topic agent would select a different topic there. If no eligible flip exists, report no alternative. This comparison diagnoses model behavior and makes no causal claim about interventions on real people.

The runner-up margin is the best valid Q value minus the second best. It is undefined when only one topic is eligible. It is measured in estimated discounted reward units, not a probability.
