import { capacity, readingDay } from "./model.ts";
import assert from "node:assert/strict";
const y = { ver: "康軒", sub: "國語", kind: "必寫", id: "1" };
const plan = { item: "1", date: "fri", custom: "閱讀評量" };
const calc = (plans) =>
  capacity(
    [y],
    plans,
    ["fri"],
    "國語",
    () => "彈性",
    () => y,
  );
assert.equal(calc([]).gap, 1);
assert.equal(calc([plan]).gap, 0);
assert.equal(calc([{ ...plan, date: "past" }]).gap, 1);
assert.equal(
  readingDay("國語", [plan], () => y),
  false,
);
assert.equal(
  readingDay("國語", [{ custom: "閱讀評量" }], () => null),
  true,
);
const { page: a, browser } = await import("./check.mjs");
const b = await a.context().newPage();
await b.route("http://localhost:5173/", (route) =>
  route.fulfill({
    path: "planner.html",
    contentType: "text/html;charset=utf-8",
  }),
);
await b.goto("http://localhost:5173/");
await b.waitForSelector(".todayDesk");
let conflict = "";
b.on("dialog", async (x) => {
  conflict = x.message();
  await x.accept();
});
for (let tab of [a, b]) {
  await tab.getByText("計畫", { exact: true }).click();
  await tab.getByText("月曆", { exact: true }).click();
  tab.setDefaultTimeout(4000);
  await tab.locator('[title="修改固定課表"]').click();
  await tab
    .locator("form select")
    .first()
    .selectOption({ label: tab === a ? "社會" : "自然" });
  await tab.getByText("儲存", { exact: true }).click();
  await tab.waitForFunction(
    () => document.querySelector("#saved").textContent !== "儲存中",
  );
}
assert.match(conflict, /另一個分頁/);
await a.reload();
await a.getByText("計畫", { exact: true }).click();
await a.getByText("月曆", { exact: true }).click();
await a.locator('[title="修改固定課表"]').click();
assert.equal(await a.locator("form select").first().inputValue(), "社會");
await browser.close();
console.log("Review passed");
