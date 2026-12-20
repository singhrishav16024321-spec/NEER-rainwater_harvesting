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
  const heroTransforms = () =>
    p
      .locator(".hero img, .headline-first, .headline-second")
      .evaluateAll((elements) =>
        elements.map((element) => getComputedStyle(element).transform),
      );
  const scrollTo = (top) =>
    p.evaluate(async (position) => {
      window.scrollTo(0, position);
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    }, top);
  const pauseMotion = p.getByRole("button", { name: "Pause motion" });
  await pauseMotion.waitFor();
  const initial = await heroTransforms();
  await scrollTo(180);
  const scrolled = await heroTransforms();
  scrolled.forEach((transform, index) =>
    assert.notEqual(transform, initial[index]),
  );
  await scrollTo(90);
  const halfway = await heroTransforms();
  halfway.forEach((transform, index) => {
    assert.notEqual(transform, initial[index]);
    assert.notEqual(transform, scrolled[index]);
  });
  await scrollTo(180);
  assert.deepEqual(await heroTransforms(), scrolled);
  await pauseMotion.click();
  await scrollTo(0);
  assert.deepEqual(await heroTransforms(), scrolled);
  await p.getByRole("button", { name: "Play motion" }).click();
  await scrollTo(0);
  assert.deepEqual(await heroTransforms(), initial);
  await p.getByRole("link", { name: "Estimate for my home" }).click();
  await p.getByRole("button", { name: "Start household estimate" }).click();
  await p.getByLabel("Household members").fill("4");
  await p.getByLabel("Roof collection area (m²)").fill("100");
  await p.getByLabel("Tank capacity (L)").fill("2000");
  await p.getByRole("button", { name: "Calculate estimate" }).click();
  await p.getByRole("heading", { name: "Your annual estimate" }).waitFor();
  assert.equal(
    await p.locator('[data-output="harvest"]').innerText(),
    "45,648.4 L",
  );
  await p.getByText("See monthly estimates").click();
  assert.equal(await p.locator("#household-months tr").count(), 12);
  await p.getByRole("button", { name: "End guest session" }).click();
  assert.equal(
    await p.getByRole("heading", { name: "Your annual estimate" }).isVisible(),
    false,
  );
  await p.getByRole("link", { name: "Explore the dashboard" }).click();
  await p.waitForURL("**/dashboard.html#/dashboard");
  await p.getByText("Water overview").waitFor();
  assert.match(await p.locator("article").innerText(), /Hesaraghatta/);
  const harvestCard = p.locator(".metric").filter({ hasText: "Harvesting potential" });
  assert.match(await harvestCard.locator(".value").innerText(), /[0-9]/);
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
    if (i === 10) {
      await p.getByRole("heading", { name: "Investigate Rooftop tanks first" }).waitFor();
    }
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
  await p
    .getByRole("heading", { name: "Rainfall Analysis", exact: true })
    .waitFor();
  await p.getByRole("button", { name: "Menu", exact: true }).click();
  await p.getByRole("link", { name: "NEER home" }).click();
  await p.getByRole("heading", { name: /Catch the rain/ }).waitFor();
  const mobileImage = p.locator(".hero img");
  await mobileImage.evaluate((img) => img.decode());
  assert.match(
    await mobileImage.evaluate((img) => img.currentSrc),
    /monsoon-mobile/,
  );
  const mobileInitial = await heroTransforms();
  await scrollTo(130);
  const mobileScrolled = await heroTransforms();
  mobileScrolled.forEach((transform, index) =>
    assert.notEqual(transform, mobileInitial[index]),
  );
  await scrollTo(0);
  assert.deepEqual(await heroTransforms(), mobileInitial);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await scrollTo(130);
  assert.deepEqual(await heroTransforms(), ["none", "none", "none"]);
  assert.equal(await pauseMotion.isVisible(), false);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
