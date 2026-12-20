import { chromium } from "playwright";
import assert from "node:assert/strict";
let browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  let p = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
    errors = [];
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 180));
  });
  await p.goto(process.env.URL_NEER || "http://127.0.0.1:8000");
  await p.getByRole("heading", { name: /Catch the rain/ }).waitFor();
  await p.locator(".hero img").evaluate((img) => img.decode());
  const landscape = p.locator(".hero img");
  const animationState = () =>
    landscape.evaluate((img) => getComputedStyle(img).animationPlayState);
  const pauseMotion = p.getByRole("button", { name: "Pause motion" });
  await pauseMotion.waitFor();
  assert.equal(await animationState(), "running");
  assert.equal(
    await p.locator(".headline-second").evaluate((line) => getComputedStyle(line).animationName),
    "headline-reveal",
  );
  await pauseMotion.click();
  assert.equal(await animationState(), "paused");
  assert.equal(await p.locator(".headline-second").evaluate((line) => getComputedStyle(line).opacity), "1");
  await p.getByRole("button", { name: "Play motion" }).click();
  assert.equal(await animationState(), "running");
  await p.getByRole("link", { name: "Explore the dashboard" }).click();
  await p.waitForURL("**/dashboard.html#/dashboard");
  await p.getByText("Water overview").waitFor();
  await p.waitForTimeout(1600);
  if (process.env.NEER_CAPTURE_SCREENSHOTS) {
    await p.screenshot({ path: "../dashboard.png" });
  }
  assert.ok(await p.locator(".recharts-surface").count());
  let click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("Export report").catch(console.error);
  await p.locator(".theme").click();
  assert.equal(await p.locator("html").getAttribute("class"), "dark");
  await p.locator(".theme").click();
  for (let i = 1; i < 16; i++) {
    await p.locator("nav button").nth(i).click();
    await p
      .getByRole("heading", {
        name: await p.locator("nav button").nth(i).innerText(),
        exact: true,
      })
      .waitFor();
    console.log(await p.locator("article h1").innerText());
    if (i === 11) {
      await click("Low rainfall");
      await click("Run scenario");
      await p.getByText("Baseline vs scenario", { exact: false }).waitFor();
    }
  }
  await click("Dashboard");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(800);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  if (process.env.NEER_CAPTURE_SCREENSHOTS) {
    await p.screenshot({ path: "../mobile.png" });
  }
  const base = process.env.URL_NEER || "http://127.0.0.1:8000";
  await p.goto(new URL("/#/rainfall-analysis", base).href);
  await p.waitForURL("**/dashboard.html#/rainfall-analysis");
  await p.getByRole("heading", { name: "Rainfall Analysis", exact: true }).waitFor();
  await p.getByRole("button", { name: "Menu", exact: true }).click();
  await p.getByRole("link", { name: "NEER home" }).click();
  await p.getByRole("heading", { name: /Catch the rain/ }).waitFor();
  const mobileImage = p.locator(".hero img");
  await mobileImage.evaluate((img) => img.decode());
  assert.match(await mobileImage.evaluate((img) => img.currentSrc), /monsoon-mobile/);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.reload();
  await p.getByRole("heading", { name: /Catch the rain/ }).waitFor();
  assert.equal(await landscape.evaluate((img) => getComputedStyle(img).animationName), "none");
  assert.equal(await pauseMotion.isVisible(), false);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
