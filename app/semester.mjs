import { page as a, browser } from "./check.mjs";
import {
  migrate,
  term,
  grades,
  semesterStats,
  setSubject,
  slot,
  cycleFor,
  planBounds,
} from "./model.ts";
import assert from "node:assert/strict";
const t = migrate({ terms: [term(undefined, true)] }).terms[0],
  g = grades[0];
const calc = () => semesterStats(t, 0, g);
assert.equal(calc().days.length, 64);
assert.equal(calc().days[0].sub, "閱讀");
assert.equal(calc().counts["複習"], 5);
assert.equal(calc().days.find((d) => d.d === "2027-03-01").closed, true);
setSubject(t, 0, "2027-04-08", "社會");
assert.equal(calc().counts["複習"], 4);
assert.equal(slot(t, t.schools[0], g, 0, "2027-04-08").sub, "社會");
assert.equal(planBounds(t, 1, grades[3]).to, "2027-06-02");
assert.equal(planBounds(t, 1, g).from, "2027-04-16");
assert.deepEqual([calc().ordinary, calc().unassigned], [30, 7]);
const date = "2027-03-15";
t.daySubjects = { [date]: "自然" };
cycleFor(t, 0, true).week = ["數學", "數學", "閱讀", "彈性", "國語"];
assert.equal(slot(t, t.schools[0], g, 0, date).sub, "自然");
setSubject(t, 0, date, "");
assert.equal(calc().days.find((x) => x.d === date).sub, "");
setSubject(t, 1, date, "社會");
assert.equal(calc().days.find((x) => x.d === date).sub, "");
setSubject(t, 0, date, undefined);
assert.equal(calc().days.find((x) => x.d === date).sub, "數學");
const click = (name) =>
  a.getByRole("button", { name, exact: true }).first().click();
const cell = (d) => a.locator('[data-date="' + d + '"]');
const board = async () => {
  await click("學期");
};
a.setDefaultTimeout(5000);
await board();
for (const [width, height] of [
  [1366, 900],
  [1024, 768],
  [768, 1024],
  [375, 812],
  [320, 710],
]) {
  await a.setViewportSize({ width, height });
  assert(
    await a.locator(".spCell").evaluateAll((cells) =>
      cells.every((cell) => {
        const rect = cell.getBoundingClientRect(),
          text = cell.querySelector("span").getBoundingClientRect();
        const shape = cell.querySelector(".dateShape")?.getBoundingClientRect();
        return (
          rect.height >= 44 &&
          Math.abs(rect.left + rect.right - text.left - text.right) < 1 &&
          Math.abs(rect.top + rect.bottom - text.top - text.bottom) < 1 &&
          (!shape ||
            (shape.width > text.width &&
              Math.abs(shape.top + shape.bottom - text.top - text.bottom) < 1))
        );
      }),
    ),
  );
  await a.screenshot({
    path: "/tmp/semester" + width + ".png",
    fullPage: true,
  });
  assert.equal(
    await a.evaluate(() => document.documentElement.scrollWidth),
    width,
  );
}
await a.setViewportSize({ width: 1024, height: 768 });
assert.equal(await a.locator(".spCell").count(), 64);
assert.equal(await cell("2027-03-01").locator("span").innerText(), "3/1");
assert.equal(
  await cell("2027-03-01")
    .locator("span")
    .evaluate((e) => getComputedStyle(e).color),
  "rgb(181, 181, 186)",
);
assert.equal(
  await cell("2027-04-12").locator(".dateShape[data-sub=複習]").count(),
  1,
);
assert.equal(await cell("2027-04-14").locator(".dateShape").count(), 1);
assert.equal(await cell("2027-04-14").locator("em").count(), 0);
await cell("2027-04-14").click();
assert.match(await a.locator(".sp form").innerText(), /關埔國小/);
await click("關閉");
await click("學期計畫設定");
await click("各校考試日期");
for (const i of [1, 3])
  await a.locator(".spExam").nth(i).getByLabel("期中考開始").fill("2027-04-14");
await click("套用");
assert.equal(
  await cell("2027-04-14").locator(".dateShape[data-sub=考試]").count(),
  1,
);
await click("學期計畫設定");
await click("各校考試日期");
for (const i of [1, 3])
  await a.locator(".spExam").nth(i).getByLabel("期中考開始").fill("");
