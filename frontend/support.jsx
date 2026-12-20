import React, { useState } from "react";
import { Field, Fields, Button, replace } from "./pages";
import { Panel, Ranking, RadarView, Plot, Table, fmt, label } from "./charts";
const info = [
  [
    "Storage",
    "Gutters route roof runoff through a filter to a tank. A compact footprint suits buildings and can reduce piped demand.",
    "Check roof material, tank support and water quality. Clean gutters and first-flush devices. Capacity limits dry-season use.",
  ],
  [
    "Recharge",
    "Filtered flow enters a small gravel pit and may infiltrate permeable soil, reducing local runoff.",
    "Test infiltration, groundwater separation and contamination risk. Remove silt to prevent clogging.",
  ],
  [
    "Recharge",
    "A long gravel channel spreads runoff across a permeable strip, slowing erosion.",
    "Survey slope, utilities and soil. Maintain filter media. Requires continuous land.",
  ],
  [
    "Recharge",
    "A filtered inlet directs water into a suitable formation on a small site, potentially supporting aquifer recovery.",
    "Require hydrogeological review and water testing. Inspect screens. Contamination may reach the aquifer.",
  ],
  [
    "Storage",
    "A field depression collects runoff for supplemental irrigation and can reduce erosion.",
    "Check farm area, seepage and embankment stability. Desilt and maintain fencing. Evaporation reduces yield.",
  ],
  [
    "Surface conservation",
    "A shared basin detains storm flow on common land and can buffer seasonal demand.",
    "Confirm ownership, drainage and access safety. Remove sediment and monitor pollution. Requires shared upkeep.",
  ],
  [
    "Surface conservation",
    "A low barrier slows channel flow and may retain sediment in an upstream reach.",
    "Obtain permissions and professional flood and foundation studies. Inspect after storms. Failure can affect downstream users.",
  ],
];
function Diagram({ i }) {
  let profiles = [
    "M10 55L50 25L90 55V65H120V95H175V45H120V65",
    "M0 55H65L80 100H130L145 55H220",
    "M0 55H25L45 78H180L195 55H220",
    "M0 55H95V112H120V55H220",
    "M0 40L45 55Q100 125 155 55H220",
    "M0 40Q110 160 220 40",
    "M0 45L130 92V25H144L160 95H220",
  ];
  return (
    <svg viewBox="0 0 220 120" height="110" aria-label={info[i][0]}>
      <rect width="220" height="120" rx="12" fill="#e4f6f4" />
      <path d="M0 55H220V120H0Z" fill="#c1d9ae" />
      <path d={profiles[i]} fill="#76c9de" stroke="#266956" strokeWidth="4" />
      {[40, 90, 140, 190].map((x) => (
        <path
          key={x}
          d={"M" + x + " 8l-5 10"}
          stroke="#328bbb"
          strokeWidth="3"
        />
      ))}
    </svg>
  );
}
export function Options({ page, x, set, db, d, saveBtn, weights, go }) {
  let rows = d.ranking,
    valid = rows.filter((r) => r.score != null),
    best = valid[0],
    dims = db.dimensions;
  let overview = (
    <>
      <div className="pair">
        <Panel title="Preliminary ranking">
          <Ranking rows={rows} />
        </Panel>
        <Panel title="Dimension scores">
          {valid.length ? (
            <RadarView rows={valid} dims={dims} />
          ) : (
            <p>
              Shortlist alternatives and complete their site checks and scores.
            </p>
          )}
        </Panel>
      </div>
      <Panel title={"Economic and feasibility matrix · " + x.currency}>
        <Table rows={rows} />
        <small>
          Lifecycle cost = capital + maintenance × life. Net savings = annual
          usable m³ × replacement price − maintenance. Payback in years requires
          positive net savings. Recharge benefits are unpriced.
        </small>
        {rows.length > 0 && (
          <Plot fields={["capital", "maintenance"]} rows={rows} />
        )}
      </Panel>
    </>
  );
  if (page === 10)
    return (
      <>
        <Panel
          title={
            best
              ? "Investigate " + best.name + " first"
              : "More evidence needed"
          }
        >
          <p>
            Annual potential {fmt(d.year.harvest)} L across {fmt(d.area)} m² ·
            Deficit {fmt(d.year.deficit)} L · Budget {fmt(x.budget)}{" "}
            {x.currency}
          </p>
          <p>
            Check soil type, groundwater depth and available land in Village
            Profile. Supply complete rainfall, catchments, costs, sources,
            scores and site checks before ranking. Critical constraints override
            scores.
          </p>
          {valid.map((r) => {
            let i = db.structures.indexOf(r.name),
              contrib = dims
                .map((k, j) => [k, (r[k] * x.weights[j]) / 100])
                .sort((a, b) => b[1] - a[1]);
            return (
              <details key={i} open={r === best}>
                <summary>
                  {r.name} · {fmt(r.score)} points · {fmt(best.score - r.score)}{" "}
                  behind leader
                </summary>
                <p>
                  {info[i][1]} {info[i][2]}
                </p>
                <p>
                  Weighted contributions, highest to lowest:{" "}
                  {contrib.map(([k, v]) => k + " " + fmt(v)).join(" · ")}
                </p>
                {x.options[i].criteria.map((c, j) => (
                  <p key={j}>
                    {c.name} · {c.score} / 100 · {c.evidence}
                  </p>
                ))}
              </details>
            );
          })}
          <small>
            Preliminary only. Verify site evidence professionally. When
            combining structures allocate each inflow once.
          </small>
        </Panel>
        {overview}
      </>
    );
  return (
    <>
      {page === 9 ? (
        <>
          {overview}
          {weights}
          <Panel title="Site screening">
            <p>
              Assess slope, drainage, infrastructure, soil, contamination risk,
              erosion, community acceptance and ownership. Enter manual ratings
              from 0 to 100 with evidence. Unknown checks block ranking. Verify
              the site, land and risk explicitly.
            </p>
            <Fields data={x} set={set} keys={["budget"]} />
            <Button onClick={() => go(8)}>Review shortlist</Button>
          </Panel>
        </>
      ) : (
        <div>{saveBtn}</div>
      )}
      <div className={page === 8 ? "pair" : ""}>
        {x.options.map((o, i) => {
          let edit = (v) => set({ ...x, options: replace(x.options, i, v) }),
            update = (k, v) => edit({ ...o, [k]: v });
          if (page === 8)
            return (
              <Panel
                key={i}
                title={db.structures[i]}
                action={
                  <Field data={o} k="selected" title="Shortlist" set={edit} />
                }
              >
                <Diagram i={i} />
                <h3>{info[i][0]}</h3>
                <p>{info[i][1]}</p>
                <p>{info[i][2]}</p>
                <small>
                  Capital estimate {fmt(o.capital)} {x.currency} · {o.source}
                </small>
              </Panel>
            );
          if (!o.selected) return null;
          return (
            <section key={i}>
              <details>
                <summary>{db.structures[i]} · Edit assessment</summary>
                <div className="grid">
                  {[
                    ["site", "Suitable", "Unsuitable"],
                    ["land", "Available", "Unavailable"],
                    ["risk", "Clear", "Critical"],
                  ].map(([k, ...rest]) => (
                    <Field
                      key={k}
                      data={o}
                      set={edit}
                      k={k}
                      choices={["Unknown", ...rest]}
                    />
                  ))}
                </div>
                <Fields
                  data={o}
                  set={edit}
                  keys={[
                    "capital",
                    "maintenance",
                    "life",
                    "usable",
                    "price",
                    "source",
                    "date",
                  ]}
                />
                {o.criteria.map((c, j) => {
                  let change = (v) =>
                    update("criteria", replace(o.criteria, j, v));
                  return (
                    <details key={j}>
                      <summary>
                        {c.dimension} · {c.name} · {fmt(c.score)}
                      </summary>
                      <Field
                        data={c}
                        set={change}
                        k="dimension"
                        choices={dims}
                      />
                      <Fields
                        data={c}
                        set={change}
                        keys={[
                          "name",
                          "score",
                          "weight",
                          "evidence",
                          "verified",
                        ]}
                      />
                      <Button
                        onClick={() =>
                          confirm("Remove criterion?") &&
                          update(
                            "criteria",
                            o.criteria.filter((_, n) => j !== n),
                          )
                        }
                      >
                        Remove criterion
                      </Button>
                    </details>
                  );
                })}
                <Button
                  onClick={() =>
                    update("criteria", [
                      ...o.criteria,
                      {
                        dimension: dims[0],
                        name: "New criterion",
                        weight: 100,
                        verified: false,
                      },
                    ])
                  }
                >
                  Add criterion
                </Button>
                {saveBtn}
              </details>
            </section>
          );
        })}
      </div>
      {saveBtn}
    </>
  );
}
export function Simulator({ a, d, api, db, save, run }) {
  let { scenarios, updated, created, ...base } = a;
  let [x, setX] = useState(base),
    [out, result] = useState(d),
    [pct, percent] = useState({ change: 20 });
  let set = (v) => {
      setX(v);
      result(null);
    },
    update = (k, v) => set({ ...x, [k]: v });
  function preset(i) {
    let f = 1 + ((i === 1 || i === 7 ? -1 : 1) * pct.change) / 100,
      v = structuredClone(base);
    if (i === 1 || i === 2)
      v.rain = v.rain.map((r) => (r == null ? null : r * f));
    if (i === 3) v.population = Math.round(v.population * f);
    if (i === 4) v.sites.forEach((s) => (s.area *= f));
    if (i === 5)
      v.sites.forEach((s) => (s.efficiency = Math.min(1, s.efficiency * f)));
    if (i === 6) v.capacity *= f;
    if (i === 7 && v.budget != null) v.budget *= f;
    set(v);
  }
  function store(v, old) {
    let n = prompt("Scenario name", old || "")?.trim();
    if (!n) return;
    let list = { ...scenarios };
    if (old) delete list[old];
    if (Object.hasOwn(list, n) && !confirm("Replace saved scenario?")) return;
    save({ ...a, scenarios: { ...list, [n]: v } });
  }
  return (
    <>
      <Panel title="What changes?">
        <p>
          Each preset starts from saved inputs. Changes remain separate from the
          baseline.
        </p>
        <Field
          data={pct}
          set={percent}
          title="Preset change (%)"
          k="change"
          num
          range
          max={100}
        />
        <div className="actions">
          {[
            "Normal rainfall",
            "Low rainfall",
            "High rainfall",
            "Population growth",
            "Catchment expansion",
            "Improved efficiency",
            "Increased storage",
            "Reduced budget",
          ].map((n, i) => (
            <Button key={n} onClick={() => preset(i)}>
              {n}
            </Button>
          ))}
        </div>
        <Fields
          data={x}
          set={set}
          keys={["population", "daily", "capacity", "budget"]}
        />
        <details>
          <summary>Rainfall and catchments</summary>
          <div className="grid">
            {d.monthly.map((r, i) => (
              <Field
                key={i}
                title={r.name}
                num
                data={x.rain}
                set={(v) => update("rain", v)}
                k={i}
              />
            ))}
          </div>
          {x.sites.map((s, i) => (
            <div key={i}>
              {s.name}
              <Fields
                data={s}
                set={(v) => update("sites", replace(x.sites, i, v))}
                keys={["area", "coefficient", "efficiency"]}
              />
            </div>
          ))}
        </details>
        <details>
          <summary>Weights and maintenance</summary>
          <div className="grid">
            {db.dimensions.map((t, i) => (
              <Field
                key={t}
                title={t}
                data={x.weights}
                set={(v) => update("weights", v)}
                num
                k={i}
              />
            ))}
            {x.options.map((o, i) => (
              <Field
                key={i}
                title={db.structures[i]}
                data={o}
                set={(v) => update("options", replace(x.options, i, v))}
                k="maintenance"
              />
            ))}
          </div>
        </details>
        <div className="actions">
          <Button
            className="primary"
            onClick={() =>
              run(async () => result((await api.post("/calculate", x)).data))
            }
          >
            Run scenario
          </Button>
          {out && !db.read_only && (
            <Button onClick={() => store(x)}>Save scenario</Button>
          )}
        </div>
      </Panel>
      {out && (
        <Panel title="Baseline vs scenario · litres and %">
          <Table
            rows={[
              "harvest",
              "demand",
              "coverage",
              "deficit",
              "supplied",
              "unmet",
              "overflow",
              "satisfaction",
            ].map((k) => {
              let b = d.year[k],
                s = out.year[k],
                change = s != null && b != null ? s - b : null;
              return {
                metric: label(k),
                baseline: b,
                scenario: s,
                change,
                "change %": b && change != null ? (change / b) * 100 : null,
              };
            })}
          />
          <h3>Baseline</h3>
          <Table rows={d.ranking} />
          <h3>Scenario</h3>
          <Table rows={out.ranking} />
        </Panel>
      )}
      <Panel title="Saved scenarios">
        {Object.entries(scenarios).map(([n, v]) => (
          <div key={n} className="actions">
            {n}
            <Button onClick={() => set(v)}>Load</Button>
            <Button onClick={() => store(v, n)}>Rename</Button>
            <Button onClick={() => store(v)}>Duplicate</Button>
            <Button
              onClick={() => {
                if (confirm("Delete scenario?")) {
                  let list = { ...scenarios };
                  delete list[n];
                  save({ ...a, scenarios: list });
                }
              }}
            >
              Delete
            </Button>
          </div>
        ))}
      </Panel>
    </>
  );
}
