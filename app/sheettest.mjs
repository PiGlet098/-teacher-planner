import { page as a, browser } from "./check.mjs";
import { term, migrate } from "./model.ts";
import assert from "node:assert/strict";
a.setDefaultTimeout(3000);
const t = term(undefined, true),
  db = { version: 1, terms: [t] };
migrate(db);
async function storage(data) {
  return a.evaluate(
    (data) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("keyval-store");
        req.onsuccess = () => {
          const tx = req.result.transaction("keyval", "readwrite"),
            s = tx.objectStore("keyval");
          if (data) s.put(data, "planner");
          const r = s.get("planner");
          tx.oncomplete = () => resolve(r.result);
          tx.onerror = reject;
        };
      }),
    data,
  );
}
const school = t.schools[0].id,
  grade = "五年級",
  sub = "數學",
  date = "2027-03-11";
t.roster = Array.from({ length: 22 }, (_, i) => ({
  id: "a" + i,
  code: "A" + i,
  grade: i === 21 ? "三年級" : grade,
  school,
  versions: { 數學: i === 20 ? "南一" : "康軒", 自然: "南一" },
  from: "2027-02-11",
}));
t.books = ["康軒", "南一", "康軒"].map((ver, i) => ({
  grade: i === 2 ? "三年級" : grade,
  sub,
  ver,
  title: "T" + i,
  id: "b" + i,
  items: Array.from({ length: 22 }, (_, j) => ({
    id: i + "-" + j,
    unit: "U" + Math.floor(j / 3),
    name: "數學單元",
    num: String(j + 1),
    kind: "一般",
    phase: "跨階段",
    test: "練習",
    from: "1",
    to: "2",
  })),
}));
t.plans = t.books.map((b, i) => ({
  id: "p" + i,
  grade: b.grade,
  item: i + "-1",
  school,
  date,
  subject: sub,
  p: 0,
  done: false,
  redeem: true,
  personal: i ? [] : [{ id: "ex", person: "a1", mode: "replace", item: "0-3" }],
}));
await storage(db);
const click = (name) =>
  a.getByRole("button", { name, exact: true }).first().click();
const cell = (name) =>
  a.locator('.sheetScroll button[aria-label="' + name + '"]');
async function hold(name) {
  const el = cell(name);
  await el.scrollIntoViewIfNeeded();
  const box = await el.boundingBox();
  await a.mouse.move(box.x + 15, box.y + 15);
  await a.mouse.down();
  await a.waitForTimeout(620);
  await a.mouse.up();
  await a.waitForSelector(".sheetMenu");
}
await a.reload();
await click("五年級");
await click("數學");
assert.equal(await a.locator(".sheetPaper").count(), 2);
assert.equal(await cell("A1 2").innerText(), "×");
await cell("A0 2").click();
assert.equal(await cell("A0 2").innerText(), "✓");
await cell("A0 2").click();
await cell("A0 2").click();
assert.equal(await cell("A0 2").innerText(), "■");
await click("撤銷");
assert.equal(await cell("A0 2").innerText(), "✓");
await cell("A0 2").click();
await hold("A0 1");
await click("△ 需要補寫");
assert.equal(await cell("A0 1").innerText(), "△");
await a.waitForTimeout(250);
await a.reload();
await a.waitForSelector(".sheetPaper");
assert.equal(await cell("A0 2").innerText(), "■");
await click("期末");
assert.equal(await cell("A0 2").innerText(), "");
await click("期中");
assert.equal(await cell("A0 2").innerText(), "■");
await click("批次登記");
assert.equal(await a.locator(".sheetPaper").count(), 3);
assert(
  await cell("A1 4").evaluate((el) =>
    el.parentElement.classList.contains("isDue"),
  ),
);
await cell("A0 2").click();
await cell("A1 4").click();
await click("登記 2 格");
a.once("dialog", (d) => d.dismiss());
await click("✓ 已書寫");
await click("取消");
assert.equal(await cell("A0 2").innerText(), "■");
await click("取消選取");
for (const n of [1, 2, 3]) await cell("A20 " + n).click();
await click("登記 3 格");
await click("× 不用寫");
await click("返回一般登記");
const fold = a
  .locator(".sheetPaper")
  .filter({ hasText: "南一" })
  .locator("thead button")
  .first();
await fold.click();
assert.equal(await cell("A20 1").count(), 0);
await fold.click();
assert.equal(await cell("A20 1").innerText(), "×");
await hold("A20 1");
await click("清除紀錄");
assert.equal(await cell("A20 1").innerText(), "");
await hold("A20 2");
await click("兌 兌換免寫");
assert.equal(await cell("A20 2").innerText(), "兌");
for (const [width, height] of [
  [375, 812],
  [768, 1024],
  [1024, 768],
  [1366, 900],
]) {
  await a.setViewportSize({ width, height });
  await a.evaluate(() => scrollTo(0, 0));
  assert(await a.evaluate(() => document.body.scrollWidth <= innerWidth));
  const sc = a
    .locator(".sheetPaper")
    .filter({ hasText: "康軒" })
    .locator(".sheetScroll");
  const coords = () =>
    sc.evaluate((el) => [
      el.querySelector("thead").getBoundingClientRect().top,
      el.querySelector("tbody .pin2").getBoundingClientRect().left,
    ]);
  await sc.evaluate((el) => {
    el.scrollLeft = el.scrollTop = 0;
  });
  const before = await coords();
  await sc.evaluate((el) => {
    el.scrollLeft = 350;
    el.scrollTop = 200;
  });
  assert(await sc.evaluate((el) => el.scrollTop > 0 && el.scrollLeft > 0));
  assert.deepEqual(await coords(), before);
  await a.screenshot({ path: "/tmp/sheet" + width + ".png" });
}
assert(
  (await storage()).terms
    .find((x) => x.id === t.id)
    .plans.every((p) => !p.done),
);
await a.setViewportSize({ width: 1024, height: 768 });
await cell("A0 8").click();
await a.waitForTimeout(250);
const data = await storage(),
  current = data.terms.find((x) => x.id === t.id);
current.plans.push({
  ...current.plans[0],
  item: "0-7",
  id: "early",
  personal: [],
});
await storage(data);
await a.reload();
await click("批次登記");
assert.equal(await cell("A0 8").innerText(), "✓");
await click("切換單格");
await cell("A0 8").click();
await a.waitForTimeout(250);
assert.equal(
  Object.values(
    (await storage()).terms.find((x) => x.id === t.id).register,
  ).filter((x) => x.person === "a0" && x.assessment === "0-7").length,
  1,
);
console.log("sheet passed");
await browser.close();
