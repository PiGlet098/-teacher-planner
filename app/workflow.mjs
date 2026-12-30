import { page as a, browser } from "./check.mjs";
import assert from "node:assert/strict";
a.setDefaultTimeout(2800);
let msgs = [];
a.on("dialog", (d) => {
  msgs.push(d.message());
  d.accept();
});
const el = (s) => a.locator(s),
  click = (v) =>
    a.getByRole("button", { name: v, exact: true }).first().click(),
  field = (v) => el("form").getByLabel(v, { exact: true }).first(),
  code = (v) => el(".code").filter({ hasText: v }),
  tally = async () => await el(".tally b").allTextContents();
const legacy = async () => {
  await click("學期設定");
  await click("個別清點與紀錄");
};
await legacy();
await el(".startRoster").first().click();
await field("加入人數").fill("4");
await click("產生代號");
await field("新代號版本").selectOption("康軒");
await click("加入這一組");
await field("A04數學").selectOption("翰林");
await click("儲存");
for (let ver of ["康軒", "翰林"]) {
  await click("快速安排");
  await field("科目").selectOption("數學");
  await field("教材版本").selectOption(ver);
  await field("分類").selectOption(ver === "康軒" ? "一般" : "必寫");
  await field("單元或回次").fill("第45回");
  await field("起始頁").fill("56");
  await field("結束頁").fill("59");
  await el("form summary").filter({ hasText: "解答連結" }).click();
  await field("解答網址").fill("https://example.org/key");
  await click("儲存");
}
console.log(msgs, await tally());
assert.deepEqual(await tally(), ["4", "4", "0", "0", "0"]);
await el(".queueEntry").first().click();
await code("A04").click();
await click("免寫");
assert.match(msgs.at(-1), /必寫/);
await click("取消選取");
await code("A01").click();
await click("尚未寫完");
assert.match(await code("A01").innerText(), /尚未寫完/);
await code("A02").click();
await click("免寫");
await code("A03").click();
await click("調整回次");
await a.getByPlaceholder("回數，例 45").fill("46");
await click("套用回次");
assert.match(await el(".queueView").innerText(), /第46回/);
await click("全選");
for (let [width, height] of [
  [768, 1024],
  [1024, 768],
  [375, 812],
]) {
  await a.setViewportSize({ width, height });
  assert.equal(await a.evaluate(() => document.body.scrollWidth), width);
  await a.screenshot({ path: "/tmp/batch" + width + ".png" });
}
await code("A01").click();
await click("已繳交");
await el(".steps button").nth(1).click();
assert.equal(await el(".code").count(), 2);
await click("全選");
assert.equal(
  await el(".solution").first().getAttribute("href"),
  "https://example.org/key",
);
await click("全對，完成");
await click("撤銷");
assert.equal(await el(".code").count(), 2);
await code("A03").click();
await click("全對，完成");
await code("A04").click();
await click("待訂正");
await a.waitForTimeout(250);
await a.reload();
await el(".todayDesk").waitFor();
await legacy();
assert.deepEqual(await tally(), ["3", "1", "0", "1", "1"]);
await a.clock.setFixedTime(new Date("2027-03-12T12:00Z"));
await a.reload();
await el(".todayDesk").waitFor();
await legacy();
assert.match(await el(".backlog").innerText(), /2 份/);
await el(".queueEntry").nth(2).click();
assert.match(await code("A04").innerText(), /2027-03-11/);
await code("A04").click();
await click("確認完成");
await click("紀錄");
assert.equal(await el(".code").count(), 4);
await a.getByLabel("代號", { exact: true }).selectOption("A04");
assert.match(await el(".code").innerText(), /已完成/);
await click("清除篩選");
for (let width of [375, 768, 1024, 1360]) {
  await a.setViewportSize({ width, height: width === 1024 ? 768 : 844 });
  for (let v of ["今日", "計畫", "評量庫", "進度"]) {
    await click(v);
    assert.equal(await a.evaluate(() => document.body.scrollWidth), width, v);
  }
}
const backup = () => el('[title="資料備份"]').click();
await backup();
let event = a.waitForEvent("download");
await click("下載完整 JSON 備份");
const path = await (await event).path();
await el("form button").first().click();
await legacy();
await click("紀錄");
await code("A04").click();
await click("待訂正");
await backup();
await el("input[type=file]").last().setInputFiles(path);
await legacy();
await click("紀錄");
assert.match(await code("A04").innerText(), /已完成/);
console.log("Workflow passed");
await browser.close();
