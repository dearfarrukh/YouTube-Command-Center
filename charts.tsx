import { useState } from "react";
import { series, colors, groups, fmt, short, date, day } from "./data";
function path(a: number[]) {
  const step = 600 / (a.length - 1);
  return a
    .map((v, i) =>
      i
        ? "C" + [(i - 0.55) * step, a[i - 1], (i - 0.45) * step, v, i * step, v]
        : "M0," + v,
    )
    .join(" ");
}
export function Spark({ i, color }: { i: number; color: string }) {
  const d = path(
    series
      .slice(0, 24)
      .map((v, j) => 95 - v * 0.84 - 12 * Math.sin(j * 1.7 + i * 2) - j * 0.7),
  );
  return (
    <svg className="spark" viewBox="0 0 600 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id={"s" + i} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".27" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + "V110H0Z"} fill={"url(#s" + i + ")"} />
      <path
        d={d}
        stroke={color}
        fill="none"
        strokeWidth="1.8"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
export function Plot({
  total,
  start,
  days,
  delta,
  ret = false,
  money = false,
}: {
  total: number;
  start: number;
  days: number;
  delta: number;
  ret?: boolean;
  money?: boolean;
}) {
  const [hover, set] = useState<number>();
  const n = ret ? 28 : Math.min(days, 28);
  const a = Array.from({ length: n }, (_, i) =>
    ret
      ? 100 - 12 * Math.log(i + 1) - i * 0.94
      : series[Math.round((i * 27) / Math.max(n - 1, 1))],
  );
  const scale = ret ? 1 : total / a.reduce((p, q) => p + q, 0);
  const b = a.map((v, i) =>
    ret
      ? v * 0.89
      : series[Math.round((i * 27) / Math.max(n - 1, 1))] *
        (0.83 + 0.16 * Math.sin(i * 1.33)),
  );
  const factor = ret
    ? 1
    : total / (1 + delta / 100) / b.reduce((p, q) => p + q, 0);
  const peak = Math.max(...a) * scale;
  const unit = 10 ** Math.floor(Math.log10(peak / 4 || 1));
  const max = ret ? 100 : Math.ceil(peak / 4 / unit) * unit * 4;
  const line = (values: number[], s: number) =>
    path(
      (n === 1 ? [...values, ...values] : values).map(
        (v) => 200 - (200 * v * s) / max,
      ),
    );
  const d = line(a, scale);
  const label = (i: number) =>
    ret
      ? Math.round((i / 27) * 100) + "%"
      : date(start + Math.floor((i * days) / n) * day);
  const val = (v: number) =>
    (money ? "$" : "") + short(Math.round(v)) + (ret ? "%" : "");
  return (
    <>
      <div className="legend">
        <i />
        {ret ? "Selected video" : "Current period"}
        <i />
        {ret ? "Channel average" : "Previous period"}
      </div>
      <div
        className="plot"
        tabIndex={0}
        aria-label="Use arrow keys to inspect the chart"
        onKeyDown={(e) => {
          if (e.key.startsWith("Arrow"))
            set(
              Math.max(
                0,
                Math.min(
                  n - 1,
                  (hover ?? 0) + (e.key === "ArrowLeft" ? -1 : 1),
                ),
              ),
            );
        }}
        onBlur={() => set(undefined)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          set(
            Math.min(
              n - 1,
              Math.max(
                0,
                Math.round(((e.clientX - r.left) / r.width) * (n - 1)),
              ),
            ),
          );
        }}
        onPointerLeave={() => set(undefined)}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="grid" key={i} style={{ top: i * 25 + "%" }}>
            <span>{val((max * (4 - i)) / 4)}</span>
          </div>
        ))}
        <svg viewBox="0 0 600 200" preserveAspectRatio="none">
          <defs>
            <linearGradient id="fill" x2="0" y2="1">
              <stop stopColor="#8054ff" stopOpacity=".26" />
              <stop offset="1" stopColor="#8054ff" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <path fill="url(#fill)" d={d + "V200H0Z"} />
          <path
            fill="none"
            stroke="#b9bfd2"
            strokeDasharray="5 5"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            d={line(b, factor)}
          />
          <path
            fill="none"
            stroke="#7448ff"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
            d={d}
          />
        </svg>
        <div className="axis">
          {Array.from({ length: Math.min(n, 6) }, (_, i) => (
            <span key={i}>
              {label(
                Math.round((i * (n - 1)) / Math.max(1, Math.min(n, 6) - 1)),
              )}
            </span>
          ))}
        </div>
        {hover != null && (
          <aside style={{ left: (hover / Math.max(1, n - 1)) * 100 + "%" }}>
            <b style={{ right: hover > n / 2 ? 4 : "auto" }}>
              {label(hover)}
              {days > 28 && !ret ? " · bin" : ""}
              <br />
              {val(a[hover] * scale)} vs {val(b[hover] * factor)}
            </b>
          </aside>
        )}
      </div>
    </>
  );
}
export function Breakdown({
  name,
  total,
  compact = false,
}: {
  name: string;
  total: number;
  compact?: boolean;
}) {
  const labels = groups[name],
    p =
      labels.length === 5
        ? [42.6, 28.4, 16.8, 7.2, 5]
        : labels.length === 3
          ? [62, 35, 3]
          : [74, 26];
  let sum = 0;
  const percent = ["Gender", "Age"].includes(name);
  return (
    <div className={compact ? "break compact" : "break"}>
      <div
        className="ring"
        style={{
          background:
            "conic-gradient(" +
            p
              .map(
                (v, i) =>
                  colors[i] +
                  " " +
                  sum +
                  "% " +
                  ((sum += v) - 0.45) +
                  "%,transparent 0 " +
                  sum +
                  "%",
              )
              .join(",") +
            ")",
        }}
      >
        <div>
          <strong>{percent ? "100%" : short(total)}</strong>
          {percent
            ? "Viewer share"
            : name === "Sharing services"
              ? "Shares"
              : name === "End screens"
                ? "Clicks"
                : "Views"}
        </div>
      </div>
      <section>
        {labels.map((s, i) => (
          <div className="item" key={s}>
            <em style={{ background: colors[i] }} />
            {s}
            <b>{p[i]}%</b>
            {!compact && !percent && (
              <span>{fmt(Math.round((total * p[i]) / 100))}</span>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
