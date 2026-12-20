import React, { useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Area,
  Line,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
} from "recharts";
import { ArrowUpRight, Info } from "lucide-react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
export const colors = [
  "#118967",
  "#56bde0",
  "#f4b955",
  "#8e87df",
  "#8ace9f",
  "#ee9068",
  "#708fa3",
];
export const fmt = (v, n = 2) =>
  v == null
    ? "—"
    : typeof v === "number"
      ? v.toLocaleString("en-US", { maximumFractionDigits: n })
      : String(v);
export const units = { ML: 1e6, "m³": 1000, kL: 1000, L: 1 };
export const volumes =
  "runoff harvest demand balance surplus deficit losses supplied unmet overflow loss level".split(
    " ",
  );
export const label = (k) =>
  ({
    rain: "Rainfall",
    harvest: "Harvestable water",
    demand: "Water demand",
    share: "Share %",
    coverage: "Coverage %",
    satisfaction: "Satisfaction %",
    area: "Area (m²)",
    perM3: "Cost / m³",
    payback: "Payback (yr)",
    name: "Name / period",
  })[k] || k[0].toUpperCase() + k.slice(1);
export function Table({ rows, unit = "L", keys = Object.keys(rows[0] || {}) }) {
  return rows.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {keys.map((k) => (
              <th key={k}>
                {label(k)}{" "}
                {volumes.includes(k)
                  ? "(" + unit + ")"
                  : k === "rain"
                    ? "(mm)"
                    : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {keys.map((k) => (
                <td key={k}>
                  {fmt(
                    volumes.includes(k) && r[k] != null
                      ? r[k] / units[unit]
                      : r[k],
                    4,
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p>No records yet.</p>
  );
}
export function Panel({ title, action, children, wide = false }) {
  return (
    <section className={wide ? "wide" : ""}>
      <div className="row head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Plot({
  rows,
  fields,
  unit = "ML",
  type = "bar",
  height = 220,
}) {
  let data = rows.map((r) =>
    Object.fromEntries(
      Object.entries(r).map(([k, v]) => [
        k,
        volumes.includes(k) && v != null ? v / units[unit] : v,
      ]),
    ),
  );
  let peak = Math.max(...rows.map((r) => r.rain || 0));
  return (
    <>
      <div className="legend">
        {fields.map((k, i) => (
          <span key={k}>
            <i
              style={{
                background:
                  type === "line" || (type === "area" && i)
                    ? i
                      ? "#eb9c41"
                      : colors[0]
                    : k === "rain"
                      ? "#3098db"
                      : colors[i],
              }}
            />
            {label(k)}{" "}
            {volumes.includes(k)
              ? "(" + unit + ")"
              : k === "rain"
                ? "(mm)"
                : ""}
          </span>
        ))}
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 15, right: 8, bottom: 0, left: -15 }}
          >
            <CartesianGrid
              vertical={false}
              stroke="var(--border)"
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              dy={7}
              tick={{ fontSize: 11, fill: "var(--muted)" }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "var(--muted)" }}
              tickFormatter={(x) =>
                Intl.NumberFormat("en", { notation: "compact" }).format(x)
              }
            />
            <Tooltip
              cursor={{ fill: "#99adad18" }}
              contentStyle={{
                background: "var(--card)",
                borderRadius: 12,
                border: "1px solid var(--border)",
              }}
              formatter={(v, k) => [fmt(v, 4), label(k)]}
            />
            {fields.map((k, i) =>
              type === "line" || (type === "area" && i) ? (
                <Line
                  key={k}
                  type="monotone"
                  stroke={i ? "#eb9c41" : colors[0]}
                  strokeWidth={2.5}
                  strokeDasharray={i ? "6 4" : ""}
                  dataKey={k}
                  dot={false}
                />
              ) : type === "area" ? (
                <Area
                  key={k}
                  type="monotone"
                  dataKey={k}
                  strokeWidth={3}
                  stroke={colors[0]}
                  fill="#39ba8d30"
                />
              ) : (
                <Bar
                  key={k}
                  dataKey={k}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                  fill={colors[i]}
                >
                  {data.map((r, j) => (
                    <Cell
                      key={j}
                      fill={
                        k === "rain"
                          ? r.rain === peak
                            ? "#248bdb"
                            : "#a4dcfc"
                          : k === "balance" && r[k] < 0
                            ? "#dc6262"
                            : colors[i]
                      }
                    />
                  ))}
                </Bar>
              ),
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
export function Rain({ d, history = [] }) {
  let [mode, set] = useState("Monthly"),
    rows =
      mode === "Monthly"
        ? d.monthly
        : mode === "Seasonal"
          ? d.seasonal
          : history;
  let peak = rows
    .filter((r) => r.rain != null)
    .sort((a, b) => b.rain - a.rain)[0];
  return (
    <Panel
      title="Rainfall overview"
      action={
        <select
          aria-label="Rainfall interval"
          value={mode}
          onChange={(e) => set(e.target.value)}
        >
          <option>Monthly</option>
          <option>Seasonal</option>
          {history.length > 1 && <option>Annual</option>}
        </select>
      }
    >
      <Plot
        rows={rows}
        fields={["rain"]}
        type={mode === "Annual" ? "line" : "bar"}
      />
      {peak && (
        <div className="foot">
          Highest recorded rainfall{" "}
          <b>
            {peak.name} · {fmt(peak.rain)} mm
          </b>
        </div>
      )}
    </Panel>
  );
}
export function Coverage({ y, unit }) {
  let v = Math.min(100, y.coverage || 0);
  return (
    <Panel
      title="Demand coverage"
      action={
        <span title="Potential ÷ demand × 100. Actual supply depends on storage and timing.">
          <Info size={17} />
        </span>
      }
    >
      <div className="gauge">
        <svg viewBox="0 0 240 133">
          <path
            d="M20 117 A100 100 0 0 1 220 117"
            fill="none"
            stroke="var(--track)"
            strokeWidth="25"
            strokeLinecap="round"
          />
          {v > 0 && (
            <path
              d="M20 117 A100 100 0 0 1 220 117"
              fill="none"
              stroke="#119873"
              pathLength="100"
              strokeDasharray={v + " 100"}
              strokeWidth="25"
              strokeLinecap="round"
            />
          )}
        </svg>
        <div>
          <strong>
            {y.coverage == null ? "—" : y.coverage.toFixed(1) + "%"}
          </strong>
          <small>Potential coverage</small>
        </div>
      </div>
      {["harvest", "deficit"].map((k, i) => (
        <div key={k} className="foot">
          <span>
            <i style={{ background: i ? "#b8ceca" : "#119873" }} />
            {i ? "Remaining demand" : "Harvestable water"}
          </span>
          <b>{y[k] == null ? "—" : fmt(y[k] / units[unit]) + " " + unit}</b>
        </div>
      ))}
      <small>Annual potential may exceed usable supply.</small>
    </Panel>
  );
}
export function Donut({ rows, field = "area", suffix = "m²" }) {
  let groups = {};
  rows.forEach((r) => {
    let n = r.surface || r.name;
    groups[n] = (groups[n] || 0) + (r[field] || 0);
  });
  let data = Object.entries(groups).map(([name, value]) => ({ name, value })),
    total = data.reduce((a, r) => a + r.value, 0);
  return total ? (
    <div className="donut">
      <PieChart width={160} height={180}>
        <Pie
          data={data}
          dataKey="value"
          innerRadius={52}
          outerRadius={75}
          paddingAngle={2}
        >
          {data.map((r, i) => (
            <Cell key={i} fill={colors[i % 7]} />
          ))}
        </Pie>
        <Tooltip />
      </PieChart>
      <div>
        {data.map((r, i) => (
          <p key={i}>
            <i style={{ background: colors[i % 7] }} />
            {r.name} <b>{fmt((100 * r.value) / total, 1)}%</b>
            <small>
              {fmt(r.value)} {suffix}
            </small>
          </p>
        ))}
      </div>
    </div>
  ) : (
    <p>No measured distribution available.</p>
  );
}
export function RadarView({ rows, dims }) {
  return (
    <ResponsiveContainer width="100%" height={270}>
      <RadarChart
        data={dims.map((name) => ({
          name,
          ...Object.fromEntries(rows.map((r) => [r.name, r[name]])),
        }))}
      >
        <PolarGrid />
        <PolarAngleAxis dataKey="name" tick={{ fontSize: 11 }} />
        {rows.map((r, i) => (
          <Radar
            key={i}
            dataKey={r.name}
            stroke={colors[i]}
            fill={colors[i]}
            fillOpacity={0.12}
          />
        ))}
        <Tooltip />
      </RadarChart>
    </ResponsiveContainer>
  );
}
export function Ranking({ rows }) {
  return (
    <>
      {!rows.length && <p>Shortlist a structure to begin.</p>}
      {rows.map((r, i) => (
        <div key={i} className="rank">
          <div className="row">
            {r.name}
            <b>
              {r.score == null ? r.status : fmt(r.score, 1) + " · " + r.grade}
            </b>
          </div>
          <div className="track">
            <div style={{ width: (r.score || 0) + "%" }} />
          </div>
        </div>
      ))}
    </>
  );
}
export function VillageMap({ a }) {
  let pts = [a, ...a.sites, ...a.markers].filter(
      (x) => x.latitude != null && x.longitude != null,
    ),
    pos = (p) => [p.latitude, p.longitude];
  return (
    <Panel title="Village map">
      {pts.length ? (
        <MapContainer
          key={JSON.stringify(pts)}
          style={{ height: 300, zIndex: 0 }}
          bounds={pts.map(pos)}
          boundsOptions={{ maxZoom: 15 }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution="© OpenStreetMap contributors"
          />
          {pts.map((p, i) => (
            <CircleMarker
              key={i}
              center={pos(p)}
              radius={9}
              color={colors[(p.kind?.length || i) % 7]}
            >
              <Popup>
                {p.name} · {p.kind || p.surface} {p.notes}
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      ) : (
        <p>
          Add survey coordinates in Village Profile or Catchment Analysis to
          display locations.
        </p>
      )}
    </Panel>
  );
}
