import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
let p = await b.newPage(),
  base = process.env.URL_NEER || "http://127.0.0.1:8000",
  key;
p.setDefaultTimeout(6500);
p.on("pageerror", console.error);
p.on("dialog", async (d) => {
  console.log(d.message());
  await d.accept("Dry");
});
const click = (n) =>
  p.getByRole("button", { name: n, exact: true }).first().click();
const fill = (k, v) => p.getByLabel(k, { exact: true }).last().fill(String(v));
const page = async (n) => {
  await click(n);
  await p.getByRole("heading", { name: n, exact: true }).waitFor();
  console.log(n);
};
const save = async (n = "Save changes") => {
  let [r] = await Promise.all([
    p.waitForResponse((r) => r.request().method() === "PUT"),
    click(n),
  ]);
  assert.equal(r.status(), 200, await r.text());
  await p.waitForTimeout(400);
  return r.json();
};
try {
  await p.goto(new URL("/dashboard.html#/dashboard", base).href);
  await page("Village Profile");
  await click("New village");
  await p.locator(".modal input").first().fill("Test village");
  await p.locator(".modal input").nth(1).fill("2024");
  await p.locator(".modal input").nth(2).fill("1200");
  let r = await save("Create assessment");
  key = r.village + "-2024";
  await fill("Budget", 500000);
  await p.getByText("Environment", { exact: true }).click();
  await fill("Soil type", "Loam");
  await fill("Available land", "Plot");
  await fill("Groundwater depth (m)", 10);
  await save();
  await page("Rainfall Analysis");
  await p
    .locator("input[type=file]")
    .setInputFiles({
      name: "input.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "year,month,rainfall_mm,source\n" +
          Array.from(
            { length: 12 },
            (_, i) => "2024," + (i + 1) + ",100,Test",
          ).join("\n"),
      ),
    });
  await p.waitForTimeout(500);
  assert.equal((await save()).rain[0], 100);
  await page("Catchment Analysis");
  for (let i = 0; i < 2; i++) {
    await click("Add catchment");
    await fill("Name", "Roof " + i);
    await fill("Combined area (m²)", 1000);
  }
  assert.equal((await save()).sites.length, 2);
  await page("Water Demand");
  await fill("L / person / day", 60);
  await save();
  await page("Water Balance");
  await fill("Capacity (L)", 50000);
  let stored = await save("Save and simulate");
  let d = await (
    await p.request.post(base + "/api/v1/calculate", { data: stored })
  ).json();
  assert.equal(d.year.runoff, 2040000);
  assert.equal(d.year.harvest, 1632000);
  assert.equal(d.year.demand, 1200 * 60 * 366);
  assert.equal(d.storage.length, 12);
  await page("Structure Explorer");
  for (let i = 0; i < 2; i++) await p.getByLabel("Shortlist").nth(i).check();
  await save();
  await page("Feasibility Assessment");
  for (let i = 0; i < 2; i++) {
    let block = p.locator("section > details").nth(i);
    await block.locator("summary").first().click();
    for (let j = 0; j < 3; j++)
      await block.locator("select").nth(j).selectOption({ index: 1 });
    for (let [k, v] of [
      ["Capital", "10000"],
      ["Annual maintenance", "100"],
      ["Source", "Test"],
    ])
      await block.getByLabel(k, { exact: true }).fill(v);
    for (let j = 0; j < 4; j++) {
      let c = block.locator("details").nth(j);
      await c.locator("summary").click();
      await c.getByLabel("Score").fill(String(90 - i * 10));
      await c.getByLabel("Evidence").fill("Screening");
    }
  }
  await save();
  await page("Recommendations");
  await p.getByText("Investigate Rooftop tanks first").waitFor();
  await page("Scenario Simulator");
  await click("Low rainfall");
  await click("Run scenario");
  let scenario = await save("Save scenario");
  assert.equal(scenario.rain[0], 100);
  assert.equal(scenario.scenarios.Dry.rain[0], 80);
  await page("Reports");
  for (let n of ["Balance CSV", "Download PDF report"]) {
    let [download] = await Promise.all([p.waitForEvent("download"), click(n)]);
    assert.equal(await download.failure(), null);
  }
  await p.reload();
  await p.getByText("Test village · 2024", { exact: false }).first().waitFor();
  await p.getByLabel("Village", { exact: true }).selectOption("demo");
  await p.getByLabel("Year", { exact: true }).selectOption("demo-2025");
  console.log("Workflow passed");
} finally {
  if (key) await p.request.delete(base + "/api/v1/villages/" + key);
  await b.close();
}
