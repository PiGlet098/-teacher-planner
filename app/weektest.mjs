import { page as a, browser } from "./check.mjs";
import { term, migrate } from "./model.ts";
import assert from "node:assert/strict";
a.setDefaultTimeout(3000);
const t = term(undefined, true),
  db = { version: 1, terms: [t] };
migrate(db);
const grade = "五年級",
  sub = "自然",
  vers = ["康軒", "翰林", "南一"];
t.roster = vers.map((ver, i) => ({
  id: "a" + i,
  code: "A0" + i,
  grade,
  school: t.schools[i].id,
  versions: { 自然: ver },
  from: "2027-02-11",
}));
t.books = vers.map((ver, i) => ({
  id: "b" + i,
  ver,
  grade,
  sub,
  title: "教材" + i,
  items: [1, 2, 3, 4].map((n) => ({
    id: ver + n,
    num: String(n),
    unit: n === 4 && i === 2 ? "2" : "1",
    note: "",
    name: "植物",
    test: n === 4 ? "進階" : "練習",
    from: "1",
    to: "2",
    phase: "期中",
    kind: n === 4 ? "選寫" : n === 1 ? "一般" : "必寫",
  })),
}));
t.plans = [
  {
    id: "prev",
    grade,
    date: "2027-03-04",
    school: t.schools[0].id,
    item: "康軒2",
    p: 0,
    subject: sub,
    done: false,
  },
];
t.register = {
  "prev:a0": {
    id: "prev:a0",
    plan: "prev",
    term: t.id,
    date: "2027-03-04",
    person: "a0",
    grade,
    sub,
    ver: "康軒",
    code: "A00",
    state: 3,
    kind: "必寫",
    school: t.schools[0].id,
    changed: "2027-03-04",
    num: "2",
    book: "b0",
  },
};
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
t.schools[0].versions[grade + sub] = { ver: "南一" };
t.books[0].items[2].phase = "跨階段";
t.plans.push({
  ...t.plans[0],
  id: "other",
  item: "康軒3",
  date: "2027-05-06",
  p: 1,
});
await storage(db);
const btn = (name) =>
  a.getByRole("button", { name, exact: true }).first().click();
const open = async () => {
  await a.reload();
  await btn("每週");
  await a.waitForSelector(".wk");
};
await open();
const cell = a.locator('[aria-label="五年級 3/11"]');
await a.setViewportSize({ width: 375, height: 812 });
await cell.click();
await a.screenshot({ path: "/tmp/pick.jpg" });
const pick = (n) =>
  a
    .locator(".wkPick")
    .filter({ hasText: "第" + n + "回" })
    .first();
assert.match(await pick(2).innerText(), /待訂正/);
assert.match(await pick(3).innerText(), /期末曾安排/);
assert.match(await a.locator(".wkPick").first().innerText(), /第3回/);
assert.equal(await a.locator(".pickVersions [aria-pressed=true]").count(), 3);
await btn("取消全選");
assert.equal(await a.locator(".wkPick").count(), 0);
await btn("全選");
const shared = async (n) => {
  const d = pick(n).locator("..").locator(".sharedPick");
  await d.locator("summary").click();
  return d;
};
const unmatched = await shared(4);
assert.match(await unmatched.innerText(), /無對應項目/);
a.once("dialog", (d) => d.dismiss());
await unmatched.locator("button").click();
assert.equal(await a.locator(".wkRow").count(), 0);
await (await shared(1)).locator("button").click();
assert.equal(await a.locator(".wkRow").count(), 3);
await btn("取消");
assert.equal(await cell.locator(".entryLines").innerText(), "–");
await cell.click();
await (await shared(1)).locator("button").click();
await a.screenshot({ path: "/tmp/picked.jpg" });
await a.locator(".wkRow > summary").first().click();
await a.getByText("開放兌換").first().click();
await a.locator(".wkRow details summary").first().click();
await a.getByLabel("學生代號").first().selectOption("a0");
await a.getByLabel("替代回數").first().selectOption("康軒4");
await a
  .locator(".wkRow button")
  .filter({ hasText: "加入個別" })
  .first()
  .click();
await a.getByLabel("任務方式").first().selectOption("extra");
await a.getByLabel("替代回數").first().selectOption("康軒3");
await a
  .locator(".wkRow button")
  .filter({ hasText: "加入個別" })
  .first()
  .click();
