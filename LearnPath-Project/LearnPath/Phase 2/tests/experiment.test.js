'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const RL = require('../src/engine.js');
const {PILOT, FINAL, runExperiment, aggregate, csv, traceTable} = require('../scripts/experiment.js');

const metrics = ['reward', 'successPct', 'steps', 'accuracyPct'];
function same(a, b) {
  assert.ok(Math.abs(a - b) < 1e-8, a + ' != ' + b);
}

test('sample SD is calculated across blocks and undefined for a single block', () => {
  const values = [1, 2, 3].map(n => Object.fromEntries(metrics.map(key => [key, n])));
  const sample = aggregate(values);
  const pilot = aggregate(values.slice(0, 1));
  for (const key of metrics) {
    assert.equal(sample[key], 2);
    assert.equal(sample[key + 'SD'], 1);
    assert.equal(pilot[key + 'SD'], null);
  }
});

test('pilot and final studies keep evaluation streams separate and balanced', () => {
  assert.ok(PILOT.evalSeeds.every(seed => !FINAL.evalSeeds.includes(seed)));
  assert.equal(PILOT.trainSeeds.length, 1);
  assert.ok(FINAL.trainSeeds.length >= 5);
  assert.ok(FINAL.evalEpisodes >= 500);
  for (const config of [PILOT, FINAL]) {
    assert.equal(config.evalEpisodes % RL.PRESETS.length, 0);
    assert.equal(config.evalSeeds.length, config.trainSeeds.length);
  }
});

test('controlled study reconstructs all overall and subgroup statistics from the raw data', () => {
  const result = runExperiment(FINAL);
  const {report, episodes, curve} = result;
  const N = FINAL.evalEpisodes * FINAL.evalSeeds.length;
  assert.equal(episodes.length, 3 * N);
  assert.equal(report.perSeed.length, 3 * FINAL.trainSeeds.length);
  assert.equal(report.byProfile.length, 3 * RL.PRESETS.length);
  for (const summary of [...report.summary, ...report.byProfile, ...report.perSeed]) {
    const subset = episodes.filter(r => r.algorithm === summary.algorithm &&
      (!summary.profile || r.profile === summary.profile) &&
      (!summary.evalSeed || r.evalSeed === summary.evalSeed));
    assert.equal(subset.length, summary.episodes);
    for (const metric of metrics) {
      same(summary[metric], subset.reduce((s, r) => s + r[metric], 0) / subset.length);
    }
  }
  for (const comparison of report.paired) {
    const left = report.summary.find(r => r.algorithm === comparison.left);
    const right = report.summary.find(r => r.algorithm === comparison.right);
    for (const metric of metrics) same(comparison[metric], left[metric] - right[metric]);
  }
  const baseline = report.summary.find(r => r.algorithm === 'random');
  for (const alg of ['q', 'sarsa']) {
    const policy = report.summary.find(r => r.algorithm === alg);
    assert.ok(policy.reward > baseline.reward && policy.successPct > baseline.successPct);
    for (const seed of FINAL.trainSeeds) {
      const points = curve.filter(row => row.algorithm === alg && row.trainSeed === seed);
      assert.equal(points.at(-1).episode, FINAL.trainEpisodes);
      assert.ok(points.every((p, i) => !i || p.episode > points[i-1].episode));
    }
  }
});

test('stored trace decisions, XAI and outcomes reproduce a full Builder episode', () => {
  const {trace} = runExperiment(PILOT);
  const table = traceTable(trace);
  assert.equal(table.length, trace.q.length + trace.sarsa.length);
  assert.equal(csv(table).trim().split('\n').length, table.length + 1);
  for (const alg of ['q', 'sarsa']) {
    const model = RL.train(alg, {seed: PILOT.trainSeeds[0], episodes: PILOT.trainEpisodes});
    const random = RL.rng(PILOT.demoSeed);
    let total = 0;
    let state = RL.PRESETS.find(p => p.name === PILOT.demoProfile);
    for (const entry of trace[alg]) {
      assert.deepEqual(state.levels, entry.state.levels);
      assert.equal(state.tired, entry.state.tired);
      const decision = RL.decide(model, state);
      assert.deepEqual(decision, entry.decision);
      assert.deepEqual(RL.explain(model, state), entry.explanation);
      const actual = RL.step(state, decision, random);
      assert.deepEqual(actual, entry.result);
      total += actual.reward;
      same(total, entry.totalReward);
      state = actual.next;
    }
    assert.ok(trace[alg].at(-1).result.done || trace[alg].length === RL.LIMIT);
  }
});
