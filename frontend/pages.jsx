import React, { useState } from "react";
import {
  fmt,
  units,
  Panel,
  Plot,
  Rain,
  Coverage,
  Ranking,
  Donut,
  VillageMap,
  Table,
  label,
} from "./charts";
import { Options, Simulator } from "./support";
const titles = {
  name: "Name",
  daily: "L / person / day",
  area: "Combined area (m²)",
  count: "Structures included",
  capacity: "Capacity (L)",
  reserve: "Reserve (L)",
  initial: "Initial storage (L)",
  eligible: "Eligible demand (%)",
  loss: "Monthly loss (%)",
  rainSource: "Rainfall source",
  rainVerified: "Rainfall verified",
  supply: "Annual supply (L)",
  usable: "Annual usable m³",
  price: "Price per m³",
  life: "Life (years)",
  maintenance: "Annual maintenance",
  reportNote: "Report note",
};
export function Field({
  data,
  set,
  k,
  title = titles[k] || label(String(k)),
  choices,
  num = "daily area count capacity reserve initial eligible loss supply usable price life maintenance coefficient efficiency score weight year population households budget latitude longitude high moderate capital"
    .split(" ")
    .includes(k),
  required = false,
  range = false,
  max,
}) {
  let v = data[k],
    bool = typeof v === "boolean",
    change = (e) => {
      let t = e.target,
        x = bool
          ? t.checked
          : num
            ? t.value === ""
              ? null
              : +t.value
            : t.value;
      set(Array.isArray(data) ? replace(data, k, x) : { ...data, [k]: x });
    };
  let props = { onChange: change, value: v ?? "", required };
  return (
    <label>
      {title}
      {choices ? (
        <select {...props}>
          {choices.map((c, i) => (
            <option key={i} value={num ? i : c}>
              {c}
            </option>
          ))}
        </select>
      ) : bool ? (
        <input type="checkbox" checked={v} onChange={change} />
      ) : (
        <input
          type={num ? "number" : "text"}
          min={
            num ? (["latitude", "longitude"].includes(k) ? -180 : 0) : undefined
          }
          max={
            max ?? (["coefficient", "efficiency"].includes(k) ? 1 : undefined)
          }
          step={
            ["population", "households", "year", "count"].includes(k)
              ? 1
              : "any"
          }
          {...props}
        />
      )}
      {range && (
        <input {...props} type="range" min="0" max={max || 100} step="any" />
      )}
    </label>
  );
}
export function Button(props) {
  return <button type="button" {...props} />;
}
export function Fields({ data, set, keys }) {
  return (
    <div className="grid">
      {keys.map((k) => (
        <Field key={k} {...{ data, set, k }} />
      ))}
    </div>
  );
}
export function replace(arr, i, value) {
  return arr.map((x, j) => (i === j ? value : x));
}
export function download(name, content) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function csv(name, rows) {
  if (!rows.length) return alert("No data to export");
  let keys = Object.keys(rows[0]);
  let cell = (v) =>
    '"' +
    String(v ?? "")
      .replace(/^[=+@-]/, (s) => (typeof v === "string" ? "'" + s : s))
      .replaceAll('"', '""') +
    '"';
  download(
    name + ".csv",
    [keys, ...rows.map((r) => keys.map((k) => r[k]))]
      .map((row) => row.map(cell).join(","))
      .join("\r\n"),
  );
}
const surfaces = [
  "Concrete rooftops",
  "Tiled rooftops",
  "Metal rooftops",
  "Paved surfaces",
  "Open land",
  "Agricultural land",
  "School buildings",
  "Community buildings",
  "Other",
];
const defaults = () =>
  JSON.parse(localStorage.coefs || "null") || [
    0.85, 0.8, 0.9, 0.75, 0.3, 0.2, 0.85, 0.85, 0.5,
  ];