await btn("確認安排");
await a.waitForTimeout(300);
await open();
assert.match(await a.locator(".wkFoot").innerText(), /改寫第4回/);
await cell.click();
await a.locator(".wkRow > summary").first().click();
await a
  .locator(".wkRow button")
  .filter({ hasText: "取消安排" })
  .first()
  .click();
await a.locator("dialog button[aria-label=復原]").click();
await btn("確認安排");
const screens = [
  [320, 710],
  [375, 812],
  [812, 375],
  [768, 1024],
  [1024, 768],
  [1366, 850],
];
assert.equal(await a.locator(".dayPlan").count(), 1);
assert.equal(await a.locator(".gradeEntry").count(), 4);
for (const [width, height] of screens) {
  await a.setViewportSize({ width, height });
  const tabs = a.locator(".leafIndex button");
  assert.equal(await tabs.count(), 5);
  const pos = await a.locator(".dayPlan").boundingBox();
  for (const i of [0, 1, 2, 4, 3]) {
    await tabs.nth(i).click();
    assert.equal((await a.locator(".dayPlan").boundingBox()).x, pos.x);
    assert.equal(await tabs.nth(i).getAttribute("aria-pressed"), "true");
    assert.equal(
      await a.locator(".leafIndex time[aria-current]").innerText(),
      "11",
    );
  }
  await a.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  assert(
    await a.evaluate(
      () =>
        document.querySelector(".wkFoot").getBoundingClientRect().bottom <=
        document.querySelector(".mainDock").getBoundingClientRect().top,
    ),
  );
  await a.evaluate(() => scrollTo(0, 0));
  assert(await a.evaluate(() => document.body.scrollWidth <= innerWidth));
  await a.screenshot({ path: "/tmp/week" + width + ".png" });
}
await a.locator(".leafIndex button").nth(1).click();
await btn("黑板模式");
assert(!(await a.locator("header").isVisible()));
assert.match(await a.locator(".wkBoard").innerText(), /A00/);
for (const [width, height] of screens) {
  await a.setViewportSize({ width, height });
  assert(
    await a.evaluate(
      () =>
        document.body.scrollWidth <= innerWidth &&
        [...document.querySelectorAll(".wkSheet td")].every(
          (c) => c.scrollWidth <= c.clientWidth + 1,
        ),
    ),
  );
  assert.match(await a.locator(".wkBoard tbody").innerText(), /康 1☆/);
  assert.match(await a.locator(".wkBoard tbody").innerText(), /翰南 1/);
  await a.screenshot({ path: "/tmp/chalk" + width + ".png" });
}
await btn("全螢幕");
await btn("退出全螢幕");
await btn("下一週");
assert.match(await a.locator(".weekRange time").innerText(), /3\/15/);
await btn("退出");
assert.equal(
  await a.locator(".dayPlan").getAttribute("data-day"),
  "2027-03-09",
);
await btn("上一週");
await btn("下一週");
await btn("上一週");
await a.locator(".weekActions summary").click()
await btn("本週");
const saved = (await storage()).terms.find((q) => q.id === t.id);
assert.equal(
  saved.plans.filter((p) => p.date === "2027-03-11" && p.done).length,
  0,
);
assert.equal(saved.register["prev:a0"].state, 3);
assert.match(await a.locator(".wkFoot").innerText(), /加寫第3回/);
await btn("資料備份");
a.once("dialog", (d) => d.accept());
await a
  .locator("input[type=file]")
  .last()
  .setInputFiles({
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(await storage())),
  });
await a.waitForSelector(".todayDesk");
await btn("每週");
assert.match(await a.locator(".wkFoot").innerText(), /改寫第4回/);
await a.setViewportSize({ width: 375, height: 800 });
await cell.click();
assert(
  await a.locator(".wkEdit").evaluate((el) => el.scrollWidth <= el.clientWidth),
);
await a.screenshot({ path: "/tmp/ed.png" });
await btn("確認安排");
await btn("進度");
await btn("各校明細");
await a.locator(".context select").nth(2).selectOption(grade);
const bars = a
  .locator("article")
  .filter({ hasText: "教材0" })
  .locator("progress");
assert.deepEqual(
  await bars.evaluateAll((xs) => xs.map((x) => [x.value, x.max])),
  [
    [1, 2],
    [1, 1],
  ],
);
await btn("期末考");
assert.equal(
  await a
    .locator("article")
    .filter({ hasText: "教材0" })
    .locator("progress")
    .first()
    .evaluate((x) => x.value),
  1,
);
console.log("passed");
await browser.close();
