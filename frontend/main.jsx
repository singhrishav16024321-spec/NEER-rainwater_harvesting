import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import "@fontsource-variable/inter";
import "./style.css";
import {
  LayoutDashboard,
  House,
  CloudRain,
  Layers,
  Waves,
  GlassWater,
  Droplets,
  Scale,
  Landmark,
  ClipboardCheck,
  Lightbulb,
  SlidersHorizontal,
  Database,
  FileText,
  Settings,
  Info,
  PanelLeft,
  MapPin,
  CalendarDays,
  Sun,
  Moon,
  ChevronDown,
  Download,
  Pencil,
  Users,
  ArrowUpRight,
  Leaf,
  Menu,
  X,
  FlaskConical,
  ChevronRight,
} from "lucide-react";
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
} from "./charts";
import { Pages, Field, Button, download } from "./pages";
const names =
  "Dashboard|Village Profile|Rainfall Analysis|Catchment Analysis|Runoff Estimation|Water Demand|Harvesting Potential|Water Balance|Structure Explorer|Feasibility Assessment|Recommendations|Scenario Simulator|Data Management|Reports|Settings|About Project".split(
    "|",
  );
const paths = names.map((n) => "/" + n.toLowerCase().replaceAll(" ", "-"));
const icons = [
  LayoutDashboard,
  House,
  CloudRain,
  Layers,
  Waves,
  GlassWater,
  Droplets,
  Scale,
  Landmark,
  ClipboardCheck,
  Lightbulb,
  SlidersHorizontal,
  Database,
  FileText,
  Settings,
  Info,
];
const groups = {
  0: "Overview",
  2: "Water analytics",
  8: "Decision support",
  12: "Management",
};
export const api = axios.create({ baseURL: "/api/v1" });
const error = (e) => {
  let v = e.response?.data?.detail;
  return Array.isArray(v)
    ? v.map((x) => x.loc.slice(1).join(" ") + " " + x.msg).join(", ")
    : v || e.message;
};
function Dashboard({ a, d, go, unit, history, pdf, db }) {
  let y = d.year,
    u = units[unit],
    peak = [...d.monthly].sort((a, b) => b.deficit - a.deficit)[0],
    top = d.ranking.find((r) => r.score != null);
  let cards = [
    [
      "Annual rainfall",
      "rain",
      CloudRain,
      "#278bce",
      "Sum of monthly readings",
    ],
    [
      "Harvesting potential",
      "harvest",
      Droplets,
      "#0d9674",
      "Sum of rainfall × area × runoff coefficient × collection efficiency",
    ],
    [
      "Water demand",
      "demand",
      GlassWater,
      "#8262d9",
      "Daily domestic and additional uses × calendar days",
    ],
    [
      "Potential deficit",
      "deficit",
      Waves,
      "#de8534",
      "Maximum of demand minus harvest and zero",
    ],
  ];
  return (
    <>
      <div className="hero">
        <div className="tagline">
          <span className="status">
            {a.village === "demo" ? (
              <>
                <FlaskConical size={14} />
                Demo data
              </>
            ) : a.verified ? (
              "Verified profile"
            ) : (
              "Unverified profile"
            )}
          </span>{" "}
          {a.year} assessment
        </div>
        <h1>Water overview</h1>
        <div className="sub">
          {[a.name, a.profile.District, a.profile.State]
            .filter(Boolean)
            .join(", ")}{" "}
          <span>·</span>{" "}
          {a.updated
            ? "Updated " +
              new Date(a.updated).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : "Published baseline"}
        </div>
        <div className="actions">
          <button className="primary" onClick={pdf}>
            <Download />
            Export report
          </button>
          <button onClick={() => go(1)}>
            <Pencil />
            {db.read_only ? "View village" : "Edit village"}
          </button>
        </div>
      </div>
      <div className="metrics">
        {cards.map(([n, k, I, c, formula], i) => (
          <button
            key={k}
            className="metric"
            style={{ "--accent": c }}
            onClick={() =>
              alert(
                formula +
                  "\n\n" +
                  d.monthly
                    .map(
                      (r) =>
                        r.name +
                        "  " +
                        fmt(r[k]) +
                        (k === "rain" ? " mm" : " L"),
                    )
                    .join("\n"),
              )
            }
            title={formula}
          >
            <div className="row">
              <span className="symbol">
                <I />
              </span>
              {n}
              <Info size={14} />
            </div>
            <div className="value">
              {y[k] == null ? "—" : fmt(y[k] / (i ? u : 1))}{" "}
              <small>{i ? unit : "mm"}</small>
            </div>
            <div className="spark" hidden={unit !== "ML" && i > 0}>
              {d.monthly.map((r) => (
                <div
                  key={r.name}
                  style={{
                    height:
                      ((r[k] || 0) /
                        Math.max(1, ...d.monthly.map((m) => m[k] || 0))) *
                        100 +
                      "%",
                  }}
                />
              ))}
            </div>
          </button>
        ))}
      </div>
      <div className="split">
        <Rain d={d} history={history} />
        <Coverage y={y} unit={unit} />
      </div>
      <div className="split">
        <Panel
          title="Availability vs demand"
          action={
            <button onClick={() => go(7)}>
              Water balance <ArrowUpRight />
            </button>
          }
        >
          <Plot
            rows={d.monthly}
            fields={["harvest", "demand"]}
            type="area"
            unit={unit}
          />
        </Panel>
        <Panel title="Catchment distribution">
          <Donut rows={d.sites} />
        </Panel>
      </div>
      <div className="pair">
        <Panel title="Village insights">
          <p>
            Population <b>{fmt(a.population)}</b> · Catchment{" "}
            <b>{fmt(d.area)} m²</b> · Runoff{" "}
            <b>{y.runoff == null ? "—" : fmt(y.runoff / u) + " " + unit}</b>
          </p>
          {y.rain > 0 && (
            <p>
              Monsoon accounts for {fmt((d.seasonal[2].rain / y.rain) * 100, 1)}
              % of annual rainfall.
            </p>
          )}
          {y.deficit != null && peak.deficit > 0 && (
            <p>
              {peak.name} has the largest monthly shortfall at{" "}
              {fmt(peak.deficit / u)} {unit}.
            </p>
          )}
          <p>
            {top
              ? top.name + " lead the preliminary comparison."
              : "Assessment incomplete. Check the feasibility inputs."}
          </p>
        </Panel>
        <Panel title="Seasonal water balance">
          <Plot
            rows={d.seasonal}
            fields={["balance"]}
            unit={unit}
            height={165}
          />
        </Panel>
        <Panel title="Feasibility ranking">
          <Ranking rows={d.ranking} />
        </Panel>
        <VillageMap a={a} />
      </div>
    </>
  );
}
function App() {
  let nav = useNavigate(),
    route = useLocation(),
    page = Math.max(0, paths.indexOf(route.pathname));
  let [db, setDb] = useState(),
    [id, setId] = useState(localStorage.neerId || "demo-2025"),
    [dark, setDark] = useState(localStorage.theme === "dark"),
    [unit, setUnit] = useState(localStorage.unit || "ML"),
    [collapsed, collapse] = useState(false),
    [mobile, open] = useState(false),
    [message, msg] = useState(""),
    [failure, fail] = useState(""),
    [computed, results] = useState({}),
    [create, creating] = useState(null);
  let go = (i) => {
    open(false);
    nav(paths[i]);
    window.scrollTo(0, 0);
  };
  const notify = (t) => {
    msg(t);
    clearTimeout(window.note);
    window.note = setTimeout(() => msg(""), 4000);
  };
  const run = async (fn) => {
    try {
      await fn();
    } catch (e) {
      alert(error(e));
    }
  };
  const select = (k) => {
    localStorage.neerId = k;
    setId(k);
  };
  async function load(k = id) {
    try {
      fail("");
      let { data } = await api.get("/villages");
      setDb(data);
      select(data.records[k] ? k : data.default_id);
    } catch (e) {
      fail(error(e));
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
    localStorage.unit = unit;
  }, [dark, unit]);
  let records = db?.records,
    a = records?.[id],
    d = computed[id];
  useEffect(() => {
    if (!records) return;
    let live = true;
    Promise.all(
      Object.entries(records).map(async ([k, v]) => [
        k,
        (await api.post("/calculate", v)).data,
      ]),
    )
      .then((rows) => {
        if (live) results(Object.fromEntries(rows));
      })
      .catch((e) => fail(error(e)));
    return () => {
      live = false;
    };
  }, [records]);
  if (failure)
    return (
      <section>
        {failure} <button onClick={() => load()}>Retry</button>
      </section>
    );
  if (!a || !d) return <div className="loading">Loading NEER…</div>;
  let years = Object.keys(records)
      .filter((k) => records[k].village === a.village)
      .sort(),
    history = years.map((k) => computed[k]?.year).filter(Boolean);
  function save(value, then) {
    return run(async () => {
      let k = value.village + "-" + value.year;
      let res = await api.put("/villages/" + k, value);
      setDb({ ...db, records: { ...records, [k]: res.data } });
      select(k);
      creating(null);
      notify("Assessment saved");
      then?.();
    });
  }
  let pdf = () => window.location.assign("/api/v1/villages/" + id + "/report");
  function newRecord(yearOnly = false) {
    creating(
      yearOnly || db.focus_village
        ? {
            ...a,
            year: a.year + 1,
            rain: Array(12).fill(null),
            rainVerified: false,
            rainSource: "",
            verified: false,
            updated: "",
            created: "",
            options: undefined,
            scenarios: {},
          }
        : {
            name: "",
            village: crypto.randomUUID(),
            year: new Date().getFullYear(),
            population: null,
            daily: Number(localStorage.daily ?? 55),
          },
    );
  }
  let props = {
    a,
    d,
    db,
    computed,
    id,
    years,
    history,
    records,
    page,
    go,
    save,
    pdf,
    newRecord,
    load,
    select,
    run,
    notify,
    unit,
    setUnit,
    dark,
    setDark,
    api,
  };
  let missing = d.monthly.filter((r) => r.rain == null).map((r) => r.name);
  return (
    <div
      className={"app " + (collapsed ? "mini " : "") + (mobile ? "open" : "")}
    >
      {mobile && <div className="overlay" onClick={() => open(false)} />}
      <aside>
        <div className="brand">
          <svg width="33" height="39" viewBox="0 0 40 46">
            <path
              fill="#119774"
              d="M20 0C16 9 1 19 2 29a18 18 0 0 0 36 0C38 18 25 9 20 0"
            />
            <path
              fill="#b9f3be"
              d="M12 36C8 20 24 24 30 14c1 16-7 22-15 22l10-13z"
            />
          </svg>
          <a className="brand-home" href="./" aria-label="NEER home">
            NEER
          </a>
          <button
            aria-label="Toggle sidebar"
            onClick={() =>
              innerWidth <= 900 ? open(false) : collapse(!collapsed)
            }
          >
            <PanelLeft />
          </button>
        </div>
        <nav>
          {names.map((n, i) => {
            let I = icons[i];
            return (
              <React.Fragment key={n}>
                {groups[i] && <h4>{groups[i]}</h4>}
                <button
                  aria-current={i === page ? "page" : undefined}
                  title={n}
                  onClick={() => go(i)}
                >
                  <I />
                  <span>{n}</span>
                </button>
              </React.Fragment>
            );
          })}
        </nav>
      </aside>
      <main>
        <header>
          <button
            className="hamburger"
            aria-label="Menu"
            onClick={() => open(true)}
          >
            <Menu />
          </button>
          <div className="crumb">
            Workspace <ChevronRight />
            <b>{names[page]}</b>
          </div>
          <div className="picker">
            <MapPin />
            {db.focus_village ? (
              <b style={{ padding: "9px 5px" }}>{a.name}</b>
            ) : (
              <select
                aria-label="Village"
                value={a.village}
                onChange={(e) =>
                  e.target.value === "+"
                    ? newRecord()
                    : select(
                        Object.keys(records).find(
                          (k) => records[k].village === e.target.value,
                        ),
                      )
                }
              >
                {[
                  ...new Map(
                    Object.values(records).map((r) => [r.village, r.name]),
                  ),
                ].map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
                <option value="+">+ New village</option>
              </select>
            )}
          </div>
          <div className="picker">
            <CalendarDays />
            <select
              aria-label="Year"
              value={id}
              onChange={(e) =>
                e.target.value === "+"
                  ? newRecord(true)
                  : select(e.target.value)
              }
            >
              {years.map((k) => (
                <option key={k} value={k}>
                  {records[k].year}
                </option>
              ))}
              {!db.read_only && <option value="+">+ Year</option>}
            </select>
          </div>
          <button
            className="theme"
            title="Switch theme"
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            title="About project"
            className="avatar"
            onClick={() => go(15)}
          >
            EV
          </button>
        </header>
        <article key={page + "-" + id + "-" + a.updated}>
          {db.read_only && (
            <div className="warning">
              Public assessment. The Hesaraghatta baseline is read-only. Explore
              the charts, run a what-if scenario or download a report.
            </div>
          )}
          {page !== 0 && (
            <div className="row head">
              <h1>{names[page]}</h1>
              <span className="status">
                {a.village === "demo"
                  ? "Fictional demo"
                  : a.verified
                    ? "Verified profile"
                    : "Unverified"}{" "}
                · {a.year}
              </span>
            </div>
          )}
          {db.focus_village &&
            [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13].includes(page) && (
              <div className="warning">
                {a.reportNote ||
                  "Verify the census vintage, rainfall source and site measurements for this assessment."}
              </div>
            )}
          {(missing.length > 0 || !a.sites.length) && page !== 1 && (
            <div className="warning">
              {missing.length > 0
                ? "Missing rainfall: " + missing.join(", ") + ". "
                : ""}
              {!a.sites.length ? "Add catchment measurements." : ""}
            </div>
          )}
          {page === 0 ? <Dashboard {...props} /> : <Pages {...props} />}
          <footer>
            NEER · Rainwater Harvesting Intelligence Platform{" "}
            {a.village === "demo" ? " · Fictional demonstration data" : ""}
          </footer>
        </article>
      </main>
      {message && <div role="status">{message}</div>}
      {create && (
        <div className="overlay modal">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (records[create.village + "-" + create.year])
                return alert("Year already exists");
              save(create, () => go(1));
            }}
          >
            <h2>
              {create.village === a.village
                ? "Add assessment year"
                : "New village"}
            </h2>
            {create.village === a.village && (
              <p>
                Copies profile, demand and catchments. Rainfall and assessments
                start blank.
              </p>
            )}
            {["name", "year", "population", "daily"].map((k) => (
              <Field key={k} data={create} set={creating} k={k} required />
            ))}
            <div className="actions">
              <button className="primary">Create assessment</button>
              <Button onClick={() => creating(null)}>Cancel</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  <HashRouter>
    <App />
  </HashRouter>,
);
