import { page as a, browser } from "./check.mjs";
import assert from "node:assert/strict";
a.setDefaultTimeout(4000);
const dock = a.locator(".mainDock");
assert.equal(await dock.locator("[aria-current]").innerText(), "登記");
for (const [width, height] of [
  [375, 812],
  [768, 1024],
  [1024, 768],
  [1366, 900],
]) {
  await a.setViewportSize({ width, height });
  for (const [i, title] of [
    "評量登記",
    "每週計畫",
    "進度總覽",
    "評量目錄",
    "學期計畫",
  ].entries()) {
    await dock.locator("button").nth(i).click();
    assert.equal(
      await dock.locator("[aria-current]").innerText(),
      ["登記", "每週", "進度", "目錄", "學期"][i],
    );
    await a
      .getByRole("heading", { name: title, exact: true })
      .first()
      .waitFor();
    const y = (await dock.boundingBox()).y;
    assert(y >= height - 90);
    if (width === 375 && i === 0)
      await a.screenshot({ path: "/tmp/nav375.png" });
    await a.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await a.waitForTimeout(100);
    assert.equal((await dock.boundingBox()).y, y);
    const end = await a
      .locator(".bottom")
      .evaluate((el) => el.getBoundingClientRect().bottom);
    console.log(width, title, end, y);
    assert(end <= y + 1);
    assert(
      await a.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
}
await browser.close();
