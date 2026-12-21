"""Optional offline browser checks. First run node scripts/bundle.js.
Use CHROMIUM_PATH to choose an installed Chromium, or install Playwright Chromium.
"""
import csv
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def exercise(browser):
    page = browser.new_page(viewport={"width": 1366, "height": 900})
    page.set_default_timeout(7000)
    errors, requests = [], []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", lambda request: requests.append(request.url[:90]))
    page.context.set_offline(True)
    page.set_content((ROOT / "LearnPath.html").read_text(encoding="utf-8"))
    page.evaluate("document.fonts.ready")
    assert not errors, errors
    assert page.locator("main").count() == 1
    assert page.evaluate("Array.from(document.images).every(img=>img.complete && img.naturalWidth>0)")
    assert all(url.startswith("data:") for url in requests), requests
    pilot = page.evaluate("CONFIG.episodes===5000")
    results = ROOT / ("results/pilot" if pilot else "results")
    trace = json.loads((results / "trace.json").read_text(encoding="utf-8"))
    summary = json.loads((results / "summary.json").read_text(encoding="utf-8"))

    def click(key):
        page.locator(f'button[data-action="{key}"]').first.click()

    def download(key):
        with page.expect_download() as event:
            click(key)
        return event.value.path().read_text(encoding="utf-8")

    def fit():
        for w in (320, 360, 390, 768, 820, 1024, 1366):
            page.set_viewport_size({"width": w, "height": 850})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), (w, page.title())

    for _ in range(2):
        fit()
        click("lang")
    if page.evaluate("document.documentElement.lang") != "en":
        click("lang")
    click("guide")
    page.keyboard.press("Escape")
    for algorithm in ("q", "sarsa"):
        click("algo:" + algorithm)
        for entry in trace[algorithm]:
            click("step")
        assert "All three" in page.locator(".exercise").inner_text()
        saved = json.loads(download("trace"))
        assert len(saved["log"]) == len(trace[algorithm])
        for actual, stored in zip(saved["log"], trace[algorithm]):
            for field in ("state", "decision", "result", "totalReward", "explanation"):
                assert actual[field] == stored[field], field
        click("inspect:0")
        assert page.locator(".impact").count() == 8
        assert page.locator(".counter").count() == 2
        page.select_option("#inspect", "1")
        fit()
        click("nav:simulation")

    click("reset")
    click("run")
    click("run")
    assert page.locator("#log tbody tr").count() == 1
    click("custom")
    for i in range(3):
        page.select_option(f'[name="lvl{i}"]', "3")
    page.locator("#custom [type=submit]").click()
    assert page.locator("#error").inner_text()
    page.select_option('[name="lvl2"]', "2")
    page.locator("#custom [type=submit]").click()
    assert "Equations" in page.locator(".agent.topic").inner_text()
    click("practice")
    correct = page.evaluate("Lessons.build(2,2,2,42).correct")
    click(f"answer:{correct}")
    click("close")
    assert "All three" in page.locator(".exercise").inner_text()
    page.select_option("#profiles", "0")
    for i in range(12):
        click("practice")
        # The learner remains at zero on all skills for these deliberate misses.
        content = page.locator(".agent.topic strong").inner_text()
        correct = page.evaluate("([t,s])=>Lessons.build(RL.TOPICS.indexOf(t),0,0,s).correct", [content,42+i])
        click(f"answer:{(correct+1)%4}")
        click("close")
    assert "limit reached" in page.locator(".exercise").inner_text()
    assert page.locator(".stats b").nth(1).inner_text() == "-18.0"
    click("nav:experiments")
    page.wait_for_selector(".comparison table")
    fit()
    assert len(list(csv.DictReader(download("export").splitlines()))) == summary["summary"][0]["episodes"] * 3
    for row, expected in enumerate(summary["summary"]):
        measured = page.locator(".comparison tbody tr").nth(row).locator("b").all_inner_texts()
        assert measured == [f"{expected['reward']:.2f}", f"{expected['successPct']:.2f}%",
                            f"{expected['steps']:.2f}", f"{expected['accuracyPct']:.2f}%"], measured
    page.select_option("#evalProfile", "Starter")
    assert "Finisher" not in download("export")
    page.select_option("#metric", "accuracy")
    page.locator("#plot").hover()
    assert page.locator(".tip").is_visible()
    click("train")
    page.select_option('[name="episodes"]', "1000")
    page.select_option('[name="runs"]', "1")
    page.fill('[name="seed"]', "81")
    page.locator("#train [type=submit]").click()
    page.wait_for_selector(".comparison table")
    assert "1,000" in page.locator(".config-line").inner_text()
    click("lang")
    fit()
    click("nav:simulation")
    click("agent:format")
    fit()
    click("nav:simulation")
    click("practice")
    assert page.locator(".choices button").count() == 4
    assert not errors, errors
    page.close()
    print("Browser checks passed for", "pilot" if pilot else "final")


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), headless=True)
        exercise(browser)
        browser.close()
