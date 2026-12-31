import { page as a, browser } from "./check.mjs";
import assert from "node:assert/strict";
const run = process.argv[2] || "after";
const click = (name) =>
  a.getByRole("button", { name, exact: true }).first().click();
for (const name of ["登記", "每週", "進度", "目錄", "學期"]) {
  await click(name);
  for (const [width, height] of [
    [1024, 768],
    [768, 1024],
    [375, 812],
    [320, 710],
    [1366, 900],
  ]) {
    await a.setViewportSize({ width, height });
    const widthBody = await a.evaluate(() => document.body.scrollWidth);
    assert.ok(widthBody <= width, name + width);
    if (name === "學期") {
      assert.equal(await a.locator(".planNav").count(), 0);
      assert.equal(await a.locator(".spSheet").count(), 1);
      const days = await a
        .locator(".spCell")
        .evaluateAll((cells) =>
          cells.map((el) => el.getAttribute("data-date")),
        );
      assert.equal(days.length, 64);
      assert.equal(
        await a.locator(".spHeader").textContent(),
        "日一二三四五六",
      );
      assert.equal(await a.locator(".spNo,.spMonth").count(), 0);
      assert(
        await a.locator(".spLine").evaluateAll((rows) =>
          rows.every((r) => {
            const cols = [...r.children];
            const widths = cols.map((c) => c.getBoundingClientRect().width);
            return (
              cols.length === 7 &&
              Math.max(...widths) - Math.min(...widths) < 1 &&
              cols.every(
                (c, i) =>
                  !c.dataset.date || new Date(c.dataset.date).getUTCDay() === i,
              )
            );
          }),
        ),
      );
      await a.evaluate(() => scrollTo(0, document.body.scrollHeight));
      assert(
        await a.evaluate(
          () =>
            document.querySelector(".spDistribution").getBoundingClientRect()
              .bottom <=
            document.querySelector(".mainDock").getBoundingClientRect().top,
        ),
      );
      await a.evaluate(() => scrollTo(0, 0));
      console.log(width, days.length);
    }
    if (width === 1024 || width === 375 || name === "學期")
      await a.screenshot({ path: "/tmp/" + run + name + width + ".png" });
  }
}
await browser.close();
