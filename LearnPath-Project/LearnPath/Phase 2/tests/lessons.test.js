'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {build} = require('../src/lessons.js');

function value(text) {
  const [n, d = 1] = text.split('/').map(Number);
  return n / d;
}

// Independently solve what the learner sees rather than trusting the answer key.
function solve(text) {
  if (text.includes('x')) {
    const [, coefficient, offset, result] = text.match(/^(\d*)x(?: \+ (\d+))? = (\d+)$/);
    return (+result - +(offset || 0)) / +(coefficient || 1);
  }
  const expression = text.split(' = ')[0];
  return expression.split(' + ').reduce((sum, term) =>
    sum + term.split(' × ').reduce((product, factor) => product * value(factor), 1), 0);
}

test('All topics and levels have a unique correct answer and a different valid worked example', () => {
  for (let topic = 0; topic < 3; topic++) {
    for (let level = 0; level < 3; level++) {
      const positions = new Set();
      for (let seed = 0; seed < 400; seed++) {
        const item = build(topic, 0, level, seed);
        const expected = solve(item.expression);
        const answers = item.choices.map(value);
        positions.add(item.correct);
        assert.equal(answers.length, 4);
        assert.equal(new Set(answers).size, 4);
        assert.ok(answers.every(x => Number.isFinite(x) && x > 0));
        assert.ok(Math.abs(answers[item.correct] - expected) < 1e-10);
        assert.equal(item.explanation.split(' = ').at(-1), item.choices[item.correct]);
        const exampleAnswer = value(item.support.split(' = ').at(-1));
        assert.ok(Math.abs(solve(item.support.split(' → ')[0]) - exampleAnswer) < 1e-10);
        assert.notEqual(exampleAnswer, answers[item.correct]);
      }
      assert.equal(positions.size, 4);
    }
  }
});

test('Changing the language or support never changes the question or answer order', () => {
  for (let topic = 0; topic < 3; topic++) {
    for (let level = 0; level < 3; level++) {
      const reference = build(topic, 0, level, 42);
      assert.deepEqual(build(topic, 0, level), reference);
      for (let format = 0; format < 3; format++) {
        for (const lang of ['en', 'ar']) {
          const item = build(topic, format, level, 42, lang);
          assert.equal(item.expression, reference.expression);
          assert.deepEqual(item.choices, reference.choices);
          assert.equal(item.correct, reference.correct);
          assert.equal(item.support.length > 0, format !== 2);
          if (lang === 'ar') {
            assert.match(item.question, /\p{Script=Arabic}/u);
            if (format === 1) assert.match(item.support, /\p{Script=Arabic}/u);
          }
        }
      }
    }
  }
});

test('Out-of-range inputs and mastered levels are rejected', () => {
  assert.throws(() => build(-1, 0, 0), RangeError);
  assert.throws(() => build(0, 1.5, 0), RangeError);
  assert.throws(() => build(0, 0, 3), RangeError);
  assert.throws(() => build(0, 0, 1, NaN), TypeError);
  assert.throws(() => build(0, 0, 1, 42, 'es'), RangeError);
});
