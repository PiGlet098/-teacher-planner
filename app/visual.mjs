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
      const weeks = await a.evaluate(
        () =>
          [...document.querySelectorAll(".spLine:not(.spHeader)")].filter(
            (el) =>
              el.getBoundingClientRect().bottom <=
              document.querySelector("nav").getBoundingClientRect().top,
          ).length,
      );
      console.log(name, width, weeks);
      assert.ok(weeks >= { 1024: 9, 768: 10, 375: 8, 320: 7, 1366: 9 }[width]);
    }
    if (width === 1024 || width === 375 || name === "學期")
      await a.screenshot({ path: "/tmp/" + run + name + width + ".png" });
  }
}
await browser.close();
