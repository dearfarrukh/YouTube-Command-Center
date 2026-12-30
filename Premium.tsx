import { useState } from "react";
import { segmentTime, type Row } from "./analytics";
import { display, label, clock } from "./Insights";
import type { Video } from "./youtube";
import { feature } from "topojson-client";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import world from "world-atlas/countries-110m.json";
import { alpha2ToNumeric } from "i18n-iso-countries";
const colors = [
  "#8456fa",
  "#28b7ca",
  "#ff906a",
  "#578afa",
  "#ee679d",
  "#17bd89",
  "#ad8ae9",
  "#e4ae3b",
];
export function Thumb({ url }: { url?: Row[string] }) {
  return typeof url === "string" &&
    /^https:\/\/i[1-4]?\.ytimg\.com\//.test(url) ? (
    <img
      loading="lazy"
      className="cover"
      referrerPolicy="no-referrer"
      src={url}
      alt=""
    />
  ) : null;
}
export function lengthOf(duration?: string) {
  return clock(
    segmentTime({ elapsedVideoTimeRatio: 1 }, duration).segmentEndSeconds,
  );
}
export function Videos({
  zone,
  list,
  open,
}: {
  zone: string;
  list: Row[];
  open: (v: string) => void;
}) {
  const options = [
    "views",
    "watchHours",
    "netSubscribers",
    "impressions",
    "ctrPercent",
    "lifetimeViews",
    "lifetimeLikes",
    "lifetimeComments",
    "estimatedRevenue",
  ];
  const [cols, set] = useState(options.slice(0, 3).concat("lifetimeViews")),
    [page, P] = useState(0);
  const i = Math.max(0, Math.min(page, Math.ceil(list.length / 20) - 1));
  return (
    <>
      <details>
        <summary>Visible columns</summary>
        <div className="actions">
          {options.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={cols.includes(k)}
                onChange={() =>
                  set(
                    cols.includes(k)
                      ? cols.filter((x) => x !== k)
                      : [...cols, k],
                  )
                }
              />
              {label(k)}
            </label>
          ))}
        </div>
      </details>
      <div className="scroll">
        <table className="report-table">
          <thead>
            <tr>
              <th>Video</th>
              {cols.map((k) => (
                <th key={k}>{label(k)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.slice(i * 20, i * 20 + 20).map((v) => (
              <tr key={v.video}>
                <td>
                  <div className="movie">
                    <Thumb url={v.thumbnail} />
                    <div>
                      <button
                        className="link"
                        onClick={() => open(String(v.video))}
                      >
                        {v.title}
                      </button>
                      <sub>
                        {v.status} ·{" "}
                        {v.published
                          ? new Date(String(v.published)).toLocaleDateString(
                              undefined,
                              { dateStyle: "medium", timeZone: zone },
                            )
                          : "—"}{" "}
                        · {lengthOf(String(v.duration))}
                      </sub>
                      <details>
                        <summary>Details</summary>
                        <p>{v.description}</p>
                        <p>{v.tags}</p>
                        <small>
                          {v.video} · {v.uploadStatus} · Category {v.categoryId}
                        </small>
                      </details>
                    </div>
                  </div>
                </td>
                {cols.map((k) => (
                  <td key={k}>{display(v[k])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <p>No matching videos.</p>}
      {list.length > 20 && (
        <div className="actions">
          <button disabled={!i} onClick={() => P(i - 1)}>
            ← Previous
          </button>
          {i + 1} / {Math.ceil(list.length / 20)}
          <button
            disabled={(i + 1) * 20 >= list.length}
            onClick={() => P(i + 1)}
          >
            Next →
          </button>
        </div>
      )}
    </>
  );
}
const codes: Record<string, string> = {
  ADVERTISING: "YouTube advertising",
  ANNOTATION: "Annotations",
  CAMPAIGN_CARD: "Campaign cards",
  END_SCREEN: "End screens",
  EXT_URL: "External websites",
  HASHTAGS: "Hashtag pages",
  NO_LINK_EMBEDDED: "Embedded players",
  NO_LINK_OTHER: "Direct or unknown",
  NOTIFICATION: "Notifications",
  PLAYLIST: "Playlists",
  PROMOTED: "YouTube promotions",
  RELATED_VIDEO: "Suggested videos",
  SHORTS: "Shorts feed",
  SHORTS_CONTENT_LINKS: "Shorts related links",
  SOUND_PAGE: "Sound pages",
  SUBSCRIBER: "Home and subscription feeds",
  YT_CHANNEL: "Channel pages",
  YT_OTHER_PAGE: "Other YouTube pages",
  YT_SEARCH: "YouTube search",
  VIDEO_REMIXES: "Video remixes",
  WATCH_WITH: "Watch With",
};
const names = new Intl.DisplayNames("en", { type: "region" });
function country(c: string) {
  return /^[A-Z]{2}$/.test(c)
    ? Array.from(c, (x) => String.fromCodePoint(127397 + x.charCodeAt(0))).join(
        "",
      ) +
        " " +
        names.of(c)
    : c;
}
const shape = geoPath(geoNaturalEarth1().scale(148).translate([420, 211]));
const lands = (
  feature(world as any, world.objects.countries as any) as any
).features.map((f: any) => ({ id: f.id, path: shape(f) || "" }));
export function Ring({
  parts,
  total,
  caption,
}: {
  parts: number[];
  total: number;
  caption: string;
}) {
  let offset = 0;
  return (
    <div className="wheel">
      <svg viewBox="0 0 120 120">
        <circle
          cx="60"
          cy="60"
          r="50"
          fill="none"
          stroke="var(--line)"
          strokeWidth="14"
        />
        {total > 0 &&
          parts.map((v, i) => {
            const a = offset;
            offset += (100 * v) / total;
            return (
              <circle
                key={i}
                cx="60"
                cy="60"
                r="50"
                fill="none"
                pathLength="100"
                stroke={colors[i % 8]}
                strokeWidth="14"
                strokeDasharray={Math.max(0, (100 * v) / total - 0.35) + " 100"}
                strokeDashoffset={-a}
                transform="rotate(-90 60 60)"
              >
                <title>{display(v)}</title>
              </circle>
            );
          })}
      </svg>
      <b>{caption}</b>
    </div>
  );
}
export function Breakdown({
  rows,
  name,
  library,
}: {
  rows: Row[];
  name: string;
  library: Video[];
}) {
  const [metric, M] = useState("views"),
    [hit, H] = useState(0),
    [expanded, expand] = useState(false);
  const col = rows.some((r) => r[metric] != null)
    ? metric
    : rows.some((r) => r.viewerPercentage != null)
      ? "viewerPercentage"
      : "views";
  const ranked = rows
    .filter((r) => typeof r[col] === "number")
    .sort((a, b) => Number(b[col]) - Number(a[col]));
  const key = Object.keys(ranked[0] || {})[0];
  function title(r: Row) {
    const s = String(r[key]);
    if (name === "Countries") return country(s);
    if (name === "Traffic sources") return codes[s] || s.replaceAll("_", " ");
    if (name === "Suggested videos")
      return library.find((v) => v.id === s)?.title || s;
    if (name === "External")
      return s.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
    return s
      .replace(/^age/, "")
      .replaceAll("_", " ")
      .replace(/^[A-Z]+$/, (s) =>
        s === "TV" ? s : s[0] + s.slice(1).toLowerCase(),
      );
  }
  if (!ranked.length) return null;
  const sum = ranked.reduce((n, r) => n + Number(r[col]), 0),
    top = ranked.slice(0, 7),
    parts = top.map((r) => Number(r[col])),
    focus = ranked[hit] || ranked[0];
  if (ranked.length > 7)
    parts.push(ranked.slice(7).reduce((n, r) => n + Number(r[col]), 0));
  const ids = new Map(
    ranked.map((r, i) => [alpha2ToNumeric(String(r.country)), i]),
  );
  return (
    <>
      <div className="actions">
        {["views", "watchHours"]
          .filter((k) => rows.some((r) => r[k] != null))
          .map((k) => (
            <button
              className={k === col ? "primary" : "outline"}
              key={k}
              onClick={() => {
                M(k);
                H(0);
              }}
            >
              {label(k)}
            </button>
          ))}
      </div>
      {name === "Countries" && (
        <svg className="atlas" viewBox="0 0 840 430">
          {lands.map(
            ({ id, path }: { id: string; path: string }, i: number) => {
              const j = ids.get(id);
              return (
                <path
                  key={i}
                  d={path}
                  fill={
                    j == null
                      ? "var(--line)"
                      : j === hit
                        ? colors[2]
                        : colors[0]
                  }
                  opacity={
                    j == null || j === hit
                      ? 1
                      : 0.3 +
                        0.7 *
                          Math.sqrt(Number(ranked[j][col]) / (parts[0] || 1))
                  }
                  onPointerEnter={() => j != null && H(j)}
                  onClick={() => j != null && H(j)}
                >
                  <title>
                    {j == null
                      ? "No mapped data"
                      : title(ranked[j]) + " · " + display(ranked[j][col])}
                  </title>
                </path>
              );
            },
          )}
        </svg>
      )}
      <div className="duo distribution">
        <div className="centered">
          {name !== "Age" && (
            <Ring
              parts={parts}
              total={sum}
              caption={
                sum ? display((100 * Number(focus[col])) / sum) + "%" : "—"
              }
            />
          )}
          <b>
            {title(focus)} · {display(focus[col])}
          </b>
          <sub>{label(col)} · Share of displayed records</sub>
        </div>
        <div className="leaders">
          {ranked.slice(0, expanded ? undefined : 7).map((r, i) => (
            <button
              key={i}
              aria-pressed={focus === r}
              onFocus={() => H(i)}
              onPointerEnter={() => H(i)}
              onClick={() => H(i)}
            >
              <i
                className="swatch"
                style={{ background: colors[Math.min(i, 7)] }}
              />
              {name === "Suggested videos" && (
                <Thumb url={library.find((v) => v.id === r[key])?.thumbnail} />
              )}
              <span>
                {title(r)}
                <i
                  style={{
                    background: colors[Math.min(i, 7)],
                    width: (100 * Number(r[col])) / (parts[0] || 1) + "%",
                  }}
                />
              </span>
              <b>{display(r[col])}</b>
            </button>
          ))}
          {ranked.length > 7 && (
            <button
              className="link"
              aria-expanded={expanded}
              onClick={() => {
                expand(!expanded);
                H(0);
              }}
            >
              {expanded
                ? "Show fewer"
                : "Show all " +
                  ranked.length +
                  " · remaining groups share gold"}
            </button>
          )}
        </div>
      </div>
      <p>
        Small groups may be withheld. Ranked rows can exclude long-tail
        activity. Shares use only returned rows.
      </p>
    </>
  );
}
export function Spark({
  rows,
  field,
  i,
}: {
  rows: Row[];
  field: string;
  i: number;
}) {
  const a = rows.slice(-60).map((r) => Number(r[field]));
  if (a.length < 2 || a.some((n) => !Number.isFinite(n))) return null;
  const low = Math.min(...a),
    range = Math.max(...a) - low || 1;
  return (
    <svg
      className="trendline"
      viewBox="0 0 180 32"
      width="100%"
      height="32"
      preserveAspectRatio="none"
    >
      <polyline
        points={a
          .map(
            (n, j) =>
              (j * 180) / (a.length - 1) +
              "," +
              (29 - ((n - low) * 25) / range),
          )
          .join(" ")}
        stroke={colors[i]}
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
        strokeWidth="2.6"
        fill="none"
      >
        <title>
          Last {a.length} reported days · {label(field)}
        </title>
      </polyline>
    </svg>
  );
}