await click("套用");
await cell("2027-03-11").click();
await click("數學");
await click("學期計畫設定");
await click("每週預設科目");
await a.getByLabel("星期四", { exact: true }).selectOption("國語");
await click("套用");
assert.equal(
  await cell("2027-03-11").locator(".dateShape").getAttribute("data-sub"),
  "數學",
);
assert.equal(
  await cell("2027-03-18").locator(".dateShape").getAttribute("data-sub"),
  "國語",
);
await cell("2027-03-18").click();
await click("清除");
assert.equal(await cell("2027-03-18").locator(".dateShape").count(), 0);
await cell("2027-03-13").click();
await a.locator("form").getByText("放假與補課").click();
await a.getByLabel("全班日程").selectOption("補課日");
await click("套用");
assert.equal(
  await cell("2027-03-13").locator(".dateShape").getAttribute("data-sub"),
  "彈性",
);
await cell("2027-03-10").click();
await a.locator("form").getByText("放假與補課").click();
await a.getByLabel("全班日程").selectOption("國定假日");
await click("套用");
assert.equal(await cell("2027-03-10").locator(".dateShape").count(), 0);
await click("期末");
assert.equal(
  await a.locator(".spCell").first().getAttribute("data-date"),
  "2027-04-16",
);
await click("學期計畫設定");
await click("週期與特殊週");
await a.getByLabel("期末週期結束").fill("2027-06-25");
await click("套用");
assert.equal(
  await a.locator(".spCell").last().getAttribute("data-date"),
  "2027-06-25",
);
await a.getByLabel("考試年級").selectOption("六年級");
assert.equal(
  await a.locator(".spCell").last().getAttribute("data-date"),
  "2027-06-02",
);
await a.getByLabel("考試年級").selectOption("三年級");
await click("期中");
await click("學期計畫設定");
await click("各校考試日期");
await a.locator(".spExam").nth(1).getByLabel("期中考開始").fill("2027-04-14");
await click("套用");
assert.match(await cell("2027-04-14").getAttribute("title"), /關東/);
await click("學期計畫設定");
await click("週期與特殊週");
await a.getByLabel("考前複習週開始").fill("2027-04-12");
await click("套用");
assert.equal(await a.locator(".spSummary strong").nth(2).innerText(), "2");
await a.waitForTimeout(300);
await a.reload();
await board();
assert.equal(
  await cell("2027-03-11").locator(".dateShape").getAttribute("data-sub"),
  "數學",
);
await click("每週");
assert.match(await a.locator(".dayPlan").innerText(), /數/);
await a.locator(".dayHeading summary").first().click();
await a.locator(".dayHeading .changeDay").first().click();
await a.locator(".subjectGrid button").first().click();
await click("學期");
assert.equal(
  await cell("2027-03-11").locator(".dateShape").getAttribute("data-sub"),
  "國語",
);
await cell("2027-03-10").click();
await a.locator("form").getByText("放假與補課").click();
await a.getByLabel("全班日程").selectOption("");
await a.locator("form").getByLabel("關埔國小").check();
await click("套用");
assert.equal(
  await cell("2027-03-10").locator(".dateShape").getAttribute("data-sub"),
  "數學",
);
assert.equal(await cell("2027-03-10").locator("em").count(), 0);
await cell("2027-03-10").click();
assert.match(await a.locator(".sp form").innerText(), /關埔國小/);
await click("關閉");
await a.setViewportSize({ width: 320, height: 710 });
await click("學期計畫設定");
await click("各校考試日期");
assert.equal(
  await a.locator("form").evaluate((f) => f.scrollWidth === f.clientWidth),
  true,
);
await a.locator(".spExam").nth(1).getByLabel("期中考開始").fill("");
await click("套用");
assert.doesNotMatch(await cell("2027-04-14").getAttribute("title"), /關東/);
a.on("dialog", (d) => d.accept());
await a.locator('[title="資料備份"]').click();
const download = a.waitForEvent("download");
await click("下載完整 JSON 備份");
const path = await (await download).path();
await a.locator("form button").first().click();
await cell("2027-03-11").click();
await click("數學");
await a.locator('[title="資料備份"]').click();
await a.locator("input[type=file]").last().setInputFiles(path);
await a.locator(".todayDesk").waitFor();
await board();
assert.equal(
  await cell("2027-03-11").locator(".dateShape").getAttribute("data-sub"),
  "國語",
);
assert.equal(await cell("2027-03-10").locator("em").count(), 0);
await browser.close();
console.log("Semester passed");
