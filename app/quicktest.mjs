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
    state: 4,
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
await a.setViewportSize({ width: 320, height: 720 });
const line = async (s) => {
  await a.getByLabel("快速安排").fill(s);
  await btn("預覽");
  await a.locator(".fastDialog").waitFor();
};
await line("五年級康軒 U1 第二回 ☆");
assert.match(await a.locator(".fastDialog").innerText(), /已完成/);
assert.match(await a.locator(".fastDialog").innerText(), /不開放/);
await btn("取消");
await line("全部 第1課第1回 ☆");
await a.screenshot({ path: "/tmp/quickPreview.png" });
await btn("確認安排 3 組");
const current = async () => {
  await a.waitForTimeout(300);
  return (await storage()).terms
    .find((q) => q.id === t.id)
    .plans.filter((x) => x.date === "2027-03-11");
};
assert.deepEqual(
  (await current()).map((x) => x.item).sort(),
  vers.map((x) => x + "1").sort(),
);
assert((await current()).every((x) => x.redeem));
await line("L1 第一回");
assert.match(await a.locator(".fastDialog").innerText(), /重複/);
await btn("取消");
await btn("復原");
assert.equal((await current()).length, 0);
await line("三四 L11 第一回");
await a.locator(".fastDialog button").first().click();
await a.locator(".wkEdit").waitFor();
await btn("取消");
await btn("學期");
for (const width of [320, 375, 768, 1024]) {
  await a.setViewportSize({ width, height: 760 });
  await a.locator(".dayDots").scrollIntoViewIfNeeded();
  await a.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await a.screenshot({ path: "/tmp/dots" + width + ".png" });
  const counts = await a
    .locator(".dayDots>div")
    .evaluateAll((els) =>
      els.map((e) => [e.querySelectorAll("i").length, +e.lastChild.innerText]),
    );
  assert.equal(counts.length, 5);
  assert(counts.every((c) => c[0] === Math.max(...counts.map((x) => x[1]))));
}
await browser.close();
console.log("quick passed");
