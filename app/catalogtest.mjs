import { page as a, browser } from "./check.mjs";
import assert from "node:assert/strict";
a.setDefaultTimeout(4500);
let dialogs = [];
a.on("dialog", async (d) => {
  dialogs.push(d.message());
  await d.accept();
});
const click = (name) =>
  a.getByRole("button", { name, exact: true }).first().click();
const open = async () => {
  await click("目錄");
  await a.waitForSelector(".filters");
};
const file = async (data, fmt = "json") => {
  await click("匯入 / 匯出");
  await a.locator("form input[type=file]").setInputFiles({
    name: "data." + fmt,
    mimeType: fmt === "json" ? "application/json" : "text/csv",
    buffer: Buffer.from(fmt === "json" ? JSON.stringify(data) : data),
  });
  await a.waitForSelector("form table");
};
const rows = ["必寫", "一般", "選寫・弱點加強", "選寫・進階練習", "必寫"].map(
  (kind, i) => ({
    grade: "五年級",
    sub: "自然",
    ver: "翰林",
    title: "自然練習",
    unit: "U3",
    name: "植物",
    num: "U3-" + (i + 1),
    test: "練習" + (i + 1),
    from: 2 * i + 1,
    to: 2 * i + 2,
    phase: "期中",
    kind,
    note: "",
  }),
);
rows.push(
  { ...rows[0], ver: "南一", kind: "一般" },
  { ...rows[1], phase: "期末", num: "U4-1", unit: "U4", name: "天氣" },
);
await open();
await file([rows[0], rows[0], { ...rows[0], from: 90 }]);
assert.match(await a.locator("form").innerText(), /檔內重複/);
assert.match(await a.locator("form").innerText(), /起訖頁順序/);
await click("確認匯入");
assert.match(dialogs.at(-1), /修正/);
await click("關閉");
await file(rows);
await click("確認匯入");
const first = a.locator(".catLayout").first();
const filters = a.locator(".filters select");
await filters.nth(3).selectOption("期中");
assert.equal(await a.locator(".catLayout").count(), 2);
assert.match(await first.locator(".catStats").innerText(), /5 回/);
assert.match(await first.locator(".catStats").innerText(), /40%/);
assert.match(await first.locator(".catStats").innerText(), /天 × 2 回/);
assert.match(await a.locator(".catStats").last().innerText(), /1 回/);
await first.locator("summary").first().click();
assert.equal(await first.locator("tr:visible").count(), 0);
await first.locator("summary").first().click();
for (const [width, height] of [
  [1024, 768],
  [768, 1024],
  [375, 812],
  [1366, 900],
]) {
  await a.setViewportSize({ width, height });
  assert(await a.evaluate(() => document.body.scrollWidth <= innerWidth));
  console.log(
    width,
    await first
      .locator(".catalog")
      .first()
      .evaluate((x) => [x.clientWidth, x.scrollWidth]),
  );
  await a.screenshot({ path: "/tmp/cat" + width + ".png" });
}
await filters.last().selectOption("選寫・弱點加強");
assert.equal(await first.locator("tbody tr").count(), 1);
await filters.last().selectOption("所有分類");
await first.locator("input[type=checkbox]").nth(1).click();
await first.locator("input[type=checkbox]").nth(2).click();
await click("修改所選 2 回");
await a.locator("form select").selectOption("選寫・進階練習");
await click("儲存");
assert.equal(
  await first.locator("tbody tr").filter({ hasText: "進階練習" }).count(),
  3,
);
await first.locator("tbody tr").first().getByText("修改").click();
await a.getByLabel("評量名稱").fill("改名");
await click("儲存");
assert.match(await first.innerText(), /改名/);
await click("每週");
await a.locator('[aria-label="五年級 3/11"]').click();
await a.locator(".wkPick").filter({ hasText: "改名" }).first().click();
await click("確認安排");
await open();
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

await a.waitForTimeout(300);
const db = await storage(),
  term = db.terms.find((t) => t.books.length),
  plan = term.plans[0],
  item = term.books[0].items[0];
assert.equal(plan.item, item.id);
const reg = {
  id: plan.id + ":person",
  plan: plan.id,
  assessment: item.id,
  term: term.id,
  date: plan.date,
  grade: plan.grade,
  person: "person",
  code: "A01",
  sub: "自然",
  ver: "翰林",
  kind: item.kind,
  num: item.num,
  book: term.books[0].id,
  state: 4,
  changed: plan.date,
};
term.register = { [reg.id]: reg };
await storage(db);
await a.reload();
await open();
const download = a.waitForEvent("download");
await click("匯入 / 匯出");
await click("匯出 CSV");
const { readFile } = await import("node:fs/promises");
const csv = await readFile(await (await download).path(), "utf8");
assert.match(csv, /選寫・進階練習/);
await click("關閉");
await file(csv.replace("改名", "更新成功"), "csv");
assert.match(await a.locator("form").innerText(), /已有此回/);
await a.getByLabel("匯入方式").selectOption("新增並更新已有回次");
await click("確認匯入");
await a.waitForTimeout(350);
const post = (await storage()).terms.find((t) => t.id === term.id);
assert.equal(post.books[0].items[0].id, item.id);
assert.equal(post.plans[0].item, item.id);
assert.equal(post.register[reg.id].state, 4);
await a.reload();
await click("每週");
await a.locator('[aria-label="五年級 3/11"]').click();
assert.match(await a.locator(".wkRow").first().innerText(), /更新成功/);
await click("取消");
await open();
await first.locator("tbody tr").first().getByText("刪除").click();
assert.match(dialogs.at(-1), /已保留原資料/);
await first.getByText("新增評量").click();
for (const [key, value] of Object.entries({
  單元編號: "U5",
  單元名稱: "地球",
  評量名稱: "試作",
  起始頁: "24",
  結束頁: "25",
}))
  await a.locator("form").getByLabel(key).fill(value);
await click("儲存");
assert.match(await first.innerText(), /試作/);
await first
  .locator("tbody tr")
  .filter({ hasText: "試作" })
  .getByText("刪除")
  .click();
assert.doesNotMatch(await first.innerText(), /試作/);
console.log("catalog passed");
await browser.close();
