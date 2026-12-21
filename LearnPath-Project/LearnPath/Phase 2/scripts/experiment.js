'use strict';

/**
 * LearnPath controlled experiments. Run from the project root with
 *   node scripts/experiment.js [--pilot | --final]
 * The default builds both stages. Requires Node.js 18+ and no npm packages.
 */
const fs = require('node:fs');
const path = require('node:path');
const RL = require('../src/engine.js');

const common = {demoProfile: 'Builder', demoSeed: 42, limit: RL.LIMIT};
const PILOT = {
  ...common, trainEpisodes: 5000, trainSeeds: [42],
  evalEpisodes: 150, evalSeeds: [52026]
};
const FINAL = {
  ...common, trainEpisodes: 20000, trainSeeds: [42, 43, 44, 45, 46],
  evalEpisodes: 600, evalSeeds: [2026, 12026, 22026, 32026, 42026]
};
const policies = ['q', 'sarsa', 'random'];
const metrics = ['reward', 'successPct', 'steps', 'accuracyPct'];

function mean(numbers) {
  return numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
}

// The unit of replication is a training/evaluation seed pair, not an episode.
function aggregate(blocks) {
  const row = {};
  for (const metric of metrics) {
    const sample = blocks.map(block => block[metric]);
    const average = mean(sample);
    row[metric] = average;
    row[metric + 'SD'] = sample.length > 1
      ? Math.sqrt(sample.reduce((s, v) => s + (v - average) ** 2, 0) / (sample.length - 1))
      : null;
  }
  return row;
}

function converted(row) {
  return {
    reward: row.reward, successPct: row.success * 100,
    steps: row.length, accuracyPct: row.accuracy * 100
  };
}

function groupMeans(rows) {
  return Object.fromEntries(metrics.map(metric => [metric, mean(rows.map(r => r[metric]))]));
}

// Match policies on evaluation seed before subtracting. Percentage differences
// are percentage points, and negative step differences mean shorter episodes.
function pairedComparison(blocks, left, right) {
  const deltas = blocks.filter(b => b.algorithm === left).map(a => {
    const b = blocks.find(row => row.algorithm === right && row.evalSeed === a.evalSeed);
    return Object.fromEntries(metrics.map(metric => [metric, a[metric] - b[metric]]));
  });
  return {left, right, ...aggregate(deltas)};
}

function demo(model, config) {
  const initial = RL.PRESETS.find(p => p.name === config.demoProfile);
  const rng = RL.rng(config.demoSeed);
  const history = [];
  let state = {levels: initial.levels.slice(), tired: initial.tired};
  let totalReward = 0;
  for (let step = 1; step <= config.limit; step++) {
    const decision = RL.decide(model, state);
    const explanation = RL.explain(model, state);
    const result = RL.step(state, decision, rng);
    totalReward += result.reward;
    history.push({step, state, decision, explanation, result, totalReward});
    if (result.done) break;
    state = result.next;
  }
  return history;
}

