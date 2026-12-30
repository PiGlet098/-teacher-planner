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
let click = (v) => a.getByText(v, { exact: true }).first().click(),
  has = async (v) =>
    assert.ok((await a.locator("body").innerText()).includes(v), v),
  file = async (name, text) =>
    a.locator("input[type=file]").setInputFiles({
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(text),
    });
a.on("dialog", (x) => x.accept());

await a.route("http://localhost:5173/", (route) =>
  route.fulfill({
    path: process.env.OLD || "/tmp/legacy.html",
    contentType: "text/html;charset=utf-8",
  }),
);
await a.reload();
await click("行事曆");
await click("段考區間");
assert.equal(await a.locator(".mini").count(), 3);
await click("月曆");
await click("評量目錄");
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
  await a.locator("form select").selectOption({ index: 2 });
  await click("儲存");
  await click("確認執行");
}
await a.waitForFunction(
  () => document.querySelector("#saved").innerText === "已自動儲存",
);
async function backup() {
  await a.locator('[title="資料備份"]').click();
  let event = a.waitForEvent("download");
  await click("下載完整 JSON 備份");
  let file = await (await event).path();
  await a.locator("form button").first().click();
  return (await import("node:fs")).readFileSync(file, "utf8");
}
const before = await backup();
await a.route("http://localhost:5173/", (route) =>
  route.fulfill({
    path: "planner.html",
    contentType: "text/html;charset=utf-8",
  }),
);
await a.clock.setFixedTime(new Date("2027-03-11T10:09:00Z"));
await a.reload();
await a.waitForSelector(".todayDesk");
await click("計畫");
await click("考前規劃");
const migrated = JSON.parse(await backup());
const old = JSON.parse(before);
assert.equal(migrated.terms.length, 2);
assert.deepEqual(migrated.terms[0].books, old.terms[0].books);
assert.deepEqual(migrated.terms[0].plans, old.terms[0].plans);
for (const [i, sc] of old.terms[0].schools.entries())
  for (const key in sc)
    assert.deepEqual(migrated.terms[0].schools[i][key], sc[key]);
assert.equal(await a.locator(".matrix .filled").count(), 20);
await click("期末考");
assert.equal(await a.locator(".matrix .filled").count(), 0);
await click("期中考");
for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 960],
  [320, 720],
  [820, 1180],
  [1180, 820],
]) {
  await a.setViewportSize({ width, height });
  for (const [i, v] of [
    "今日",
    "月曆",
    "段考區間",
    "週計畫",
    "評量庫",
    "進度總覽",
  ].entries()) {
    if ([1, 2, 3, 5].includes(i)) {
      if (i === 1 || i === 5) await click("計畫");
      await click(v);
    } else await a.locator("nav").getByText(v, { exact: true }).click();
    await a.screenshot({
      path: "/tmp/r" + width + "-" + i + ".png",
      fullPage: true,
    });
    let w = await a.evaluate(() => document.documentElement.scrollWidth);
    if (w > width) console.log(width, v, w);
  }
}
console.log("舊版教材、學校日程及紀錄保留，總進度 50%，期末獨立。");
await a.setViewportSize({ width: 390, height: 844 });
await a.locator("nav").getByText("計畫", { exact: true }).click();
await a.locator(".phoneDays button").first().click();
await a.locator("td.mobileActive .assignment").first().waitFor();
await a.emulateMedia({ media: "print" });
assert.equal(await a.locator(".weekly thead th:visible").count(), 6);
await a.emulateMedia({ media: "screen" });
await a.clock.setFixedTime(new Date("2026-12-07T10:09:00Z"));
await a.reload();
await a.waitForSelector(".todayDesk");
await click("計畫");
await click("考前規劃");
for (const width of [375, 390, 1024, 1440]) {
  await a.setViewportSize({ width, height: 900 });
  await a.screenshot({ path: "/tmp/home" + width + ".png" });
}
await browser.close();
