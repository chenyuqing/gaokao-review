"""Exercise review sessions in an isolated Chromium context."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

entry = (Path(__file__).resolve().parents[1] / "互动复习" / "index.html").as_uri()
with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=os.getenv("CHROME_BIN"))
    context = browser.new_context(viewport={"width": 390, "height": 844})
    page = context.new_page()
    page.goto(entry)
    def click(selector):
        page.locator(selector).first.click()

    click("[data-go=topics]")
    click('[data-topic="01"]')
    click('[data-unit="01/0"]:not([data-start-id])')
    count = page.evaluate("queue.length")
    for _ in range(count - 1):
        click('[data-step="1"]')
    click("[data-reveal]")
    click('[data-rate="0"]')
    assert page.evaluate("section === 'question' && index === 0 && ratedCards.size === 1")

    click("[data-reveal]")
    page.evaluate("""() => {
        window.originalWrite = Storage.prototype.setItem;
        Storage.prototype.setItem = () => {throw Error("storage unavailable")};
    }""")
    click('[data-rate="2"]')
    expect(page.locator("[data-save-status]")).to_contain_text("自评未保存")
    assert page.evaluate("index === 0 && !records[queue[0].id]")
    page.evaluate("() => {Storage.prototype.setItem=window.originalWrite}")
    click('[data-rate="2"]')
    click('[data-step="-1"]')
    expect(page.locator("[data-rate]")).to_have_count(0)
    click("[data-continue-round]")
    for _ in range(count - 2):
        click("[data-reveal]")
        click('[data-rate="2"]')
    expect(page.locator("[data-retry-weak]")).to_have_text("再练这 1 道薄弱题")
    assert page.evaluate("ratedCards.size") == count
    click("[data-retry-weak]")
    assert page.evaluate("queue.length === 1 && index === 0 && !ratedCards.size")
    page.reload()
    assert page.evaluate("historyByCard.size === 5 && [...historyByCard.values()].every(items=>items.length===1)")
    page.evaluate("""() => {
        records=Object.fromEntries(cards.slice(0,40).map(c=>[c.id,{day:localDay(-3),due:localDay(-1)}]));
        home();
    }""")
    expect(page.locator(".hero")).to_contain_text("另有 32 题到期")
    click("[data-daily]")
    assert page.evaluate("queue.length === 8")
    click("nav [data-go=lab]")
    click("[data-activity=titration]")
    click("[data-practice-activity=titration]")
    assert page.evaluate("JSON.stringify(queue.map(c=>c.id))===JSON.stringify(experiments.titration.cardIds)")
    click("[data-back]")
    expect(page.locator("[data-lab-scene=titration]")).to_be_visible()
    print("Review session, persistence retry, weak-card practice, daily batches and activity links passed.")
    browser.close()
