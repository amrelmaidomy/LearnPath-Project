/* LearnPath. Dependency-free simulation and two-agent tabular learning.
 * The offline GUI and the Node experiments use this same implementation.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RL = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TOPICS = ['Arithmetic', 'Fractions', 'Equations'];
  const FORMATS = ['Worked example', 'Guided practice', 'Challenge'];
  const PRESETS = [
    { name: 'Starter', levels: [0, 0, 0], tired: false },
    { name: 'Builder', levels: [2, 1, 0], tired: false },
    { name: 'Finisher', levels: [3, 2, 1], tired: true }
  ];
  const LIMIT = 12;
  const GAMMA = 0.95;

  // Mulberry32 supplies reproducible pseudorandom draws without global state.
  function rng(seed) {
    if (!Number.isSafeInteger(seed)) throw new TypeError('Seed must be an integer');
    let x = seed >>> 0;
    return function () {
      x = (x + 0x6D2B79F5) >>> 0;
      let z = Math.imul(x ^ (x >>> 15), x | 1);
      z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Encode the three base-4 levels followed by the fatigue bit.
  function stateId(state) {
    const [a, f, e] = state.levels;
    return ((a * 4 + f) * 4 + e) * 2 + Number(state.tired);
  }

  function checkState(state) {
    if (!state || !Array.isArray(state.levels) || state.levels.length !== 3 ||
        !state.levels.every(x => Number.isInteger(x) && x >= 0 && x <= 3) ||
        typeof state.tired !== 'boolean') {
      throw new TypeError('Expected three integer skill levels (0–3) and a boolean tired flag');
    }
  }

  const STATES = Array.from({ length: 128 }, (_, i) => ({
    levels: [i >> 5, (i >> 3) & 3, (i >> 1) & 3],
    tired: Boolean(i & 1)
  }));
  const ALL = [0, 1, 2];
  const LEGAL = STATES.map(s => ALL.filter(i => s.levels[i] < 3));

  // A correct response means passing the check after the assigned activity.
  const BASE = [
    [0.91, 0.57, 0.28],
    [0.60, 0.91, 0.59],
    [0.40, 0.71, 0.94]
  ];
  const FATIGUE_COST = [0.02, 0.08, 0.32];

  function probability(state, { topic, format }) {
    const levels = state.levels;
    if (!ALL.includes(topic) || levels[topic] === 3 || !ALL.includes(format)) {
      throw new RangeError('Choose an unfinished topic and a valid format');
    }
    const a = Math.max(0, 2 - levels[0]);
    const f = Math.max(0, 2 - levels[1]);
    const gap = topic === 0 ? 0 : topic === 1 ? 0.13 * a : 0.09 * a + 0.12 * f;
    const fatigue = state.tired ? FATIGUE_COST[format] : 0;
    const p = BASE[levels[topic]][format] - gap - fatigue;
    return Math.min(0.98, Math.max(0.05, p));
  }

  // Pure state transition apart from the supplied response stream. A manual
  // outcome bypasses the sampled result but still advances that stream.
  function step(state, decision, random, manual = null) {
    const { topic, format } = decision;
    const p = probability(state, decision);
    const sampled = random() < p;
    const correct = manual == null ? sampled : manual;
    if (typeof correct !== 'boolean') throw new TypeError('Manual outcome must be boolean');
    const levels = state.levels.slice();
    if (correct) levels[topic]++;
    const next = { levels, tired: format === 2 || (format === 1 && !correct) };
    const mastered = levels[topic] === 3;
    const done = mastered && levels[0] + levels[1] + levels[2] === 9;
    const reward = -0.5 + (correct ? 2 : -1) + (mastered ? 1 : 0) + (done ? 4 : 0);
    return { next, reward, correct, probability: p, mastered, done };
  }

  function pick(options, random) {
    return options[Math.floor(random() * options.length)];
  }

  // First legal maximum breaks ties deterministically in both training and use.
  function best(row, legal) {
    let choice = legal[0];
    for (let i = 1; i < legal.length; i++) {
      if (row[legal[i]] > row[choice]) choice = legal[i];
    }
    return choice;
  }

  function choose(model, id, epsilon, policyRng) {
    const legal = LEGAL[id];
    if (!model) return { topic: pick(legal, policyRng), format: pick(ALL, policyRng) };
    const topic = epsilon && policyRng() < epsilon
      ? pick(legal, policyRng) : best(model.topicQ[id], legal);
    // Agent 1 sends its selected topic to Agent 2 before the latter acts.
    const format = epsilon && policyRng() < epsilon
      ? pick(ALL, policyRng) : best(model.formatQ[3 * id + topic], ALL);
    return { topic, format };
  }

  function decide(model, state) {
    checkState(state);
    const id = stateId(state);
    if (!LEGAL[id].length) return null;
    const { topic, format } = choose(model, id, 0);
    return {
      topic, format,
      topicValues: model.topicQ[id].map((v, i) => state.levels[i] === 3 ? null : v),
      formatValues: model.formatQ[3 * id + topic].slice()
    };
  }

  function update(model, id, action, reward, nextId, nextAction, alpha) {
    const { topicQ, formatQ, algorithm } = model;
    const tq = topicQ[id];
    const fq = formatQ[3 * id + action.topic];
    let topicTarget = reward;
    let formatTarget = reward;
    // No bootstrapping on the last transition, including a timeout.
    if (nextAction) {
      const nextT = topicQ[nextId];
      const nextF = formatQ[3 * nextId + nextAction.topic];
      const onPolicy = algorithm === 'sarsa';
      topicTarget += GAMMA * nextT[onPolicy ? nextAction.topic : best(nextT, LEGAL[nextId])];
      formatTarget += GAMMA * nextF[onPolicy ? nextAction.format : best(nextF, ALL)];
    }
    tq[action.topic] += alpha * (topicTarget - tq[action.topic]);
    fq[action.format] += alpha * (formatTarget - fq[action.format]);
  }

  function episode(model, initial, responseRng, policyRng, epsilon = 0, alpha = 0) {
    let state = initial;
    let id = stateId(state);
    let action = choose(model, id, epsilon, policyRng);
    let reward = 0;
    let passes = 0;
    for (let length = 1; length <= LIMIT; length++) {
      const out = step(state, action, responseRng);
      reward += out.reward;
      passes += Number(out.correct);
      const nextId = stateId(out.next);
      const terminal = out.done || length === LIMIT;
      const nextAction = terminal ? null : choose(model, nextId, epsilon, policyRng);
      if (alpha > 0) update(model, id, action, out.reward, nextId, nextAction, alpha);
      if (terminal) return { reward, success: Number(out.done), length, accuracy: passes / length };
      state = out.next;
      id = nextId;
      action = nextAction; // SARSA must execute the action used in its target.
    }
  }

  function totals() {
    return { reward: 0, success: 0, length: 0, accuracy: 0 };
  }

  function add(sum, row) {
    sum.reward += row.reward;
    sum.success += row.success;
    sum.length += row.length;
    sum.accuracy += row.accuracy;
  }

  function mean(sum, count) {
    const result = {};
    for (const key of Object.keys(sum)) result[key] = sum[key] / count;
    return result;
  }

  function checkCount(n) {
    if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('Episodes must be a positive integer');
  }

  function train(algorithm, { episodes = 20000, seed = 42 } = {}) {
    if (algorithm !== 'q' && algorithm !== 'sarsa') throw new TypeError('Use q or sarsa');
    checkCount(episodes);
    const starts = rng(seed);
    const policyRng = rng(seed ^ 0x219B5D6F);
    const responseSeeds = rng(seed ^ 0xA7EC851B);
    const model = {
      algorithm, seed, episodes,
      topicQ: Array.from({ length: 128 }, () => [0, 0, 0]),
      formatQ: Array.from({ length: 384 }, () => [0, 0, 0]),
      curve: []
    };
    const blockSize = Math.ceil(episodes / 50);
    let sum = totals();
    let count = 0;
    for (let i = 0; i < episodes; i++) {
      const progress = i / Math.max(1, episodes - 1);
      const epsilon = Math.max(0.05, 0.8 - 0.75 * progress / 0.8);
      const alpha = 0.25 - 0.22 * progress;
      // Both completed encodings (126,127) are excluded from random starts.
      const start = starts() < 2 / 3 ? pick(PRESETS, starts) : STATES[Math.floor(starts() * 126)];
      const responseRng = rng(Math.floor(responseSeeds() * 4294967296));
      add(sum, episode(model, start, responseRng, policyRng, epsilon, alpha));
      count++;
      if (count === blockSize || i + 1 === episodes) {
        model.curve.push({ episode: i + 1, ...mean(sum, count) });
        sum = totals();
        count = 0;
      }
    }
    return model;
  }

  function evaluate(model, { episodes = 600, seed = 2026, profile = null, details = false } = {}) {
    checkCount(episodes);
    if (profile) {
      checkState(profile);
      if (stateId(profile) >= 126) throw new RangeError('Evaluation requires an unfinished profile');
    }
    const responseSeeds = rng(seed);
    const policyRng = rng(seed ^ 0xDF38A9A1);
    const sum = totals();
    const rows = [];
    for (let i = 0; i < episodes; i++) {
      const start = profile || PRESETS[i % PRESETS.length];
      // Re-seed each episode to align exogenous response draws across policies
      // even if the previous learner finished early under one of the policies.
      const responseRng = rng(Math.floor(responseSeeds() * 4294967296));
      const row = episode(model, start, responseRng, policyRng);
      add(sum, row);
      if (details) rows.push({ episode: i + 1, profile: start.name || 'Custom', ...row });
    }
    const result = { ...mean(sum, episodes), episodes, seed };
    if (details) result.rows = rows;
    return result;
  }

  const LABELS = [...TOPICS, 'Fatigue'];

  function differences(state, other) {
    const changes = [];
    for (let feature = 0; feature < 4; feature++) {
      const from = feature < 3 ? state.levels[feature] : state.tired;
      const to = feature < 3 ? other.levels[feature] : other.tired;
      if (from !== to) changes.push({ feature, label: LABELS[feature], from, to });
    }
    return changes;
  }

  function explainAgent(model, state, actual, isFormat) {
    const action = isFormat ? actual.format : actual.topic;
    const values = isFormat ? actual.formatValues : actual.topicValues;
    const ranking = values.filter(v => v !== null).sort((a, b) => b - a);
    const margin = ranking.length > 1 ? ranking[0] - ranking[1] : null;
    const importance = LABELS.map((label, feature) => ({ feature, label, score: 0 }));
    const counts = [0, 0, 0, 0];
    let counterfactual = null;

    for (let id = 0; id < 126; id++) {
      const other = STATES[id];
      // Keep the actual topic eligible. For the second agent the message
      // stays fixed even if the first agent would now choose a different one.
      if (other.levels[actual.topic] === 3) continue;
      const row = isFormat ? model.formatQ[3 * id + actual.topic] : model.topicQ[id];
      const changes = differences(state, other);
      if (changes.length === 1) {
        // Exact one-feature perturbation of the original action's value.
        const f = changes[0].feature;
        importance[f].score += Math.abs(row[action] - values[action]);
        counts[f]++;
      }
      const alternative = best(row, isFormat ? ALL : LEGAL[id]);
      if (alternative === action) continue;
      const distance = changes.reduce((sum, c) => sum + Math.abs(Number(c.to) - Number(c.from)), 0);
      if (counterfactual && distance >= counterfactual.distance) continue;
      counterfactual = {
        state: { levels: other.levels.slice(), tired: other.tired },
        action: alternative,
        values: row.map((v, i) => !isFormat && other.levels[i] === 3 ? null : v),
        distance, changes
      };
    }
    for (const item of importance) item.score /= counts[item.feature];
    return { action, values, margin, importance, counterfactual };
  }

  function explain(model, state) {
    const actual = decide(model, state);
    if (!actual) return null;
    return {
      topic: explainAgent(model, state, actual, false),
      format: explainAgent(model, state, actual, true)
    };
  }

  return { TOPICS, FORMATS, PRESETS, LIMIT, GAMMA, rng, stateId, probability,
    step, decide, train, evaluate, explain };
});