function runExperiment(config) {
  const {trainSeeds, trainEpisodes, evalSeeds, evalEpisodes} = config;
  if (trainSeeds.length !== evalSeeds.length || !trainSeeds.length ||
      new Set(evalSeeds).size !== evalSeeds.length ||
      evalEpisodes % RL.PRESETS.length !== 0) {
    throw new Error('Use matched seed blocks and equal representation for each profile.');
  }
  const perSeed = [], episodes = [], curve = [], profileBlocks = [];
  const trace = {config};
  for (const [block, evalSeed] of evalSeeds.entries()) {
    for (const algorithm of policies) {
      const trainSeed = algorithm === 'random' ? null : trainSeeds[block];
      const model = trainSeed === null ? null : RL.train(algorithm, {
        episodes: trainEpisodes, seed: trainSeed
      });
      if (model) {
        for (const point of model.curve) {
          curve.push({algorithm, trainSeed, episode: point.episode, ...converted(point)});
        }
        if (block === 0) trace[algorithm] = demo(model, config);
      }
      // Fresh response streams, no exploration or updates to either Q table.
      const evaluation = RL.evaluate(model, {
        episodes: evalEpisodes, seed: evalSeed, details: true
      });
      const ids = {algorithm, trainSeed, evalSeed};
      perSeed.push({...ids, episodes: evaluation.episodes, ...converted(evaluation)});
      const rows = evaluation.rows.map(row => ({
        ...ids, episode: row.episode, profile: row.profile, ...converted(row)
      }));
      episodes.push(...rows);
      for (const {name: profile} of RL.PRESETS) {
        const subset = rows.filter(r => r.profile === profile);
        if (subset.length !== evalEpisodes / RL.PRESETS.length) {
          throw new Error('Unexpected number of episodes for ' + profile);
        }
        profileBlocks.push({...ids, profile, episodes: subset.length, ...groupMeans(subset)});
      }
    }
  }

  const count = evalSeeds.length * evalEpisodes;
  const summary = policies.map(algorithm => ({
    algorithm, episodes: count, ...aggregate(perSeed.filter(b => b.algorithm === algorithm))
  }));
  const byProfile = RL.PRESETS.flatMap(({name: profile}) => policies.map(algorithm => ({
    algorithm, profile, episodes: count / RL.PRESETS.length,
    ...aggregate(profileBlocks.filter(b => b.algorithm === algorithm && b.profile === profile))
  })));
  const paired = [['q','sarsa'], ['q','random'], ['sarsa','random']].map(
    ([left, right]) => pairedComparison(perSeed, left, right)
  );
  return {
    report: {config, summary, byProfile, perSeed, paired},
    episodes, curve, trace
  };
}

function sensitivity(agent) {
  return agent.importance.map(x => x.label + ' ' + x.score.toFixed(4)).join(' | ');
}

function whatIf(agent, labels) {
  const cf = agent.counterfactual;
  if (!cf) return 'No valid flip';
  const edits = cf.changes.map(c => c.label + ' ' + c.from + ' to ' + c.to);
  return edits.join(' + ') + ' => ' + labels[cf.action];
}

function traceTable(trace) {
  return ['q', 'sarsa'].flatMap(algorithm =>
    trace[algorithm].map(({step, state, decision, result, explanation, totalReward}) => ({
      algorithm, step, arithmetic: state.levels[0], fractions: state.levels[1],
      equations: state.levels[2], tired: state.tired,
      topic: RL.TOPICS[decision.topic], format: RL.FORMATS[decision.format],
      probabilityCorrect: result.probability, correct: result.correct,
      nextLevels: result.next.levels.join(' / '), nextTired: result.next.tired,
      reward: result.reward, totalReward, done: result.done,
      topicImportance: sensitivity(explanation.topic),
      topicCounterfactual: whatIf(explanation.topic, RL.TOPICS),
      formatImportance: sensitivity(explanation.format),
      formatCounterfactual: whatIf(explanation.format, RL.FORMATS)
    }))
  );
}

function csv(rows) {
  function cell(value) {
    if (value == null) return '';
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) throw new Error('A metric is not finite');
      return String(Number(value.toFixed(8)));
    }
    const text = String(value);
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }
  const columns = Object.keys(rows[0]);
  return columns.join(',') + '\n' + rows.map(row =>
    columns.map(key => cell(row[key])).join(',')
  ).join('\n') + '\n';
}

