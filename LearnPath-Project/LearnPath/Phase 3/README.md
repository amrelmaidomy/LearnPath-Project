# LearnPath · Phase 3

## التشغيل بالعربية

افتح **LearnPath.html** في متصفح حديث بعد فك الضغط. الملف يعمل دون إنترنت أو تثبيت. يمكنك التبديل إلى الإنجليزية أو فتح **index.html** لتشغيل الكود من ملفاته المنفصلة. يعرض ملف **Demonstration.mp4** الخطوات مع شرح عربي مكتوب.

ابدأ بالمستوى المتوسط. اضغط **خطوة** لمشاهدة قرار واحد أو **تشغيل الحلقة** لتجربة كاملة. اختر **حل التمرين** لتسجيل إجابتك بدل الاستجابة العشوائية في تلك المحاولة. يشرح زر **لماذا هذا الاختيار؟** قرار كل وكيل. تعرض **التجارب** نتائج السياسات الثلاث وتتيح إعادة التدريب وتصدير النتائج. عند تغيير إعدادات التدريب تبدأ المحاكاة من جديد.

## Launch

Extract this whole folder first. Double-click **index.html** in a recent desktop browser for the English interface. **LearnPath.html** contains the same app with all dependencies embedded and starts in Arabic. Switch language using the globe. Neither version needs a server, an account or a network connection. All choices and model updates run locally and refresh on reload. Export an episode before changing its configuration if you want to keep it.

If an institutional browser blocks local HTML and permits localhost, run `python -m http.server 8765 --bind 127.0.0.1` in this folder and open `http://127.0.0.1:8765/index.html`. Stop it with Ctrl+C. The browser requires JavaScript. A cloud storage document preview may display the code as text, so download the file before opening it.

## Live demonstration

1. Under **Simulation**, begin with Builder, Q-learning and response seed 42. Read the two choices, **Arithmetic and Challenge**. Both agents use the selected algorithm. The topic agent sends its choice to the format agent.
2. Click **Step** and observe the change in the learner profile. **Run episode** continues automatically. **Pause** stops the timer. The reference run finishes in six correct responses for a return of 16.
3. Use **View log** and **Explain** on the first row. Locate the largest Q-values, compare feature sensitivities and examine the closest alternative. **Export JSON** saves the history with both explanations per attempt.
4. Select **SARSA** to start the same learner again. This time the agents choose **Fractions and Guided practice**. **Try exercise** opens a manually graded question. A correct answer increases just the selected skill. The episode records whether an outcome was simulated or manual. Manual answers never update the frozen models.
5. **Experiments** trains any remaining seed pairs and compares two learned policies and a uniform random baseline using paired response draws. Select a learner subgroup or export the visible sample as CSV. The browser CSV reports accuracy on a 0–1 scale. The command-line CSV uses percentage columns named with a `Pct` suffix.
6. Use **Train models** to change the budget or seeds, then **Train and evaluate**. **Use defaults** in the same dialog restores the published configuration after training. Hover over the chart or focus it and use arrow keys to inspect block averages. It shows training with exploration. Model comparisons use separate evaluations.
7. **Edit** changes starting levels, fatigue or episode seed. Levels run from 0 to 3. At least one skill must be unfinished. **Reset episode** restores the initial state and replay seed.

## Experiment and evidence

The final experiment uses five training seeds from 42 to 46. Each run trains for 20,000 episodes per algorithm and evaluates all three policies on 600 episodes each, divided equally among the three profiles. Test seeds are 2026, 12026, 22026, 32026 and 42026. The interactive episode and its training curve use the first training seed. These results describe an explicit mathematical simulation. No real learner histories or personally identifiable training data were used.

- **LearnPath Final Report.pdf** and the editable Word copy present the design, results and interpretation.
- **Demonstration.mp4** shows actual GUI actions with Arabic captions and no audio.
- [Arabic discussion guide](Discussion-AR.pdf) covers the paper, a worked update, the first pair of decisions and likely questions. An HTML edition is included.
- [results/DATA.md](results/DATA.md) describes the experimental outputs. Start with [summary.csv](results/summary.csv), [trace.csv](results/trace.csv) and [trace.json](results/trace.json).
- [MODEL.md](MODEL.md) specifies the state, actions, response probabilities, rewards, training and explanations. [API.md](API.md) describes the reusable engine. Its function defaults can differ from the phase-specific settings in `src/config.js`.

## Reproduction

The browser app needs no packages. For the following checks use Node.js 18 or newer from this phase folder, with no npm install. The first command runs the unit and integration tests. The next command recalculates and replaces the recorded CSV and JSON outputs for this phase. The last regenerates the standalone page after any source change.

```sh
node --test
node scripts/experiment.js --final
node scripts/bundle.js --arabic
```

Optional figure generation requires Python 3.9 or newer and Matplotlib 3.6 or newer. Existing PNGs are included. To regenerate them after refreshing data, run the following commands.

```sh
python -m pip install "matplotlib>=3.6"
python scripts/plots.py results
```

Optional offline GUI checks use Python 3.10 or newer and Playwright. The first two commands require internet access for installation only. Set the environment variable `CHROMIUM_PATH` to an installed Chromium executable if you prefer to skip the separate browser download.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/gui.py
```

## Source map

| Path | Responsibility |
| --- | --- |
| `index.html`, `src/app.js` | Navigation, learner session, bilingual UI, experiments, downloads and explanations |
| `src/engine.js` | Both agents, transitions, independent tables, training, frozen evaluation and two explanation methods |
| `src/config.js` | Default demonstration and evaluation settings for this phase |
| `src/lessons.js` | Nine bilingual problem templates with optional hints and worked examples |
| `src/chart.js`, `src/styles.css`, `src/icons.js` | Training curves, responsive layouts and interface symbols |
| `assets/` | Original SVG illustrations, embedded local Inter and Noto Sans Arabic fonts and their OFL licenses |
| `scripts/` | Reproduction of the pilot and final experiments, plots and the standalone page |
| `tests/` | Deterministic numerical tests and interactive browser checks |
