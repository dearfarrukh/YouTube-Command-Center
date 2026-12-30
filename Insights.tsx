import { useState } from "react";
import { numeric, periods, type Row } from "./analytics";
import { fmt } from "./data";
export function clock(x: Row[string]) {
  if (x == null || !Number.isFinite(+x)) return "—";
  const n = Math.round(+x);
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}
export const label = (key: string) =>
  (
    ({
      day: "Date",
      video: "Video ID",
      insightTrafficSourceType: "Source",
      insightTrafficSourceDetail: "Referrer",
      averageViewDuration: "Avg. duration",
      redViews: "YouTube Premium views",
      estimatedRedMinutesWatched: "YouTube Premium minutes",
      estimatedRedPartnerRevenue: "YouTube Premium revenue",
      segmentEndSeconds: "Segment end",
      averageViewPercentage: "Avg. viewed (%)",
      viewerPercentage: "Viewer share (%)",
      ctrPercent: "Thumbnail CTR (%)",
      watchPercent: "Watch (%)",
      positionPercent: "Position (%)",
      estimatedRevenue: "Est. revenue (USD)",
      estimatedMinutesWatched: "Watch minutes",
      netSubscribers: "Net subscribers",
      watchHours: "Watch hours",
      revenuePer1000ViewsUSD: "Revenue / 1K views ($)",
    }) as Record<string, string>
  )[key] ||
  key
    .replaceAll("_", " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (x) => x.toUpperCase());
export function display(v: Row[string]) {
  if (v == null || v === "") return "—";
  if (typeof v === "string") return v;
  return v !== 0 && Math.abs(v) < 0.01 ? v.toPrecision(3) : fmt(v);
}
export function Table({
  rows,
  open,
  order = [],
}: {
  rows: Row[];
  open?: (id: string) => void;
  order?: string[];
}) {
  const [sort, S] = useState(""),
    [asc, A] = useState(false),
    [page, P] = useState(0),
    [q, Q] = useState("");
  if (!rows.length) return <p>No rows available for this selection.</p>;
  const keys = new Set<string>();
  for (const row of rows) for (const k in row) if (row[k] != null) keys.add(k);
  const cols = [...new Set([...order.filter((k) => keys.has(k)), ...keys])];
  const list = rows.filter(
    (r) =>
      !q ||
      Object.values(r).some((x) =>
        String(x ?? "")
          .toLowerCase()
          .includes(q.toLowerCase()),
      ),
  );
  if (sort)
    list.sort((a, b) => {
      const x = a[sort],
        y = b[sort];
      return x == null
        ? y == null
          ? 0
          : 1
        : y == null
          ? -1
          : (asc ? 1 : -1) *
            (typeof x === "number" && typeof y === "number"
              ? x - y
              : String(x).localeCompare(String(y)));
    });
  const last = Math.max(0, Math.ceil(list.length / 30) - 1),
    i = Math.min(last, page);
  return (
    <>
      {rows.length > 10 && (
        <div className="actions">
          <input
            className="outline"
            type="search"
            placeholder="Filter rows…"
            aria-label="Filter rows"
            value={q}
            onChange={(e) => {
              Q(e.target.value);
              P(0);
            }}
          />
          {list.length} rows
        </div>
      )}
      <div className="scroll">
        <table className="report-table">
          <thead>
            <tr>
              {cols.map((k) => (
                <th key={k}>
                  <button
                    onClick={() => {
                      S(k);
                      A(k === sort ? !asc : false);
                      P(0);
                    }}
                  >
                    {label(k)} {k === sort ? (asc ? "↑" : "↓") : "↕"}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.slice(i * 30, i * 30 + 30).map((r, j) => (
              <tr key={j}>
                {cols.map((k, c) => (
                  <td key={k}>
                    {open && r.video && c === 0 ? (
                      <button
                        className="link"
                        onClick={() => open(String(r.video))}
                      >
                        {display(r[k])}
                      </button>
                    ) : ["averageViewDuration", "segmentEndSeconds"].includes(
                        k,
                      ) ? (
                      clock(r[k])
                    ) : (
                      display(r[k])
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {last > 0 && (
        <div className="actions pager">
          <button disabled={!i} onClick={() => P(i - 1)}>
            ← Previous
          </button>
          {i + 1} / {last + 1}
          <button disabled={i >= last} onClick={() => P(i + 1)}>
            Next →
          </button>
        </div>
      )}
    </>
  );
}
export function Chart({
  rows,
  metric = "views",
  timeline = false,
}: {
  rows: Row[];
  metric?: string;
  timeline?: boolean;
}) {
  const [unit, U] = useState("Daily"),
    [key, K] = useState(metric),
    [point, H] = useState<number>();
  const [hide, Z] = useState(false);
  const raw = timeline ? periods(rows, unit) : rows;
  let sum = 0;
  const grouped =
    metric === "netSubscribers"
      ? raw.map((r): Row => ({
          ...r,
          cumulativeNet:
            typeof r.netSubscribers === "number"
              ? (sum += r.netSubscribers)
              : undefined,
        }))
      : raw;

  const cols = Array.from(
    new Set(
      grouped.flatMap((x) =>
        Object.keys(x).filter(
          (k) =>
            numeric(x[k]) != null &&
            ![
              "positionPercent",
              "elapsedVideoTimeRatio",
              "reportedDays",
            ].includes(k),
        ),
      ),
    ),
  );
  const field = cols.includes(key) ? key : cols[0];
  if (!field) return null;
  const data = hide ? grouped.filter((r) => r[field] !== 0) : grouped;
  const format = ["averageViewDuration", "segmentEndSeconds"].includes(field)
    ? clock
    : display;
  const values = data.map((r) => numeric(r[field]));
  let min = 0,
    max = 0;
  for (const n of values)
    if (n != null) {
      min = Math.min(min, n);
      max = Math.max(max, n);
    }
  const height = max - min || 1;
  const x = (i: number) => (i * 800) / Math.max(1, data.length - 1),
    y = (n: number) => 8 + ((max - n) * 156) / height;
  const title = (r: Row) =>
    String(
      (r.segmentEndSeconds != null ? clock(r.segmentEndSeconds) : r.day) ??
        (r.positionPercent != null
          ? display(r.positionPercent) + "%"
          : Object.values(r)[0]),
    );
  let line = "",
    prev = false;
  values.forEach((v, i) => {
    if (v == null) {
      prev = false;
      return;
    }
    const gap =
      timeline &&
      unit === "Daily" &&
      i > 0 &&
      Date.parse(String(data[i].day)) - Date.parse(String(data[i - 1].day)) >
        86400000;
    line += (prev && !gap ? "L" : "M") + x(i) + "," + y(v) + " ";
    prev = true;
  });
  const selected = Math.min(point ?? data.length - 1, data.length - 1);
  return (
    <div className="chart3">
      <header>
        <select
          className="native"
          aria-label="Chart metric"
          value={field}
          onChange={(e) => K(e.target.value)}
        >
          {cols.map((k) => (
            <option value={k} key={k}>
              {label(k)}
            </option>
          ))}
        </select>
        {timeline && (
          <select
            aria-label="Interval"
            className="native"
            value={unit}
            onChange={(e) => {
              U(e.target.value);
              H(undefined);
            }}
          >
            {["Daily", "Weekly", "Monthly", "Annual"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
      </header>
      {timeline && (
        <label>
          <input
            type="checkbox"
            checked={hide}
            onChange={() => {
              Z(!hide);
              H(undefined);
            }}
          />{" "}
          Hide zero periods
        </label>
      )}
      {field === "cumulativeNet" && (
        <p>
          Reconstructed net change from reported dates only. Starting balance
          excluded.
        </p>
      )}
      {!data.length ? (
        <p>No active periods</p>
      ) : (
        <>
          <p>
            {title(data[selected])} ·{" "}
            <b>
              {label(field)} {format(values[selected])}
            </b>
            {unit !== "Daily" &&
              " · " + data[selected].reportedDays + " reported days"}
          </p>
          <header>
            <sub>High · {format(max)}</sub>
            <sub>Baseline · {format(min)}</sub>
          </header>
          <svg
            viewBox="0 0 800 175"
            preserveAspectRatio="none"
            role="slider"
            tabIndex={0}
            aria-label={label(field)}
            aria-valuemin={1}
            aria-valuemax={data.length}
            aria-valuenow={selected + 1}
            aria-valuetext={
              title(data[selected]) + " " + format(values[selected])
            }
            onKeyDown={(e) => {
              if (["ArrowLeft", "ArrowRight"].includes(e.key))
                H(
                  Math.min(
                    data.length - 1,
                    Math.max(0, selected + (e.key === "ArrowRight" ? 1 : -1)),
                  ),
                );
            }}
            onPointerMove={(e) => {
              const b = e.currentTarget.getBoundingClientRect();
              H(
                Math.max(
                  0,
                  Math.round(
                    ((e.clientX - b.left) / b.width) * (data.length - 1),
                  ),
                ),
              );
            }}
          >
            {[0, 1, 2, 3, 4].map((i) => (
              <path
                key={i}
                d={"M0 " + (8 + i * 39) + "H800"}
                stroke="var(--line)"
                strokeDasharray="4 4"
              />
            ))}
            <path
              d={line}
              stroke="var(--purple)"
              strokeWidth={3}
              vectorEffect="non-scaling-stroke"
              fill="none"
            />
            {data.length <= 120 &&
              values.map(
                (v, i) =>
                  v != null && (
                    <circle
                      key={i}
                      cx={x(i)}
                      cy={y(v)}
                      r={3}
                      fill="var(--purple)"
                    />
                  ),
              )}
            <path
              d={"M" + x(selected) + " 0V175"}
              stroke="var(--purple)"
              strokeDasharray="3 4"
            />
            {values[selected] != null && (
              <circle
                cx={x(selected)}
                cy={y(values[selected]!)}
                r="6"
                fill="var(--purple)"
              />
            )}
          </svg>
          <header>
            <sub>{title(data[0])}</sub>
            <sub>{title(data[data.length - 1])}</sub>
          </header>
        </>
      )}
    </div>
  );
}
