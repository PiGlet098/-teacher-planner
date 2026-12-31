import { page as a, browser } from "./check.mjs";
import assert from "node:assert/strict";
a.setDefaultTimeout(4500);
const click = (name) =>
  a.getByRole("button", { name, exact: true }).first().click();
const sw = (name) => a.getByRole("switch", { name });
await click("學期");
for (let width of [1024, 768, 375, 320]) {
  await a.setViewportSize({ width, height: width === 768 ? 1024 : 740 });
  console.log(
    width,
    await a.locator(".spNow span").evaluate((el) => {
      let s = getComputedStyle(el);
      return [s.backgroundColor, s.fontSize, s.fontWeight, s.color];
    }),
  );
  await click("學期計畫設定");
  await click("週期與特殊週");
  await a.screenshot({ path: "/tmp/spwin" + width + ".png" });
  assert(
    await a.locator("form").evaluate((f) => f.scrollWidth <= f.clientWidth),
  );
  await click("取消");
}
for (const name of ["行事曆標記", "天數計算"]) {
  await click(name);
  await click("關閉");
}
await click("學期計畫設定");
await click("週期與特殊週");
for (const name of ["閱讀・預習週", "考前複習週"]) {
  await sw(name).click();
  assert.equal(await a.getByLabel(name + "開始").count(), 0);
}
await click("套用");
await a.reload();
await click("學期");
await click("學期計畫設定");
await click("週期與特殊週");
for (const name of ["閱讀・預習週", "考前複習週"]) {
  assert.equal(await sw(name).getAttribute("aria-checked"), "false");
  await sw(name).click();
}
await a.getByLabel("考前複習週開始").fill("2027-02-11");
assert(await a.getByRole("button", { name: "套用" }).isDisabled());
await click("取消");
await click("學期計畫設定");
await click("週期與特殊週");
await click("恢復自動設定");
assert.equal(await a.locator(".spSummary strong").nth(2).innerText(), "5");
let stats = () =>
  a.locator(".dayDots>div>span:last-child,.spSummary strong").allInnerTexts();
let before = await stats();
await a.locator('[data-date="2027-03-12"]').click();
await click("清除");
let after = await stats();
assert.equal(+before[4] - 1, +after[4]);
assert.equal(+before[8] + 1, +after[8]);
console.log("passed", before, after);
await browser.close();