const extra = ["Livestock", "Agriculture", "Institutional", "Other"];
function Editor({ a, set, markers = false }) {
  let k = markers ? "markers" : "sites",
    rows = a[k],
    update = (arr) => set({ ...a, [k]: arr });
  return (
    <Panel
      title={markers ? "Water sources & proposed sites" : "Catchment records"}
      action={
        <Button
          onClick={() =>
            update([
              ...rows,
              markers
                ? { name: "", kind: "Borewell", verified: false }
                : {
                    name: "",
                    surface: surfaces[0],
                    area: null,
                    coefficient: defaults()[0],
                    efficiency: +(localStorage.eff ?? 0.8),
                    count: 1,
                    verified: false,
                  },
            ])
          }
        >
          {markers ? "Add location" : "Add catchment"}
        </Button>
      }
    >
      {!markers && (
        <small>
          Enter combined area once. Count is descriptive. Suggested coefficients
          and efficiencies are illustrative.
        </small>
      )}
      {rows.map((s, i) => {
        let edit = (x) => update(replace(rows, i, x));
        return (
          <details key={i} open={s.source === undefined || undefined}>
            <summary>
              {i + 1}. {s.name || "New record"}{" "}
              {markers ? s.kind : fmt(s.area) + " m²"}
            </summary>
            <div className="grid">
              <Field data={s} k="name" set={edit} required />
              {markers ? (
                <Field
                  data={s}
                  set={edit}
                  k="kind"
                  choices={[
                    "Borewell",
                    "Open well",
                    "Community tank",
                    "Pond",
                    "Piped supply",
                    "Existing RWH",
                    "Recharge pit",
                    "Proposed tank",
                    "Other",
                  ]}
                />
              ) : (
                <Field
                  data={s}
                  set={(x) =>
                    edit({
                      ...x,
                      coefficient: defaults()[surfaces.indexOf(x.surface)],
                    })
                  }
                  k="surface"
                  choices={surfaces}
                />
              )}
            </div>
            <Fields
              data={s}
              set={edit}
              keys={[
                ...(markers
                  ? ["supply"]
                  : ["area", "count", "coefficient", "efficiency", "method"]),
                "latitude",
                "longitude",
                "source",
                "notes",
                "verified",
              ]}
            />
            <Button
              onClick={() =>
                confirm("Remove record on save?") &&
                update(rows.filter((_, j) => j !== i))
              }
            >
              Remove
            </Button>
          </details>
        );
      })}
    </Panel>
  );
}
function Manage({ records, select, go, api, load, run, newRecord, db }) {
  let [q, query] = useState(""),
    [sort, order] = useState("name"),
    [page, next] = useState(0);
  let list = Object.entries(records)
    .filter(([k, v]) =>
      (v.name + v.year + (v.verified ? "verified" : "pending"))
        .toLowerCase()
        .includes(q.toLowerCase()),
    )
    .sort((a, b) => String(a[1][sort]).localeCompare(String(b[1][sort])));
  return (
    <>
      <Panel
        title="Assessments"
        action={
          !db.focus_village && (
            <Button onClick={() => newRecord()}>New village</Button>
          )
        }
      >
        <div className="grid">
          <input
            placeholder="Search village, year or status"
            value={q}
            onChange={(e) => {
              query(e.target.value);
              next(0);
            }}
          />
          <select
            aria-label="Sort by"
            value={sort}
            onChange={(e) => order(e.target.value)}
          >
            {["name", "year", "updated"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        {list.slice(page * 8, page * 8 + 8).map(([k, r]) => (
          <div className="foot" key={k}>
            <div>
              <b>
                {r.name} · {r.year}
              </b>
              <small>
                {r.rain.filter((v) => v != null).length}/12 months ·{" "}
                {r.sites.length} catchments ·{" "}
                {r.verified ? "Verified" : "Pending"} · {r.updated.slice(0, 10)}
              </small>
            </div>
            <Button
              onClick={() => {
                select(k);
                go(1);
              }}
            >
              {db.read_only ? "View" : "Edit"}
            </Button>
            {k !== "demo-2025" && k !== db.default_id && (
              <Button
                onClick={() =>
                  confirm("Delete this year including its scenarios?") &&
                  run(async () => {
                    await api.delete("/villages/" + k);
                    next(0);
                    await load();
                  })
                }
              >
                Delete
              </Button>
            )}
          </div>
        ))}
        <div className="actions">
          {page > 0 && <Button onClick={() => next(page - 1)}>Previous</Button>}
          {list.length > (page + 1) * 8 && (
            <Button onClick={() => next(page + 1)}>Next</Button>
          )}
          {!db.read_only && (
            <Button onClick={() => newRecord(true)}>Add year</Button>
          )}
          {[2, 3, 5, 9, 11, 13].map((n, i) => (
            <Button key={n} onClick={() => go(n)}>
              {
                [
                  "Rainfall",
                  "Catchments",
                  "Demand",
                  "Assessments",
                  "Scenarios",
                  "Reports",
                ][i]
              }
            </Button>
          ))}
        </div>
      </Panel>
      {!db.read_only && (
        <Panel title="Backup and restore">
          <Button
            onClick={() =>
              download("NEER-backup.json", JSON.stringify(records, null, 2))
            }
          >
            Backup all records
          </Button>
          <p>
            Restore a NEER backup. Matching years will be replaced after
            confirmation.
          </p>
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              let file = e.target.files[0];
              e.target.value = "";
              if (file)
                run(async () => {
                  if (file.size > 4000000 || !file.name.endsWith(".json"))
                    throw Error("Select a JSON backup under 4 MB");
                  let backup = JSON.parse(await file.text());
                  for (let r of Object.values(backup))
                    await api.post("/calculate", r);
                  if (
                    confirm(
                      "Restore " + Object.keys(backup).length + " records?",
                    )
                  ) {
                    for (let [k, v] of Object.entries(backup))
                      await api.put("/villages/" + k, {
                        ...v,
                        updated: records[k]?.updated || "",
                      });
                    await load();
                  }
                });
            }}
          />
        </Panel>
      )}
    </>
  );
}
export function Pages(p) {
  let {
      a,
      d,
      db,
      page,
      unit,
      setUnit,
      history,
      save,
      go,
      api,
      run,
      pdf,
      load,
      dark,
      setDark,
    } = p,
    [x, set] = useState(a),
    [prefs, pref] = useState({
      daily: +(localStorage.daily ?? 55),
      efficiency: +(localStorage.eff ?? 0.8),
      coefs: defaults(),
    });
  let Y = d.year,
    monthly = d.monthly,
    update = (k, v) => set({ ...x, [k]: v }),
    fields = (keys) => <Fields data={x} set={set} keys={keys} />,
    saveBtn = <button className="primary">Save changes</button>,
    table = (
      <Panel title="Monthly, seasonal and annual results">
        <Table rows={[...monthly, ...d.seasonal, Y]} unit={unit} />
      </Panel>
    );
  let exports = {
    Rainfall: monthly.map((r, i) => ({
      year: a.year,
      month: i + 1,
      rainfall_mm: r.rain,
      source: a.rainSource,
    })),
    Catchments: a.sites,
    Balance: monthly,
    Feasibility: d.ranking,
    Storage: d.storage,
  };
  let array = (k, titles, choices) => (
    <div className="grid">
      {titles.map((title, i) => (
        <Field
          key={i}
          data={x[k]}
          set={(v) => update(k, v)}
          k={i}
          num
          title={title}
          choices={choices}
        />
      ))}
    </div>
  );
  let weights = (
    <Panel
      title="Illustrative weights (%)"
      action={
        <Button onClick={() => update("weights", [35, 30, 20, 15])}>
          Reset weights
        </Button>
      }
    >
      {array("weights", db.dimensions)}
      <small>
        Total {x.weights.reduce((s, v) => s + v, 0)}% · Must equal 100%. Scores
        are normalized within each dimension.
      </small>
      {fields(["moderate", "high"])}
      {saveBtn}
    </Panel>
  );
  let storage = (
    <Panel title="Storage simulation">
      {fields(["capacity", "initial", "reserve", "loss", "eligible"])}
      <p>
        Monthly inflow joins opening storage. Loss applies before reserve and
        eligible demand. Excess remaining after use spills. Short storms may
        cause more overflow. Overflow is not measured recharge.
      </p>
      <button className="primary">Save and simulate</button>
      <p>
        Modeled satisfaction {fmt(Y.satisfaction)}% · Empty at month end{" "}
        {d.storage
          .filter((r) => !r.level)
          .map((r) => r.name)
          .join(", ") || "—"}
      </p>
      <Table rows={d.storage} unit={unit} />
    </Panel>
  );
  function content() {
    switch (page) {
      case 1:
        return (
          <>
            <Panel
              title="Village information"
              action={
                !db.focus_village && (
                  <Button onClick={() => p.newRecord()}>New village</Button>
                )
              }
            >
              {fields([
                "name",
                "population",
                "households",
                "latitude",
                "longitude",
                "source",
                "notes",
                "verified",
                "budget",
              ])}
              {db.focus_village && a.profile["Census year"] && (
                <p>
                  Population and household counts are from the{" "}
                  {a.profile["Census year"]} Census.
                </p>
              )}
              {Object.entries({
                Survey: [
                  "Gram panchayat",
                  "Taluk",
                  "District",
                  "State",
                  "Country",
                  "Village area (ha)",
                  "Collection date",
                  "Surveyor",
                  "Census source",
                  "Groundwater source",
                ],
                Environment: [
                  "Soil type",
                  "Soil permeability",
                  "Groundwater depth (m)",
                  "Average slope (%)",
                  "Topography",
                  "Drainage",
                  "Water bodies",
                  "Available land",
                  "Flooding",
                  "Water quality",
                  "Seasonal groundwater",
                ],
                Community: [
                  "Maintenance budget",
                  "Acceptance",
                  "Maintenance personnel",
                  "Ownership",
                  "Participation",
                ],
              }).map(([t, keys]) => (
                <details key={t}>
                  <summary>{t}</summary>
                  <Fields
                    data={x.profile}
                    set={(v) => update("profile", v)}
                    keys={keys}
                  />
                </details>
              ))}
              {saveBtn}
            </Panel>
            <Editor a={x} set={set} markers />
            {saveBtn}
            <VillageMap a={a} />
          </>
        );
      case 2: {
        let complete = history.filter((r) => r.rain != null);
        return (
          <>
            <div className="pair">
              <Rain d={d} history={history} />
              <Panel title="Seasonal share">
                {Y.rain != null && (
                  <Donut rows={d.seasonal} field="rain" suffix="mm" />
                )}
                <p>
                  Annual {fmt(Y.rain)} mm · Monthly mean{" "}
                  {Y.rain == null ? "—" : fmt(Y.rain / 12)} mm · Lowest{" "}
                  {Y.rain == null
                    ? "—"
                    : monthly
                        .filter((r) => r.rain === Math.min(...a.rain))
                        .map((r) => r.name)
                        .join(", ")}
                </p>
              </Panel>
            </div>
            <Panel
              title="Monthly readings (mm)"
              action={
                <Button
                  onClick={() =>
                    csv(
                      "rain-template",
                      exports.Rainfall.map((r) => ({
                        ...r,
                        rainfall_mm: "",
                        source: "",
                      })),
                    )
                  }
                >
                  CSV template
                </Button>
              }
            >
              {array(
                "rain",
                monthly.map((r) => r.name),
              )}
              {fields(["rainSource", "rainVerified"])}
              <label>
                Import one year of rainfall to review before saving
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => {
                    let f = e.target.files[0];
                    e.target.value = "";
                    if (f)
                      run(async () => {
                        if (!f.name.endsWith(".csv") || f.size > 2000)
                          throw Error("Select a 12-row CSV under 2 KB");
                        let r = await api.post("/rainfall", {
                          content: await f.text(),
                          year: a.year,
                        });
                        set({ ...x, ...r.data });
                      });
                  }}
                />
              </label>
              <div className="actions">
                {saveBtn}
                <Button onClick={() => p.newRecord(true)}>Add year</Button>
              </div>
            </Panel>
            {history.length > 1 && (
              <Panel title="Historical rainfall">
                <Plot rows={history} fields={["rain"]} type="line" />
                <Table
                  rows={history.map((r) => {
                    let prior = history.find(
                      (t) => Number(t.name) === Number(r.name) - 1,
                    );
                    return {
                      name: r.name,
                      rain: r.rain,
                      "Change %":
                        prior?.rain && r.rain != null
                          ? (r.rain / prior.rain - 1) * 100
                          : null,
                    };
                  })}
                />
                <p>
                  Complete-year mean{" "}
                  {complete.length > 1
                    ? fmt(
                        complete.reduce((s, r) => s + r.rain, 0) /
                          complete.length,
                      )
                    : "—"}{" "}
                  mm
                </p>
                {p.years.map((k) => (
                  <div key={k} className="scroll">
                    <div style={{ display: "flex", minWidth: 540 }}>
                      {p.records[k].year}
                      {p.records[k].rain.map((v, i) => (
                        <span
                          key={i}
                          title={monthly[i].name}
                          style={{
                            padding: 6,
                            flex: 1,
                            background:
                              "rgba(34,152,197," +
                              Math.min(0.75, (v || 0) / 270) +
                              ")",
                          }}
                        >
                          {fmt(v)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </Panel>
            )}
            {table}
          </>
        );
      }
      case 3:
        return (
          <>
            <Editor a={x} set={set} />
            {saveBtn}
            <div className="pair">
              <Panel title="Area by surface">
                <Donut rows={d.sites} />
              </Panel>
              <Panel title="Harvest share">
                <Donut
                  rows={d.sites.map((r) => ({ ...r, surface: r.name }))}
                  field="harvest"
                  suffix="L"
                />
              </Panel>
            </div>
            <Panel title="Catchment comparison">
              <Plot rows={d.sites} fields={["area"]} />
              <Table rows={d.sites} unit={unit} />
            </Panel>
            <VillageMap a={a} />
          </>
        );
      case 4:
      case 6:
        return (
          <>
            <Panel
              title={page === 4 ? "Surface runoff" : "Harvestable rainwater"}
            >
              <p>
                Runoff = rainfall (mm) × area (m²) × runoff coefficient.
                Multiply each result by collection efficiency and sum to
                estimate harvest. Losses are runoff minus harvest.
              </p>
              <p>
                Rain on catchments{" "}
                {Y.rain != null && a.sites.length ? fmt(Y.rain * d.area) : "—"}{" "}
                L · Effective area {fmt(d.effective)} m² · Weighted coefficient{" "}
                {fmt(d.coefficient, 4)}
              </p>
              <Plot
                rows={monthly}
                fields={["runoff", "harvest", "losses"]}
                unit={unit}
              />
              <Table rows={d.sites} unit={unit} />
            </Panel>
            {table}
            {storage}
          </>
        );
      case 5:
        return (
          <>
            <Panel title="Domestic demand">
              {fields(["population", "households", "daily"])}
              <small>
                55 L/person/day is illustrative. Add only uses excluded from
                domestic demand below, in litres per day.
              </small>
              {array("additional", extra)}
              {saveBtn}
            </Panel>
            <div className="pair">
              <Panel title="Daily use">
                <Donut
                  rows={["Domestic", ...extra].map((name, i) => ({
                    name,
                    value: [a.daily * a.population, ...a.additional][i],
                  }))}
                  field="value"
                  suffix="L"
                />
                <p>
                  {fmt(d.daily)} L/day · Domestic per household{" "}
                  {a.households
                    ? fmt((a.population * a.daily) / a.households)
                    : "—"}{" "}
                  L/day
                </p>
              </Panel>
              <Panel title="Calendar demand">
                <Plot rows={monthly} fields={["demand"]} unit={unit} />
                {history.length > 1 && (
                  <Plot
                    rows={history}
                    fields={["demand"]}
                    unit={unit}
                    type="line"
                  />
                )}
              </Panel>
            </div>
            {table}
          </>
        );
      case 7:
        return (
          <>
            <div className="split">
              <Panel title="Availability and demand">
                <Plot
                  rows={monthly}
                  fields={["harvest", "demand"]}
                  type="area"
                  unit={unit}
                />
              </Panel>
              <Coverage y={Y} unit={unit} />
            </div>
            <Panel title="Monthly surplus (+) and deficit (−)">
              <div className="grid">
                {monthly.map((r) => (
                  <div
                    key={r.name}
                    style={{
                      padding: 10,
                      borderRadius: 10,
                      background:
                        r.balance == null
                          ? "var(--bg)"
                          : r.balance < 0
                            ? "#dc626222"
                            : "#11987322",
                    }}
                  >
                    {r.name} ·{" "}
                    {r.balance == null
                      ? "Unknown"
                      : r.balance < 0
                        ? "Deficit"
                        : r.balance > 0
                          ? "Surplus"
                          : "Balanced"}{" "}
                    {r.balance == null
                      ? ""
                      : fmt(Math.abs(r.balance) / units[unit]) + " " + unit}
                  </div>
                ))}
              </div>
              <Plot rows={monthly} fields={["balance"]} unit={unit} />
              <Plot rows={d.seasonal} fields={["balance"]} unit={unit} />
            </Panel>
            {table}
            {storage}
          </>
        );
      case 8:
      case 9:
      case 10:
        return <Options {...p} {...{ x, set, weights, saveBtn }} />;
      case 11:
        return <Simulator {...p} />;
      case 12:
        return <Manage {...p} />;
      case 13:
        return (
          <>
            <Panel title="Academic feasibility report">
              <p>
                {a.name} · {a.year} ·{" "}
                {a.updated
                  ? "Saved assessment as of " + a.updated.slice(0, 10)
                  : "Published baseline"}
              </p>
              <Button className="primary" onClick={pdf}>
                Download PDF report
              </Button>
            </Panel>
            <Panel title="Assessment files">
              <p>
                CSV water volumes use litres. Economic values use {a.currency}{" "}
                and m³.
              </p>
              <div className="actions">
                {Object.entries(exports).map(([n, r]) => (
                  <Button key={n} onClick={() => csv(n, r)}>
                    {n} CSV
                  </Button>
                ))}
                <Button
                  onClick={() =>
                    download("assessment.json", JSON.stringify(a, null, 2))
                  }
                >
                  Assessment JSON
                </Button>
              </div>
            </Panel>
            {table}
          </>
        );
      case 14:
        return (
          <>
            <Panel title="Display and assessment defaults">
              <div className="actions">
                <Button onClick={() => setDark(!dark)}>
                  {dark ? "Light" : "Dark"} mode
                </Button>
                <select
                  aria-label="Volume unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                >
                  {Object.keys(units).map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </div>
              <Fields data={prefs} set={pref} keys={["daily", "efficiency"]} />
              <div className="grid">
                {surfaces.map((n, i) => (
                  <Field
                    key={n}
                    title={n}
                    data={prefs.coefs}
                    set={(v) => pref({ ...prefs, coefs: v })}
                    k={i}
                    num
                    max={1}
                    required
                  />
                ))}
              </div>
              <Field
                data={x}
                set={set}
                k="currency"
                choices={["INR", "USD", "EUR"]}
              />
              {fields(["reportNote"])}
              <p>Currency labels do not convert prices.</p>
              {saveBtn}
            </Panel>
            <Panel title="Seasons">
              {array(
                "season",
                monthly.map((r) => r.name),
                db.seasons,
              )}
              {saveBtn}
            </Panel>
            {weights}
            <Panel title="Data controls">
              <div className="actions">
                <Button onClick={() => go(12)}>Backup and restore</Button>
                {!db.focus_village && (
                  <Button
                    onClick={() =>
                      confirm(
                        "Replace only the 2025 fictional demo and its scenarios?",
                      ) &&
                      run(async () => {
                        await api.post("/reset");
                        await load("demo-2025");
                      })
                    }
                  >
                    Reset demo
                  </Button>
                )}
              </div>
            </Panel>
          </>
        );
      case 15:
        return (
          <Panel title="Every Drop Counts. Every Decision Matters.">
            {Object.entries(db.about).map(([t, v]) => (
              <div key={t}>
                <h3>{t}</h3>
                <p>{v}</p>
              </div>
            ))}
          </Panel>
        );
    }
  }
  return (
    <form
      style={{ display: "contents" }}
      onSubmit={(e) => {
        e.preventDefault();
        if (page === 11 || db.read_only) return;
        if (page === 14) {
          localStorage.daily = prefs.daily;
          localStorage.eff = prefs.efficiency;
          localStorage.coefs = JSON.stringify(prefs.coefs);
        }
        save(x);
      }}
    >
      {db.read_only && ![11, 12, 13, 15].includes(page) ? (
        <fieldset disabled style={{ display: "contents" }}>
          {content()}
        </fieldset>
      ) : (
        content()
      )}
    </form>
  );
}
