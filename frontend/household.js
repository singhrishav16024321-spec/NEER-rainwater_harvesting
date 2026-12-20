const form = document.querySelector("#household-form");
const entry = document.querySelector("#guest-entry");
const start = document.querySelector("#start-household");
const results = document.querySelector("#household-results");
const status = document.querySelector("#household-status");
const submit = form.querySelector('[type="submit"]');
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
let pending;

function clearEstimate() {
  pending?.abort();
  pending = undefined;
  submit.disabled = false;
  results.hidden = true;
  status.textContent = "";
}

start.addEventListener("click", () => {
  entry.hidden = true;
  form.hidden = false;
  form.elements.members.focus();
});

form.querySelector(".household-exit").addEventListener("click", () => {
  clearEstimate();
  form.reset();
  form.hidden = true;
  entry.hidden = false;
  start.focus();
});

form.addEventListener("input", clearEstimate);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearEstimate();
  const request = new AbortController();
  pending = request;
  submit.disabled = true;
  status.textContent = "Calculating your estimate…";

  const values = Object.fromEntries(new FormData(form));
  const household = { roof: values.roof };
  for (const key of ["members", "roof_area", "tank_capacity", "daily_litres"]) {
    household[key] = Number(values[key]);
  }
  try {
    const response = await fetch("/api/v1/household", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: request.signal,
      body: JSON.stringify(household),
    });
    if (!response.ok) throw new Error("Household request failed");
    const estimate = await response.json();
    if (pending !== request) return;

    for (const output of results.querySelectorAll("[data-output]")) {
      const key = output.dataset.output;
      output.textContent =
        number.format(estimate.annual[key]) +
        (key === "satisfaction" ? "%" : " L");
    }
    const rows = estimate.monthly.map((month) => {
      const row = document.createElement("tr");
      for (const value of [
        month.name,
        month.rain,
        month.harvest,
        month.supplied,
        month.overflow,
        month.level,
      ]) {
        const cell = row.insertCell();
        cell.textContent =
          typeof value === "number" ? number.format(value) : value;
      }
      return row;
    });
    document.querySelector("#household-months").replaceChildren(...rows);
    document.querySelector("#household-assumptions").textContent =
      `Modelled from ${estimate.rain_year} rainfall near ${estimate.village}, with a roof coefficient of ${estimate.coefficient} and ${estimate.efficiency * 100}% collection efficiency. The tank starts empty and fills and draws down in monthly steps. This model can miss overflow during individual storms.`;
    status.textContent = "Estimate ready.";
    results.hidden = false;
    results.focus();
  } catch {
    if (!request.signal.aborted) {
      status.textContent =
        "The estimate couldn’t be calculated. Check your inputs and try again.";
    }
  } finally {
    if (pending === request) {
      submit.disabled = false;
      pending = undefined;
    }
  }
});
