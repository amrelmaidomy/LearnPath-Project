'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const RL = require('../src/engine.js');

const states = [];
for (let a = 0; a <= 3; ++a) {
  for (let f = 0; f <= 3; ++f) {
    for (let e = 0; e <= 3; ++e) {
      for (const tired of [false, true]) {
        states.push(Object.freeze({levels: Object.freeze([a, f, e]), tired}));
      }
    }
  }
}
const complete = s => s.levels.every(x => x === 3);
const almost = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' != ' + b);
const mean = values => values.reduce((n, x) => n + x, 0) / values.length;
const ids = [0, 1, 2];
const learners = ['q', 'sarsa'];

test('all 128 states have unique valid table indices', () => {
  const indices = states.map(s => RL.stateId(s)).sort((a,b) => a - b);
  assert.deepEqual(indices, Array.from({length: 128}, (_, i) => i));
  assert.equal(states.filter(complete).length, 2);
});

test('correctness probabilities include prerequisites, fatigue and clipping', () => {
  const sample = {levels: [0, 1, 2], tired: true};
  const p = (topic, format) => RL.probability(sample, {topic, format});
  almost(p(0, 0), 0.91 - 0.02);
  almost(p(1, 1), 0.91 - 2 * 0.13 - 0.08);
  almost(p(2, 2), 0.94 - 2 * 0.09 - 0.12 - 0.32);
  almost(RL.probability(RL.PRESETS[0], {topic: 2, format: 2}), 0.05);
});

test('all legal decisions change only the selected skill and pay each bonus once', () => {
  for (const state of states) {
    for (const topic of ids) {
      if (state.levels[topic] === 3) continue;
      for (const format of ids) {
        const action = {topic, format};
        const p = RL.probability(state, action);
        assert.ok(p >= 0.05 && p <= 0.98);
        for (const pass of [true, false]) {
          const expected = state.levels.slice();
          if (pass) expected[topic]++;
          // Manual outcomes override even a uniform draw pointing the other way.
          const result = RL.step(state, action, () => pass ? 0.999 : 0, pass);
          assert.equal(result.correct, pass);
          assert.deepEqual(result.next.levels, expected);
          assert.equal(result.next.tired, format === 2 || (format === 1 && !pass));
          const mastered = expected[topic] === 3;
          const done = expected.every(x => x === 3);
          assert.equal(result.mastered, mastered);
          assert.equal(result.done, done);
          almost(result.reward, (pass ? 1.5 : -1.5) + Number(mastered) + 4 * Number(done));
          almost(result.probability, p);
          const uniform = pass ? p - 0.001 : p;
          assert.equal(RL.step(state, action, () => uniform).correct, pass);
        }
      }
    }
  }
});

test('topic choice masks mastered actions, and its message changes format choice', () => {
  const model = RL.train('q', {episodes: 1, seed: 1});
  const state = {levels: [3, 0, 2], tired: false};
  const i = RL.stateId(state);
  model.topicQ[i] = [100, -1, -2];
  model.formatQ[3 * i + 1] = [3, 7, 5];
  model.formatQ[3 * i + 2] = [0, 0, 8];
  const first = RL.decide(model, state);
  assert.deepEqual(first.topicValues, [null, -1, -2]);
  assert.deepEqual([first.topic, first.format], [1, 1]);
  model.topicQ[i][2] = 0;
  const second = RL.decide(model, state);
  assert.deepEqual([second.topic, second.format], [2, 2]);
  for (const finished of states.filter(complete)) {
    assert.equal(RL.decide(model, finished), null);
    assert.equal(RL.explain(model, finished), null);
  }
});

test('both algorithms learn distinct reproducible tables and terminate curve blocks at budget', () => {
  const models = learners.map(algorithm => {
    const options = {episodes: 1003, seed: 77};
    const model = RL.train(algorithm, options);
    assert.deepEqual(model, RL.train(algorithm, options));
    assert.equal(model.algorithm, algorithm);
    assert.equal(model.curve.at(-1).episode, options.episodes);
    for (const table of [model.topicQ, model.formatQ]) {
      assert.ok(table.some(row => row.some(q => q !== 0)));
      assert.ok(table.every(row => row.length === 3 && row.every(Number.isFinite)));
    }
    return model;
  });
  assert.notDeepEqual(models[0].topicQ, models[1].topicQ);
  assert.notDeepEqual(models[0].formatQ, models[1].formatQ);
});

test('frozen paired evaluations reproduce every episode, metric and stopping rule', () => {
  for (const model of [null, ...learners.map(alg => RL.train(alg, {episodes: 1000, seed: 9}))]) {
    const before = JSON.stringify(model);
    const options = {episodes: 120, seed: 102, details: true};
    const evaluation = RL.evaluate(model, options);
    assert.deepEqual(RL.evaluate(model, options), evaluation);
    assert.equal(JSON.stringify(model), before);
    assert.equal(evaluation.rows.length, options.episodes);
    for (const metric of ['reward', 'success', 'length', 'accuracy']) {
      almost(evaluation[metric], mean(evaluation.rows.map(row => row[metric])));
    }
    evaluation.rows.forEach((row, i) => {
      const preset = RL.PRESETS[i % RL.PRESETS.length];
      assert.equal(row.profile, preset.name);
      assert.equal(row.episode, i + 1);
      assert.ok(row.length > 0 && row.length <= RL.LIMIT);
      assert.ok(row.success === 0 || row.success === 1);
      if (!row.success) assert.equal(row.length, RL.LIMIT);
      const passes = Math.round(row.accuracy * row.length);
      const needed = preset.levels.reduce((sum, level) => sum + 3 - level, 0);
      assert.equal(row.success, Number(passes === needed));
    });
  }
});

