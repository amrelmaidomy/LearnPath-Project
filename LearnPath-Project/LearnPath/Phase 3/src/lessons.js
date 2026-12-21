/* Offline practice content. No learner or training RNG state is consumed here. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Lessons = factory();
})(typeof window === 'object' ? window : globalThis, function () {
  'use strict';

  // A local stream makes a lesson replayable even after changing the UI language.
  function integers(seed) {
    let state = Math.imul(seed, 0x9e3779b1);
    return (min, max) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return min + Math.floor((state / 4294967296) * (max - min + 1));
    };
  }

  // Canonical form also prevents an equivalent fraction appearing as a distractor.
  function fraction(n, d) {
    let a = n, b = d;
    while (b) [a, b] = [b, a % b];
    return d === a ? String(n / a) : `${n / a}/${d / a}`;
  }

  function problem(expression, answer, distractors, solution, hint) {
    return {expression, answer: String(answer), distractors: distractors.map(String), solution, hint};
  }

  function rationalProblem(expression, n, d, mistake, working, hint) {
    const answer = fraction(n, d);
    const raw = `${n}/${d}`;
    const solution = [expression, working, raw, answer === raw ? '' : answer].filter(Boolean).join(' = ');
    return problem(expression + ' = ?', answer,
      [mistake, fraction(n - 1, d), fraction(n + 1, d)], solution, hint);
  }

  // Each topic has three ascending levels. The same generators produce solved
  // examples, so scaffolding always demonstrates the operation being assessed.
  const arithmetic = [
    (pick, t) => {
      const a = 10 * pick(1, 4) + pick(6, 9), b = pick(5, 9), sum = a + b;
      const gap = 10 - a % 10;
      return problem(`${a} + ${b} = ?`, sum, [sum - 10, sum - 1, sum + 1],
        `${a} + ${b} = ${a + gap} + ${b - gap} = ${sum}`,
        t('Move enough ones from the second number to complete the next ten.',
          'انقل من العدد الثاني ما يكفي لإكمال العشرة التالية في العدد الأول.'));
    },
    (pick, t) => {
      const tens = 10 * pick(1, 3), ones = pick(2, 9), b = pick(2, 6);
      const a = tens + ones, product = a * b;
      return problem(`${a} × ${b} = ?`, product, [tens * b, product - b, product + b],
        `${a} × ${b} = ${tens * b} + ${ones * b} = ${product}`,
        t('Multiply the tens and the ones separately, then add the products.',
          'اضرب العشرات والآحاد كلًّا على حدة، ثم اجمع الناتجين.'));
    },
    (pick, t) => {
      const a = pick(7, 29), b = pick(2, 9), c = pick(2, 9), result = a + b * c;
      return problem(`${a} + ${b} × ${c} = ?`, result, [(a + b) * c, result - c, result + c],
        `${a} + ${b} × ${c} = ${a} + ${b * c} = ${result}`,
        t('Multiply the last two numbers before adding the first.',
          'اضرب العددين الأخيرين قبل أن تضيف العدد الأول.'));
    }
  ];

  const fractions = [
    (pick, t) => {
      const d = pick(5, 12), n = pick(3, d - 1), a = pick(1, n - 1);
      return rationalProblem(`${a}/${d} + ${n - a}/${d}`, n, d, fraction(n, 2 * d),
        `(${a} + ${n - a})/${d}`,
        t('Keep the common denominator. Add the numerators and simplify.',
          'احتفظ بالمقام المشترك، واجمع البسطين ثم بسّط الكسر.'));
    },
    (pick, t) => {
      const d = pick(3, 8), e = pick(3, 8), a = pick(2, d - 1), b = pick(2, e - 1);
      return rationalProblem(`${a}/${d} × ${b}/${e}`, a * b, d * e, fraction(a * b, d + e),
        `(${a} × ${b})/(${d} × ${e})`,
        t('Multiply the numerators together and the denominators together, then simplify.',
          'اضرب البسطين معًا والمقامين معًا ثم بسّط الكسر.'));
    },
    (pick, t) => {
      const d = pick(2, 5), e = d + 1, a = pick(1, d - 1), b = pick(1, e - 1);
      return rationalProblem(`${a}/${d} + ${b}/${e}`, a * e + b * d, d * e,
        fraction(a + b, d + e), `${a * e}/${d * e} + ${b * d}/${d * e}`,
        t(`Rewrite both fractions with denominator ${d * e}, then add the numerators.`,
          `وحّد المقام ليصبح ${d * e} في الكسرين ثم اجمع البسطين.`));
    }
  ];

  const equations = [
    (pick, t) => {
      const x = pick(2, 19), b = pick(2, 12), c = x + b;
      return problem(`x + ${b} = ${c}`, x, [c + b, c, x - 1],
        `x + ${b} = ${c} → x = ${c} − ${b} = ${x}`,
        t(`Subtract ${b} from both sides.`, `اطرح ${b} من طرفي المعادلة.`));
    },
    (pick, t) => {
      const a = pick(3, 9), x = pick(3, 11), c = a * x;
      return problem(`${a}x = ${c}`, x, [c - a, x - 1, x + 1],
        `${a}x = ${c} → x = ${c} ÷ ${a} = ${x}`,
        t(`Divide both sides by ${a}.`, `اقسم طرفي المعادلة على ${a}.`));
    },
    (pick, t) => {
      const a = pick(2, 9), x = pick(2, 12), b = pick(2, 15), c = a * x + b;
      return problem(`${a}x + ${b} = ${c}`, x, [a * x, x - 1, x + 1],
        `${a}x + ${b} = ${c} → ${a}x = ${a * x} → x = ${a * x} ÷ ${a} = ${x}`,
        t(`Subtract ${b} from both sides, then divide by ${a}.`,
          `اطرح ${b} من الطرفين ثم اقسمهما على ${a}.`));
    }
  ];

  function build(topic, format, level, seed = 42, lang = 'en') {
    if (![topic, format, level].every(v => Number.isInteger(v) && v >= 0 && v <= 2))
      throw new RangeError('Topic, format and level must be integers from 0 to 2.');
    if (!Number.isSafeInteger(seed)) throw new TypeError('Use an integer lesson seed.');
    if (lang !== 'en' && lang !== 'ar') throw new RangeError('Choose en or ar.');
    const t = (en, ar) => lang === 'ar' ? ar : en;
    const math = value => lang === 'ar' ? '\u2066' + value + '\u2069' : value;
    const pick = integers(seed);
    const generate = [arithmetic, fractions, equations][topic][level];
    const item = generate(pick, t);
    const choices = [item.answer, ...item.distractors];
    for (let i = choices.length - 1; i > 0; i--) {
      const j = pick(0, i);
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    let support = '';
    if (format === 0) {
      // Show the same technique with a different answer so it cannot be copied.
      let example;
      do { example = generate(pick, t); } while (example.answer === item.answer);
      support = math(example.solution);
    } else if (format === 1) {
      support = item.hint;
    }
    const question = [
      t('What is the result?', 'ما الناتج؟'),
      t('Find the result in simplest form.', 'أوجد الناتج في أبسط صورة.'),
      t('Find the value of x.', 'ما قيمة المجهول x؟')
    ][topic];
    return {question, expression: item.expression, support, choices,
      correct: choices.indexOf(item.answer), explanation: math(item.solution)};
  }

  return {build};
});
