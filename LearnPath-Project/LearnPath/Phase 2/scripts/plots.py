"""Redraw the LearnPath figures from existing evaluation and training data.

Usage: python scripts/plots.py [results-directory ...]
Requires Python 3.9+ and matplotlib 3.6+. No changes are made to measured data.
"""
import argparse
import csv
import json
import math
from collections import defaultdict
from pathlib import Path
from statistics import mean

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import MaxNLocator, PercentFormatter

POLICIES = {"q": "Q-learning", "sarsa": "SARSA", "random": "Random"}
COLOURS = {"q": "#2455CE", "sarsa": "#00796D", "random": "#7C8A9F"}
INK, LABEL, GRID = "#142744", "#394C65", "#D8E1EC"
plt.rcParams.update({
    "figure.figsize": (6.8, 2.25),
    "savefig.dpi": 300,
    "font.family": "DejaVu Sans",
    "font.size": 9.5,
    "text.color": INK,
    "axes.labelcolor": LABEL,
    "axes.spines.top": False,
    "axes.spines.bottom": False,
    "axes.spines.right": False,
    "axes.spines.left": False,
    "axes.axisbelow": True,
    "ytick.color": LABEL,
    "xtick.color": LABEL,
    "ytick.major.size": 0,
    "xtick.major.size": 0,
    "grid.color": GRID,
    "grid.linewidth": .65,
    "legend.frameon": False,
})


def save(fig, path):
    fig.savefig(path, facecolor="white")
    plt.close(fig)
    print(path)


def comparison(data, directory):
    """Compare evaluation means; each horizontal bar starts at zero."""
    rows = {row["algorithm"]: row for row in data["summary"]}
    fig, axes = plt.subplots(1, 2)
    fig.subplots_adjust(left=.156, right=.91, bottom=.16, top=.78, wspace=.42)
    for ax, field, label in zip(axes, ("successPct", "reward"),
                                ("Success rate", "Mean return")):
        values = [rows[key][field] for key in POLICIES]
        ax.set_title(label, fontsize=10.5, weight="bold", loc="left", pad=9)
        ax.grid(axis="x")
        ax.barh(range(3), values, height=.5, color=list(COLOURS.values()))
        ax.set_ylim(2.5, -.5)
        if field == "successPct":
            ax.set_yticks(range(3), POLICIES.values())
            ax.set_xticks([0, 50, 100], ["0%", "50%", "100%"])
            ax.set_xlim(0, 100)
        else:
            ax.set_yticks([])
            ax.xaxis.set_major_locator(MaxNLocator(nbins=4))
            ax.margins(x=.05)
        for y, value in enumerate(values):
            text = f"{value:.1f}%" if field == "successPct" else f"{value:.2f}"
            ax.annotate(text, (value, y), xytext=(4 if value >= 0 else -4, 0),
                        ha="left" if value >= 0 else "right", va="center",
                        textcoords="offset points", fontsize=9.5, weight="bold")
    save(fig, directory / "comparison.png")


def training(directory):
    """Mean block return, averaged over corresponding blocks across seeds."""
    blocks = defaultdict(list)
    with (directory / "learning_curve.csv").open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            blocks[row["algorithm"], int(row["episode"])].append(float(row["reward"]))
    fig, ax = plt.subplots()
    fig.subplots_adjust(left=.105, right=.944, bottom=.255, top=.795)
    for key, style in (("q", "-"), ("sarsa", (0, (3, 2)))):
        points = sorted((end, mean(r)) for (algorithm, end), r in blocks.items()
                        if algorithm == key)
        x, y = zip(*points)
        ax.plot(x, y, label=POLICIES[key], color=COLOURS[key], linestyle=style, lw=1.85)
    ax.set_xlim(0, max(x))
    ax.set_xticks([round(max(x) * k / 5) for k in range(6)])
    ax.xaxis.set_major_formatter("{x:,.0f}")
    ax.set_xlabel("Training episodes", labelpad=4)
    ax.set_ylabel("Mean return", labelpad=4)
    low, high = ax.get_ylim()
    ax.set_ylim(math.floor(low), math.ceil(high))
    ax.yaxis.set_major_locator(MaxNLocator(nbins=5, min_n_ticks=3, integer=True))
    ax.grid(axis="y")
    ax.legend(loc="lower center", bbox_to_anchor=(.5, 1.025), ncol=2,
              borderaxespad=0, handlelength=2.6, handletextpad=.6)
    save(fig, directory / "training.png")


def profiles(data, directory):
    """Completion percentage by initial profile and policy."""
    labels = ("Starter", "Builder", "Finisher")
    pct = {(r["profile"], r["algorithm"]): r["successPct"] for r in data["byProfile"]}
    fig, ax = plt.subplots()
    fig.subplots_adjust(left=.095, right=.99, bottom=.155, top=.81)
    for index, key in enumerate(POLICIES):
        y = [pct[name, key] for name in labels]
        centers = [i + (index - 1) * .265 for i in range(3)]
        bars = ax.bar(centers, y, width=.235, color=COLOURS[key], label=POLICIES[key])
        ax.bar_label(bars, labels=[f"{v:.1f}%" for v in y], padding=2, fontsize=9,
                     bbox={"facecolor": "white", "edgecolor": "none", "pad": .5})
    ax.set_ylim(0, 117)
    ax.set_xlim(-.5, 2.5)
    ax.set_xticks(range(3), labels, fontsize=10, weight="bold")
    ax.set_yticks((0, 25, 50, 75, 100))
    ax.yaxis.set_major_formatter(PercentFormatter(decimals=0))
    ax.grid(axis="y")
    ax.legend(loc="lower center", bbox_to_anchor=(.5, 1), ncol=3,
              borderaxespad=0, handlelength=1.3, handletextpad=.45)
    save(fig, directory / "profiles.png")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directories", type=Path, nargs="*")
    directories = parser.parse_args().directories
    if not directories:
        root = Path(__file__).resolve().parents[1] / "results"
        directories = [d for d in (root, root / "pilot") if (d / "summary.json").is_file()]
        if not directories:
            parser.error("Run the experiment first or pass a directory containing summary.json.")
    for directory in directories:
        data = json.loads((directory / "summary.json").read_text(encoding="utf-8"))
        comparison(data, directory)
        training(directory)
        if len(data["config"]["trainSeeds"]) > 1:
            profiles(data, directory)


if __name__ == "__main__":
    main()
