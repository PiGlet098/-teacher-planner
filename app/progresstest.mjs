import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { term, migrate } from "./model.ts";
registerHooks({
  resolve(s, c, next) {
    return next(s === "./model" ? "./model.ts" : s, c);
  },
});
const { overview, pace, rateKey } = await import("./progress.ts");
assert.deepEqual(
  [4.99, 5, 14.99, 15].map((n) => pace(50 - n, 50)),
  ["ok", "watch", "watch", "behind"],
);
const t = term(undefined, true),
  db = migrate({ terms: [t] });
const grade = "三年級",
  sub = "數學",
  today = "2027-03-11";
t.cycles = [
  {
    from: "2027-03-01",
    to: "2027-03-26",
    week: ["數學", "國語", "數學", "自然", "彈性"],
    intro: ["2027-03-03", "2027-03-03"],
    review: ["2027-03-22", "2027-03-26"],
  },
];
t.schools[0].dates[1] = "2027-03-08";
t.schools[0].dates[2] = "2027-03-08";
function book(ver, n, subject = sub, gr = grade) {
  return {
    id: ver + subject,
    grade: gr,
    sub: subject,
    title: subject + "練習",
    ver,
    items: Array.from({ length: n + 2 }, (_, i) => ({
      id: subject + ver + i,
      unit: "1",
      name: "單元",
      num: String(i + 1),
      test: "練習",
      from: "1",
      to: "2",
      phase: "期中",
      kind: i < n ? "必寫" : i === n ? "一般" : "選寫",
    })),
  };
}
t.books = [book("康軒", 4), book("翰林", 1)];
function plan(n, date, ver = "康軒", subject = sub, gr = grade) {
  return {
    id: "P" + t.plans.length,
    grade: gr,
    subject,
    school: t.schools[0].id,
    item: subject + ver + n,
    date: "2027-03-" + date,
    p: 0,
    done: false,
  };
}
t.plans.push(
  plan(0, "10"),
  plan(0, "10"),
  plan(0, "05"),
  plan(1, "15"),
  plan(1, "15"),
  plan(4, "17"),
  plan(2, "01"),
  plan(2, "03"),
  plan(2, "08"),
  plan(2, "24"),
);
t.plans.push({ ...plan(2, "10"), p: 1 });
const result = () => overview(t, 0, today);
const math = () => result().rows[1],
  leaf = () => math().children[0].children[0];
assert.equal(math().required, 5);
assert.equal(math().current, 20);
assert.equal(math().count, 1);
assert.equal(math().future, 1);
assert.equal(math().unplanned, 3);
assert.equal(math().total, "3");
assert.equal(math().elapsed, "1");
assert.equal(math().remaining, "2");
assert.equal(result().flex, "2");
assert.equal(leaf().forecast.spare, -2);
assert.equal(result().rows[0].current, null);
assert.equal(overview(t, 1, today).rows[1].required, 0);
assert(Math.abs(math().target - 100 / 3) < 1e-8);
t.plans.push(plan(2, "10"));
assert.equal(math().pace, "ok");
assert.equal(math().lagging.ver, "翰林");
t.plans.push(plan(5, "17"));
assert.equal(leaf().forecast.spare, -2);
t.practiceRates = { 0: { [rateKey(grade, sub, "康軒")]: 2 } };
assert.equal(leaf().forecast.spare, 0);
assert.equal(math().children[0].children[1].rate, 1);
const before = JSON.stringify(result());
t.plans[0].personal = [{ item: "數學翰林0", mode: "replace" }];
t.plans[0].done = true;
Object.defineProperty(t, "register", {
  get() {
    throw Error("不得讀取個人登記");
  },
  configurable: true,
});
assert.equal(JSON.stringify(result()), before);
delete t.register;
t.books[0].items[3].kind = "一般";
assert.equal(math().required, 4);
t.cycles[0].days = { "2027-03-16": "數學" };
assert.equal(math().total, "4");
console.log("formula passed");
if (process.argv.includes("--formula")) process.exit(0);
t.books.push(
  book("南一", 3, "自然", "五年級"),
  book("南一", 6, "社會"),
  book("翰林", 2, "國語"),
);
t.plans.push(
  plan(1, "09", "翰林", "國語"),
  plan(2, "11", "南一", "自然", "五年級"),
);
const { page: a, browser } = await import("./check.mjs");
a.setDefaultTimeout(4500);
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
const btn = (v) =>
  a.getByRole("button", { name: v, exact: true }).first().click();
await storage(db);
await a.reload();
await btn("進度");
assert.equal(await a.locator(".pgTrack").count(), 4);
const mathRow = a.locator(".depth0").nth(1);
assert.match(await mathRow.innerText(), /50%/);
assert.match(await mathRow.innerText(), /翰林/);
for (const [width, height] of [
  [1024, 768],
  [768, 1024],
  [375, 812],
  [1366, 900],
]) {
  await a.setViewportSize({ width, height });
  assert(await a.evaluate(() => document.body.scrollWidth <= innerWidth));
  if (width === 1024) {
    const bottom = await a
      .locator(".depth0")
      .last()
      .evaluate((el) => el.getBoundingClientRect().bottom);
    console.log("rows end", bottom);
    assert(bottom < height - 76);
  }
  await a.screenshot({ path: "/tmp/pg" + width + ".png" });
}
await mathRow.locator(".pgLine").first().click();
assert.equal(await mathRow.locator(".depth1").count(), 4);
await mathRow.locator(".depth1 .pgLine").first().click();
assert.equal(await mathRow.locator(".depth2").count(), 2);
await mathRow.locator(".pgRate").first().click();
await a.locator("dialog input").fill("4");
await btn("儲存");
await a.waitForTimeout(350);
assert.match(await mathRow.innerText(), /4 回／天/);
await a.reload();
await btn("進度");
assert.equal(
  (await storage()).terms.find((x) => x.id === t.id).practiceRates[0][
    rateKey(grade, sub, "康軒")
  ],
  4,
);
await btn("期末考");
assert.equal(await a.locator(".pgEmpty").count(), 4);
console.log("progress passed");
await browser.close();
