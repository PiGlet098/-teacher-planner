import { page as a, browser } from "./check.mjs";
import assert from "node:assert/strict";
import { term, grades, stats, slot, period, status } from "./model.ts";
let t = term(undefined, true),
  s = t.schools[0],
  g = grades[0],
  q = stats(t, s, g, 0, "2027-01-01");
assert.equal(q.all.length, 41);
assert.equal(slot(t, s, g, 0, "2027-03-08").sub, "國語");
assert.equal(period(s, grades[3], 1).end, "2027-06-01");
assert.equal(period(s, g, 1).end, "2027-06-22");
assert.equal(period(t.schools[1], g, 0).end, "");
assert.equal(stats(t, s, g, 1, "2027-01-01").all.length, 45);
a.setDefaultTimeout(3500);
let click = async (v) => {
    if (
      ["週計畫", "月曆", "進度"].includes(v) &&
      !(await a.locator(".planNav").count())
    )
      await click("計畫");
    await a.getByText(v, { exact: true }).first().click();
  },
  has = async (v) =>
    assert.ok((await a.locator("body").innerText()).includes(v), v),
  file = async (name, text) =>
    a.locator("input[type=file]").setInputFiles({
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(text),
    });
a.on("dialog", (x) => x.accept());
await click("月曆");
await click("學期計畫");
assert.equal(await a.locator(".spCell").count(), 64);
await click("月曆");
await click("評量庫");
for (let [name, text] of [
  [
    "b.csv",
    "年級,科目,課本版本,教材名稱,回數,單元編號,單元名稱,評量名稱,起始頁,結束頁,階段,分類,備註\n三年級,國語,康軒,測試,1,一,字詞,練習,1,2,跨階段,一般,",
  ],
  [
    "c.json",
    JSON.stringify([
      {
        grade: g,
        sub: "國語",
        ver: "康軒",
        title: "測試",
        num: 2,
        unit: "二",
        name: "詞語",
        test: "練習二",
        from: 3,
        to: 4,
        phase: "期中",
        kind: "必寫",
      },
    ]),
  ],
]) {
  await click("匯入 / 匯出");
  await file(name, text);
  await click("確認匯入");
}
await has("練習二");
await click("週計畫");
for (let i = 0; i < 2; i++) {
  await a.locator(".add").nth(i).click();
  await a.locator("form select").last().selectOption({ index: 2 });
  await click("儲存");
  await click("確認執行");
}
await click("月曆");
await a.locator('[title="修改固定課表"]').click();
await a.locator("form select").first().selectOption({ label: "自然" });
await click("儲存");
await click("週計畫");
await click("黑板模式");
await a.locator("input").fill("2027-03-08");
await has("第1回（免）");
assert.match(await a.locator(".board h1").innerText(), /^國語/);
await a.locator("button").first().click();
await click("進度");
assert.equal(await a.locator("progress").nth(1).getAttribute("value"), "1");
await click("期末考");
assert.equal(await a.locator("progress").nth(0).getAttribute("value"), "0");
await a.reload();
await click("進度");
assert.equal(await a.locator("progress").nth(1).getAttribute("value"), "1");
let backup = () => a.locator('[title="資料備份"]').click();
await backup();
let event = a.waitForEvent("download");
await click("下載完整 JSON 備份");
let path = await (await event).path();
await a.locator("form button").first().click();
await click("評量庫");
await click("刪除");
await has("沒有符合的教材");
await backup();
await a.locator("input[type=file]").last().setInputFiles(path);
await click("評量庫");
await has("練習二");
await click("進度");
assert.equal(await a.locator("progress").nth(1).getAttribute("value"), "1");
await click("考前容量與統計");
assert.equal(await a.locator(".capacity h2").nth(3).innerText(), "2");
for (let width of [375, 768, 1024, 1360]) {
  await a.setViewportSize({ width, height: 850 });
  for (let v of ["月曆", "評量庫", "週計畫", "進度"]) {
    await click(v);
    assert.equal(await a.evaluate(() => document.body.scrollWidth), width, v);
  }
}
console.log("All passed");
await browser.close();
