import { useState } from "react";
import type { Profile } from "./channels";
import { type Video } from "./youtube";
import type { Row } from "./analytics";
import { Thumb } from "./Premium";
import { display } from "./Insights";
export type Sample = {
  at: number;
  views: number;
  items: Record<string, number>;
};
const hour = 3600000;
export function mergeHistory(samples: Sample[]) {
  const slots = new Map<number, Sample>();
  for (const r of samples.sort((a, b) => a.at - b.at)) {
    if (
      !Number.isSafeInteger(r.at) ||
      r.at > Date.now() ||
      !Number.isSafeInteger(r.views) ||
      r.views < 0 ||
      Object.entries(r.items).some(
        ([k, n]) =>
          !/^[-\w]{1,24}$/.test(k) || !Number.isSafeInteger(n) || n < 0,
      )
    )
      throw Error();
    if (r.at > Date.now() - 50 * hour) slots.set(Math.floor(r.at / 600000), r);
  }
  return [...slots.values()];
}
export function Now({
  profile,
  snapshot,
  library,
  open,
  updated,
  refresh,
  history,
  set,
  interval,
  zone,
}: {
  profile: Profile;
  snapshot: Row;
  library?: Video[] | null;
  open: (id: string) => void;
  updated: number;
  refresh: () => void;
  history: Sample[];
  set: (s: Sample[]) => void;
  interval: string;
  zone: string;
}) {
  const [focus, H] = useState(47),
    [note, N] = useState("");
  const videos = (library || [])
    .filter((v) => v.status === "Published")
    .sort((a, b) => String(b.published).localeCompare(String(a.published)));
  const last = history.at(-1)?.at === updated ? history.at(-1) : undefined;
  const times = Array.from(
    { length: 49 },
    (_, i) => (last?.at || updated) - (48 - i) * hour,
  );
  const anchors = times.map(
    (t) =>
      history
        .filter((r) => Math.abs(r.at - t) <= hour / 6)
        .sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t))[0],
  );
  const bars = anchors
    .slice(1)
    .map((r, i) => (r && anchors[i] ? r.views - anchors[i].views : undefined));
  const peak = Math.max(1, ...bars.map((n) => Math.abs(n || 0))),
    first = anchors[0];
  const top =
    first && last
      ? videos
          .filter((v) => first.items[v.id] != null && last.items[v.id] != null)
          .map((v) => ({ v, n: last.items[v.id] - first.items[v.id] }))
          .sort((a, b) => b.n - a.n)
          .slice(0, 3)
      : [];
  const date = (n: number) =>
    new Date(n).toLocaleString(undefined, {
      timeZone: zone,
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  return (
    <>
      <article className="headline">
        <header>
          <h2>{profile.name} · Latest totals</h2>
          <button className="outline" onClick={refresh}>
            Refresh now ↻
          </button>
        </header>
        <div className="heroGrid">
          {[
            ["Subscribers · rounded", snapshot.totalSubscribers],
            ["Lifetime views", snapshot.lifetimeViews],
            [
              "48h views · approximate change",
              first && last ? last.views - first.views : undefined,
            ],
          ].map(([title, n]) => (
            <div key={title}>
              {title}
              <strong>{display(n)}</strong>
            </div>
          ))}
        </div>
        <small>
          Updated {date(updated)} · {zone} ·{" "}
          {interval === "0"
            ? "Manual refresh"
            : "Every " + interval + " min while visible"}{" "}
          · {display(snapshot.publicVideos)} published ·{" "}
          {display(snapshot.scheduledVideos)} scheduled
        </small>
      </article>
      <div className="duo">
        <article>
          <header>
            <h2>Last 48 hours</h2>
            <sub>Counter changes</sub>
          </header>
          <p>
            {date(times[focus + 1])} ·{" "}
            {bars[focus] == null
              ? "No paired snapshots"
              : display(bars[focus]) + " net views"}
          </p>
          <div className="pulse">
            {bars.map((n, i) => (
              <button
                key={i}
                aria-label={date(times[i + 1]) + " · " + display(n)}
                title={date(times[i + 1]) + " · " + display(n)}
                onFocus={() => H(i)}
                onPointerEnter={() => H(i)}
                onClick={() => H(i)}
              >
                <i
                  style={{
                    height:
                      n == null
                        ? 0
                        : Math.max(2, (Math.abs(n) * 100) / peak) + "%",
                    background: n != null && n < 0 ? "#ff8563" : undefined,
                  }}
                />
              </button>
            ))}
          </div>
          <header>
            <sub>−48 h</sub>
            <sub>{bars.filter((n) => n != null).length} / 48 intervals</sub>
            <sub>Latest</sub>
          </header>
          <p>
            App estimates from public counter changes, including corrections.
            Studio real-time data is unavailable. Gaps need samples within 10
            minutes of both hour boundaries. No samples are collected while the
            app is closed.
          </p>
          <details>
            <summary>Keep snapshots across sessions</summary>
            <p>
              Save before logout. Reopen your own file after sign-in. Includes
              50 hours of public counters and video IDs only. Imported counters
              are unverified.
            </p>
            <button
              className="outline"
              disabled={!history.length}
              onClick={() => {
                const a = document.createElement("a");
                a.download = profile.prefix + "_counters.json";
                a.href = URL.createObjectURL(
                  new Blob([JSON.stringify({ channel: profile.id, history })]),
                );
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 30000);
              }}
            >
              Save snapshots
            </button>
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  if (f.size > 16000000) throw Error();
                  const x = JSON.parse(await f.text());
                  if (x.channel !== profile.id || !Array.isArray(x.history))
                    throw Error();
                  set(mergeHistory([...x.history, ...history]));
                  N("Imported · unverified counters included");
                } catch {
                  N("Invalid snapshot file");
                }
              }}
            />
          </details>
          <sub>{note}</sub>
          <h2>Top 3 · 48h change</h2>
          {!top.length && (
            <p>Waiting for matching video counters 48 hours apart.</p>
          )}
          {top.map(({ v, n }) => (
            <button key={v.id} className="movie" onClick={() => open(v.id)}>
              <Thumb url={v.thumbnail} />
              {v.title} · {display(n)}
            </button>
          ))}
        </article>
        <article>
          <h2>Latest releases</h2>
          <p>Public videos · lifetime activity</p>
          {videos.slice(0, 3).map((v) => (
            <button
              key={v.id}
              className="movie release"
              onClick={() => open(v.id)}
            >
              <Thumb url={v.thumbnail} />
              <span>
                <b>{v.title}</b>
                <sub>{v.published && date(Date.parse(v.published))}</sub>
                <strong>
                  {v.views != null ? display(+v.views) : "—"} views
                </strong>
                <sub>
                  {display(v.likes)} likes · {display(v.comments)} comments
                </sub>
              </span>
            </button>
          ))}
          {!videos.length && (
            <p>
              {library === undefined
                ? "Loading releases…"
                : library
                  ? "No published videos"
                  : "Inventory unavailable"}
            </p>
          )}
        </article>
      </div>
    </>
  );
}
