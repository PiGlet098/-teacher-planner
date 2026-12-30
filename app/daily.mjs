import { page as a, browser } from "./check.mjs";
import {
  migrate,
  term,
  period,
  grades,
  stats,
  slot,
  limit,
  phaseAt,
  nextDate,
  setSubject,
} from "./model.ts";
import assert from "node:assert/strict";
let db = migrate({ terms: [term(undefined, true)] });
assert.equal(migrate(db).terms.length, 2);
let t = db.terms[1],
  s = t.schools[0],
  g = grades[3];
assert.equal(period(s, g, 1).end, "2027-01-12");
assert.equal(period(db.terms[0].schools[0], g, 1).end, "2027-06-01");
assert.equal(phaseAt(t.schools[3], g, "2026-11-05"), 0);
assert.equal(phaseAt(t.schools[3], g, "2026-11-06"), 1);
assert.equal(stats(t, s, g, 1, "2026-12-30").left.length, 8);
assert.equal(
  nextDate(t, s, { grade: g, p: 1, date: "2026-12-31" }),
  "2027-01-04",
);
t.club["2027-01-04"] = { type: "停排" };
assert.equal(nextDate(t, s, { grade: g, p: 1, date: "2026-12-31" }), undefined);
setSubject(t, 1, "2027-01-05", "社會");
assert.equal(
  nextDate(t, s, { grade: g, p: 1, date: "2026-12-31" }),
  "2027-01-05",
);
t.limits[g] = { 半天放學: 2 };
assert.equal(limit(t, s, g, 1, "2026-12-30"), 2);
const click = (v) => a.getByText(v, { exact: true }).first().click();
const ctrl = (v) => a.locator("form").getByLabel(v, { exact: true }).first();
const nav = (v) => a.locator("nav").getByText(v, { exact: true }).click();
const school = (v) =>
  a.locator(".context select").nth(1).selectOption({ label: v });
a.setDefaultTimeout(3500);
let messages = [];
a.on("dialog", (x) => {
  messages.push(x.message());
  x.accept();
});
await a.clock.setFixedTime(new Date("2026-12-30T09:00Z"));
await a.reload();
await nav("計畫");
await click("考前規劃");
assert.match(await a.locator(".total").innerText(), /未建立目錄/);
assert.equal(await a.locator(".digits").innerText(), "13天");
assert.equal(await a.locator(".remaining strong").innerText(), "8");
for (let [width, height] of [
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 960],
]) {
  await a.setViewportSize({ width, height });
  await a.screenshot({ path: "/tmp/daily" + width + ".png", fullPage: true });
}
await nav("今日");
await click("快速安排");
await click("其他安排與手動輸入");
await ctrl("年級").selectOption("六年級");
await ctrl("教材版本").selectOption("翰林");
await ctrl("單元或回次").fill("比例尺總複習");
await ctrl("起始頁").fill("56");
await ctrl("結束頁").fill("59");
await a.locator("form input[type=checkbox]").nth(1).check();
await click("儲存");
await nav("計畫");
await school("全部學校");
assert.equal(await a.locator(".assignment").count(), 2);
await a.getByLabel("合併相同安排").check();
assert.equal(await a.locator(".joined").count(), 1);
await a.getByLabel("合併相同安排").uncheck();
await click("黑板模式");
assert.equal(await a.locator(".board p").count(), 1);
assert.match(await a.locator(".board p").innerText(), /比例尺總複習.*56–59/);
await a.getByLabel("離開黑板").click();
await click("確認執行");
await click("延至下個有效日");
await click("調整週計畫");
await ctrl("操作").selectOption("移到指定日");
await ctrl("指定日期").fill("2027-01-01");
await a.locator("form input[type=checkbox]").first().check();
await click("儲存");
assert.match(messages.at(-1), /目標日/);
await ctrl("指定日期").fill("2027-01-04");
await click("儲存");
await a.locator(".assignment button").first().click();
await ctrl("單元或回次").fill("比例尺練習");
await click("儲存");
await a.locator(".assignment button").first().click();
await click("取消安排");
assert.equal(await a.locator(".assignment").count(), 0);
await click("回到今天");
assert.equal(await a.locator(".assignment.done").count(), 1);
await a.reload();
await nav("計畫");
await click("教材版本");
await a.getByLabel("關埔國小數學", { exact: true }).selectOption("康軒");
await a.getByLabel("關東國小數學", { exact: true }).selectOption("翰林");
await click("儲存");
await nav("評量庫");
await click("匯入 / 匯出");
let data = ["康軒", "翰林"].map((ver) => ({
  grade: "三年級",
  sub: "數學",
  ver,
  title: "測試",
  num: 1,
  unit: "一",
  name: "整數",
  test: "小考",
  from: 1,
  to: 2,
  phase: "期末",
  kind: "必寫",
}));
await a.locator("input[type=file]").setInputFiles({
  name: "test.json",
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify(data)),
});
await click("確認匯入");
await nav("計畫");
await school("全部學校");
await click("批次安排");
for (let i of [2, 3])
  await a.locator("form input[type=checkbox]").nth(i).uncheck();
for (let i of [0, 1]) await a.locator("form .choice input").nth(i).check();
await click("儲存");
assert.equal(await a.locator(".assignment").count(), 3);
await a.locator(".weekFilters select").nth(1).selectOption("康軒");
assert.equal(await a.locator(".assignment").count(), 1);
await click("進度");
assert.equal(await a.locator("article progress").count(), 1);
await a.clock.setFixedTime(new Date("2027-01-15T09:00Z"));
await a.reload();
await nav("計畫");
await click("考前規劃");
assert.match(await a.locator(".countdown").innerText(), /考試已結束/);
await browser.close();
console.log("Daily passed");