function dataGuide(report) {
  const c = report.config;
  const lines = [
    '# LearnPath experiment data', '',
    'All episodes are simulations. The results describe this learner model only.', '',
    '## Design', '',
    'Each trained policy uses ' + c.trainEpisodes + ' episodes per training seed. ' +
      'Training seeds are ' + c.trainSeeds.join(', ') + '. Evaluation seeds in the ' +
      'same order are ' + c.evalSeeds.join(', ') + '. Each evaluation block contains ' +
      c.evalEpisodes + ' episodes per policy and the same number of learners from each profile.',
    '',
    'The topic agent passes its choice to the format agent. Both agents use Q-learning ' +
      '(`q`) or both use SARSA (`sarsa`). The baseline (`random`) samples legal actions ' +
      'uniformly and has no training seed. Within a block, the three policies share the ' +
      'same initial profiles and response draws at matching episode and attempt indices.',
    '',
    '## Reading the files', '',
    '| File | Contents |', '| --- | --- |',
    '| summary.csv | Mean performance across equally weighted evaluation blocks. |',
    '| summary.json | Configuration, means, individual blocks, subgroups and paired differences at full precision. |',
    '| per_seed.csv | One row per policy and evaluation seed. |',
    '| by_profile.csv | The same metrics for each starting profile separately. |',
    '| paired_differences.csv | Left policy minus right policy, calculated within each block and then averaged. Percentages differ in percentage points. |',
    '| episodes.csv | One row per simulated evaluation episode. Use evalSeed and episode together to match policies. |',
    '| learning_curve.csv | Training averages over consecutive blocks with exploration enabled. The episode number ends each block. |',
    '| trace.csv | Agent choices, response, reward and both explanations by step for a separate demonstration. |',
    '| trace.json | The complete demonstration including Q values, margins, alternative states and edits. |',
    '',
    '## Metrics', '',
    '- **reward** is undiscounted episode return. The demonstration records each immediate reward separately.',
    '- **successPct** is the share reaching level 3 in every topic within ' + c.limit +
      ' checks. A single episode contributes either 0 or 100.',
    '- **steps** counts attempted checks and includes timeouts.',
    '- **accuracyPct** averages the percentage of successful checks within each episode, giving each episode equal weight.',
    '- **SD** is the sample standard deviation across evaluation blocks. A single block gives no estimate, shown as an empty CSV cell or JSON null.',
    '',
    '## Replaying the demonstration', '',
    'Choose ' + c.demoProfile + ', train with seed ' + c.trainSeeds[0] + ' for ' +
      c.trainEpisodes + ' episodes, then simulate from response seed ' + c.demoSeed +
      '. The trace uses no manual answers. Levels are ordered Arithmetic, Fractions, Equations. ' +
      'Each importance score is an average absolute change in the chosen action’s Q value. ' +
      'Each counterfactual describes the nearest state where the greedy action changes. ' +
      'The format comparison keeps the topic message fixed.', ''
  ];
  return lines.join('\n');
}

function writeResults(outputDir, result) {
  const {report, episodes, curve, trace} = result;
  fs.mkdirSync(outputDir, {recursive: true});
  const write = (file, contents) => fs.writeFileSync(path.join(outputDir, file), contents);
  write('DATA.md', dataGuide(report));
  write('summary.json', JSON.stringify(report, null, 2) + '\n');
  write('trace.json', JSON.stringify(trace, null, 2) + '\n');
  write('summary.csv', csv(report.summary));
  write('per_seed.csv', csv(report.perSeed));
  write('by_profile.csv', csv(report.byProfile));
  write('paired_differences.csv', csv(report.paired));
  write('episodes.csv', csv(episodes));
  write('learning_curve.csv', csv(curve));
  write('trace.csv', csv(traceTable(trace)));
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && !['--pilot', '--final'].includes(args[0]))) {
    console.error('Usage: node scripts/experiment.js [--pilot | --final]');
    process.exitCode = 1;
  } else {
    const output = path.resolve(__dirname, '../results');
    for (const [stage, config] of [['pilot', PILOT], ['final', FINAL]]) {
      if (args.length && args[0] !== '--' + stage) continue;
      const result = runExperiment(config);
      console.log('LearnPath ' + stage + ' study');
      console.table(result.report.summary);
      writeResults(stage === 'pilot' ? path.join(output, 'pilot') : output, result);
    }
  }
}

module.exports = {PILOT, FINAL, runExperiment, aggregate, csv, traceTable};