const features = s => [...s.levels, Number(s.tired)];
function distances(a, b) {
  const other = features(b);
  return features(a).map((value, i) => Math.abs(value - other[i]));
}

test('both XAI outputs agree with exhaustive independent table lookups for each agent', () => {
  for (const alg of learners) {
    const model = RL.train(alg, {episodes: 2000, seed: 99});
    for (const state of states.filter(s => !complete(s))) {
      const decision = RL.decide(model, state);
      const explanation = RL.explain(model, state);
      const topic = decision.topic;
      const eligible = states.filter(s => s.levels[topic] < 3);
      for (const agent of ['topic', 'format']) {
        const x = explanation[agent];
        const lookup = s => agent === 'topic'
          ? model.topicQ[RL.stateId(s)].map((q, i) => s.levels[i] === 3 ? null : q)
          : model.formatQ[3 * RL.stateId(s) + topic];
        assert.equal(x.action, decision[agent]);
        assert.deepEqual(x.values, lookup(state));
        const sorted = x.values.filter(q => q != null).sort((a, b) => b - a);
        if (sorted.length === 1) assert.equal(x.margin, null);
        else almost(x.margin, sorted[0] - sorted[1]);

        const changes = [[], [], [], []];
        let winner = null;
        for (const other of eligible) {
          const delta = distances(state, other);
          const cost = delta.reduce((total, d) => total + d, 0);
          const values = lookup(other);
          const choice = values.indexOf(Math.max(...values.filter(q => q != null)));
          if (delta.filter(Boolean).length === 1) {
            const index = delta.findIndex(Boolean);
            changes[index].push(Math.abs(values[x.action] - x.values[x.action]));
          }
          if (choice !== x.action && (!winner || cost < winner.distance ||
              (cost === winner.distance && RL.stateId(other) < RL.stateId(winner.state)))) {
            winner = {state: other, distance: cost, action: choice, values};
          }
        }
        assert.equal(x.importance.length, 4);
        for (let k = 0; k < 4; k++) {
          assert.equal(x.importance[k].feature, k);
          almost(x.importance[k].score, mean(changes[k]));
        }
        const cf = x.counterfactual;
        if (!winner) assert.equal(cf, null);
        else {
          for (const field of Object.keys(winner)) assert.deepEqual(cf[field], winner[field]);
          const reconstructed = [...state.levels, state.tired];
          for (const edit of cf.changes) {
            assert.equal(edit.from, reconstructed[edit.feature]);
            reconstructed[edit.feature] = edit.to;
          }
          assert.deepEqual(reconstructed, [...cf.state.levels, cf.state.tired]);
        }
      }
    }
  }
});

test('the off-policy and on-policy targets diverge on a known exploration step', () => {
  // In the first episode for seed 13, check 5 uses guided Fractions at [3,1,0].
  // It fails (-1.5) and the tired learner is assigned a worked example. Its
  // Q estimate at that next state is -0.375 from check 4. Other formats are
  // unseen (zero). Only this check updates the inspected entry, with alpha .25.
  const row = 3 * RL.stateId({levels: [3, 1, 0], tired: false}) + 1;
  const options = {episodes: 1, seed: 13};
  const q = RL.train('q', options);
  const s = RL.train('sarsa', options);
  almost(q.formatQ[row][1], 0.25 * (-1.5 + 0.95 * 0));
  almost(s.formatQ[row][1], 0.25 * (-1.5 + 0.95 * -0.375));
  // Check 1 is a pass reaching Arithmetic mastery. Both tables share the payoff.
  for (const model of [q, s]) {
    const first = RL.stateId(RL.PRESETS[1]);
    almost(model.topicQ[first][0], 0.25 * 2.5);
    almost(model.formatQ[3 * first][1], 0.25 * 2.5);
  }
});

test('the evaluation response seed resets each episode even after early completion', () => {
  const seed = 1234;
  const models = learners.map(alg => RL.train(alg, {seed: 123, episodes: 2000}));
  const records = models.map(m => RL.evaluate(m, {seed, episodes: 60, details: true}).rows);
  const seeds = RL.rng(seed);
  for (let i = 0; i < records[0].length; i++) {
    const episodeSeed = Math.floor(seeds() * 2 ** 32);
    for (const [index, model] of models.entries()) {
      const random = RL.rng(episodeSeed);
      let state = RL.PRESETS[i % 3], total = 0;
      for (let j = 1; j <= RL.LIMIT; j++) {
        const outcome = RL.step(state, RL.decide(model, state), random);
        state = outcome.next;
        total += outcome.reward;
        if (outcome.done || j === RL.LIMIT) {
          assert.equal(j, records[index][i].length);
          almost(total, records[index][i].reward);
          break;
        }
      }
    }
  }
});
