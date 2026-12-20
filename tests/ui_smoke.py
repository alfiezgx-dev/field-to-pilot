"""Optional browser checks. Requires Python Playwright and Chromium."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, accept_downloads=True)
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: requests.append(r.url) if r.url.startswith(("https:", "http:")) else None)
    page.set_default_timeout(5000)
    page.goto((ROOT / "index.html").as_uri())
    loc = page.locator

    def route(name):
        loc("#" + name).wait_for(state="visible")
        assert page.evaluate("document.documentElement.scrollWidth") == width, name

    def contains(name, text):
        actual = loc("#" + name).inner_text()
        assert text in actual, (name, text, actual)

    route("plan")
    contains("summary", "£2,550")
    loc("#tight").click()
    contains("summary", "£1,750")
    loc("#reset").click()
    loc("#stress").click()
    assert loc("#bufferPP").input_value() == "4"
    loc("#budget").fill("0")
    contains("summary", "unspent")
    loc("#reset").click()

    # Clicking a non-default row must show the corresponding evidence.
    loc("#rows button").nth(6).click()
    route("evidence")
    contains("record", "2.6 pp")
    contains("record", "Unknown")
    loc("#segments button").nth(4).click()
    contains("record", "Confounded")
    loc("#segments button").first.click()
    contains("record", "barcode")

    loc("#measure").click()
    route("review")
    loc("#example").click()
    contains("verdict", "£500")
    contains("verdict", "Repeat with a holdout")
    loc("#clean").uncheck()
    contains("verdict", "Investigate")
    loc("#clean").check()
    loc("#yt").fill("2")
    contains("verdict", "Pause outreach")
    loc("#yt").fill("150")
    contains("verdict", "integer")
    loc("#clear").click()
    contains("verdict", "Waiting")

    def upload(data):
        loc("#upload").set_input_files({
            "name": "input.json", "mimeType": "application/json",
            "buffer": json.dumps(data).encode(),
        })

    upload({})
    loc("#alert").wait_for(state="visible")
    contains("alert", "rejected")
    data = json.loads((ROOT / "examples/inspection.json").read_text(encoding="utf-8"))
    data["segments"][0]["name"] = "<b>round 2</b>"
    data["segments"][0]["challenge"] = "<em>always literal</em>"
    data["synthetic"] = False
    upload(data)
    route("plan")
    contains("kind", "IMPORTED DATA")
    contains("summary", "<b>round 2</b>")
    loc("#rows button").first.click()
    route("evidence")
    contains("record", "<em>always literal</em>")

    with page.expect_download() as brief:
        loc("#brief").click()
    assert "£1,750" in brief.value.path().read_text(encoding="utf-8")
    with page.expect_download() as saved:
        loc("#save").click()
    assert json.loads(saved.value.path().read_text(encoding="utf-8")) == data
    loc("#restore").click()
    route("plan")
    contains("kind", "FICTIONAL")
    assert not errors, errors
    assert not requests, requests
    print(width, "passed")
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        for viewport in [(1440, 1150), (390, 844), (768, 900), (320, 740)]:
            check(chromium, *viewport)
        chromium.close()
