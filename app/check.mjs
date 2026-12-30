import { chromium } from "playwright-core";
export const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
export const page = await (await browser.newContext()).newPage();
page.on("pageerror", console.error);
if (!process.env.URL)
  await page.route("http://localhost:5173/", (route) =>
    route.fulfill({
      path: "planner.html",
      contentType: "text/html;charset=utf-8",
    }),
  );
await page.clock.setFixedTime(new Date("2027-03-11T12:00:00Z"));
await page.goto(process.env.URL || "http://localhost:5173");
await page.waitForTimeout(800);
await page.waitForSelector(".todayDesk");
if (
  !(await page
    .locator("img")
    .evaluateAll(
      (images) =>
        images.length === 1 && images.every((i) => i.naturalWidth > 0),
    ))
)
  throw Error("插圖載入失敗");
if (process.argv[1].endsWith("check.mjs")) {
  for (let width of [1360, 1024, 768, 375]) {
    await page.setViewportSize({ width, height: 920 });
    console.log(width, await page.evaluate(() => document.body.scrollWidth));
    await page.screenshot({ path: "/tmp/" + width + ".png" });
  }
  await browser.close();
}
