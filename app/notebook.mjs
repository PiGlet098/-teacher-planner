import { page as a, browser } from "./check.mjs";
import assert from "node:assert/strict";
a.setDefaultTimeout(4000);
a.on("dialog", (d) => d.accept());
const click = (name) =>
  a.getByRole("button", { name, exact: true }).first().click();
await a.clock.setFixedTime(new Date("2026-12-30T09:00Z"));
await a.reload();
assert.match(await a.locator(".bloom").innerText(), /8 個上課日/);
assert.equal(await a.locator(".bloom text").first().textContent(), "13");
assert.equal(await a.locator(".tally").count(), 0);
for (const ver of ["康軒", "翰林"]) {
  await click("快速安排");
  await click("其他安排與手動輸入");
  const field = (v) => a.locator("form").getByLabel(v, { exact: true }).first();
  await field("教材版本").selectOption(ver);
  await field("單元或回次").fill("第45回");
  await field("起始頁").fill("56");
  await field("結束頁").fill("59");
  await click("儲存");
}
for (let width of [375, 768, 1024, 1360]) {
  await a.setViewportSize({ width, height: width === 1024 ? 768 : 850 });
  assert.equal(await a.evaluate(() => document.body.scrollWidth), width);
  await a.screenshot({ path: "/tmp/n" + width + ".png" });
}
await click("黑板模式");
assert.match(await a.locator(".board").innerText(), /第45回/);
await click("離開黑板");
await click("確認今日已執行");
await click("取消已執行");
await click("延後安排");
await a.waitForTimeout(350);
await a.reload();
await a.locator(".roundLine").first().waitFor();
assert.equal(await a.locator(".roundLine").count(), 1);
await click("進度");
assert.match(await a.locator("main").innerText(), /上次 第45回/);
await a.clock.setFixedTime(new Date("2026-12-31T09:00Z"));
await a.reload();
await a.locator(".roundLine").first().waitFor();
assert.equal(await a.locator(".roundLine").count(), 1);
await click("確認執行");
await browser.close();
console.log("Notebook passed");
