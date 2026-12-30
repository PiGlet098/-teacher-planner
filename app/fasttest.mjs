import { page as a, browser } from "./check.mjs";
import assert from "node:assert/strict";
a.setDefaultTimeout(5000);
a.on("dialog", (d) => d.accept());
const click = (name) =>
  a.getByRole("button", { name, exact: true }).first().click();
await a.clock.setFixedTime(new Date("2026-12-30T09:00Z"));
await a.reload();
await a.setViewportSize({ width: 375, height: 812 });
assert.match(await a.locator(".bloom").innerText(), /8 個上課日/);
const nav = a.locator(".stripNav");
const before = await nav.innerText();
await a.locator(".strip").evaluate((el) => {
  for (const [t, x] of [
    ["touchstart", 290],
    ["touchend", 55],
  ]) {
    const p = new Touch({ identifier: 1, target: el, clientX: x, clientY: 80 });
    el.dispatchEvent(
      new TouchEvent(t, { bubbles: true, touches: [p], changedTouches: [p] }),
    );
  }
});
await click("回本週");
assert.equal(await nav.innerText(), before);
await click("上一週");
assert.notEqual(await nav.innerText(), before);
await click("下一週");
await click("評量庫");
await click("匯入 / 匯出");
await a
  .locator("input[type=file]")
  .setInputFiles({
    name: "sample.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify([
        {
          grade: "五年級",
          ver: "翰林",
          sub: "數學",
          title: "測試",
          phase: "期末",
          num: 45,
          unit: 10,
          name: "幾何",
          test: "練習",
          kind: "必寫",
          from: 90,
          to: 91,
        },
      ]),
    ),
  });
await click("確認匯入");
await click("今日");
await click("快速安排");
assert.doesNotMatch(await a.locator("form").innerText(), /適用學校/);
await click("五年級");
await click("翰林");
await a
  .getByLabel("回數", { exact: true })
  .selectOption({ label: "第45回 · 幾何" });
assert.match(await a.locator(".lastRound").innerText(), /幾何/);
assert.match(await a.locator(".lastRound").innerText(), /90–91/);
await a.screenshot({ path: "/tmp/fastpick.png" });
await click("儲存");
await a.locator(".roundLine").first().waitFor();
assert.equal(await a.locator(".roundLine").count(), 1);
await click("確認執行");
await a.waitForTimeout(300);
await a.reload();
await a.screenshot({ path: "/tmp/fasttoday.png" });
await click("進度");
assert.match(await a.locator("main").innerText(), /第45回/);
await click("今日");
await click("快速安排");
await click("南一");
await a.getByLabel("回數", { exact: true }).fill("21");
await click("儲存");
await a.locator(".roundLine").nth(1).waitFor();
await click("黑板模式");
assert.equal(await a.locator(".board p").count(), 2);
assert.match(await a.locator(".board").innerText(), /第21回/);
await browser.close();
console.log("Fast passed");
