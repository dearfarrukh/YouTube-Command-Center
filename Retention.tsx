import { useState, useEffect } from "react";
import { segmentTime, type Reader, type Period, type Row } from "./analytics";
import { clock, display } from "./Insights";
import { Thumb } from "./Premium";
import type { Video } from "./youtube";
export function Retention({
  rows,
  library,
  video,
  client,
  p,
  name,
}: {
  rows: Row[];
  library: Video[];
  video: Video;
  client: Reader;
  p: Period;
  name: string;
}) {
  const [other, O] = useState(""),
    [compare, C] = useState<Row[]>([]),
    [note, N] = useState("");
  const extra = library.find((v) => v.id === other);
  useEffect(() => {
    let ok = true;
    C([]);
    if (extra) {
      N("Loading comparison…");
      client
        .get(name, p, other)
        .then((r) => {
          if (ok) {
            C(r.rows.map((x) => segmentTime(x, extra.duration)));
            N(r.note);
          }
        })
        .catch(() => {});
    }
    return () => {
      ok = false;
    };
  }, [other, name, p.start, p.end, client]);
  const changes = rows
    .slice(1)
    .map((r, i) => ({
      time: clock(r.segmentEndSeconds),
      delta: Number(r.watchPercent) - Number(rows[i].watchPercent),
    }))
    .filter((r) => Math.abs(r.delta) >= 5)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const intro = rows.find((r) => Number(r.segmentEndSeconds) >= 30);
  return (
    <>
      <p>
        {intro && intro.watchPercent != null
          ? "30s retention · " +
            display(intro.watchPercent) +
            "% at segment end " +
            clock(intro.segmentEndSeconds)
          : "30s retention unavailable"}{" "}
        · {rows.length} segments
      </p>
      {changes.slice(0, 4).map((c, i) => (
        <span key={i} className="tag">
          {c.time} {c.delta > 0 ? "↑" : "↓"} {display(Math.abs(c.delta))}{" "}
          pp{" "}
        </span>
      ))}
      <p>
        Markers show changes of at least five percentage points between reported
        segments. For missing data, try Lifetime and the unfiltered Retention
        tab. Recent uploads and small audiences may lack reports.
      </p>
      <label>
        Compare with{" "}
        <select
          className="native"
          value={other}
          onChange={(e) => O(e.target.value)}
        >
          <option value="">Select a second video</option>
          {library
            .filter((v) => v.id !== video.id && v.status === "Published")
            .map((v) => (
              <option key={v.id} value={v.id}>
                {v.title}
              </option>
            ))}
        </select>
      </label>
      {extra && (
        <>
          <Thumb url={extra.thumbnail} />
          <p>
            {note} · Purple {video.title} · Teal {extra.title} · Aligned by
            percentage of runtime
          </p>
          <Overlay sets={[rows, compare]} />
        </>
      )}
    </>
  );
}
function Overlay({ sets }: { sets: Row[][] }) {
  const [x, X] = useState(50);
  const curves = sets.map((a) =>
    a.filter(
      (r) =>
        typeof r.watchPercent === "number" &&
        typeof r.positionPercent === "number",
    ),
  );
  if (curves.some((a) => !a.length)) return null;
  const high = Math.max(
    100,
    ...curves.flat().map((r) => Number(r.watchPercent)),
  );
  return (
    <div className="chart3">
      <svg
        viewBox="0 0 800 180"
        preserveAspectRatio="none"
        onPointerMove={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          X(Math.round(((e.clientX - b.left) * 100) / b.width));
        }}
      >
        {curves.map((a, i) => (
          <polyline
            key={i}
            points={a
              .map(
                (r) =>
                  Number(r.positionPercent) * 8 +
                  "," +
                  (175 - (170 * Number(r.watchPercent)) / high),
              )
              .join(" ")}
            fill="none"
            stroke={i ? "#10b89e" : "var(--purple)"}
            strokeWidth="3"
          />
        ))}
        <path d={"M" + x * 8 + " 0v180"} stroke="var(--muted)" />
      </svg>
      <input
        type="range"
        aria-label="Comparison position"
        style={{ width: "100%" }}
        min="0"
        max="100"
        value={x}
        onChange={(e) => X(+e.target.value)}
      />
      <p>
        {x}% · nearest segments ·{" "}
        {curves
          .map((a) => {
            const r = a.reduce((r, b) =>
              Math.abs(Number(b.positionPercent) - x) <
              Math.abs(Number(r.positionPercent) - x)
                ? b
                : r,
            );
            return (
              clock(r.segmentEndSeconds) + " · " + display(r.watchPercent) + "%"
            );
          })
          .join(" vs ")}
      </p>
    </div>
  );
}
