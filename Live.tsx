import { useMemo, useEffect, useRef, useState } from "react";
import { Eye, Clock3, UserRoundPlus, DollarSign } from "lucide-react";
import {
  session,
  grantIssue,
  eligible,
  basic,
  money,
  gis,
  type Video,
} from "./youtube";
import { day, fmt } from "./data";
type Client = ReturnType<typeof session>;
type Identity = Awaited<ReturnType<Client["discover"]>>;
type Props = {
  page: number;
  query: string;
  go: (i: number) => void;
  exit: () => void;
  theme: string;
  setTheme: (v: string) => void;
};
const show = (x?: number | string) =>
  x == null || !Number.isFinite(+x) ? "Unavailable" : fmt(+x);
const iso = (n: number) => new Date(n).toISOString().slice(0, 10);
const scriptURL = "https://accounts.google.com/gsi/client";
function Summary({ items }: { items: Record<string, string> }) {
  return (
    <article className="stats">
      {Object.entries(items).map(([name, value]) => (
        <div key={name}>
          {name}
          <h2>{value}</h2>
        </div>
      ))}
    </article>
  );
}
export function Live(props: Props) {
  const [id, setId] = useState(""),
    [paid, setPaid] = useState(false),
    [ready, setReady] = useState(!!gis()),
    [message, msg] = useState(""),
    [busy, wait] = useState(false),
    [identity, identify] = useState<Identity>(),
    [channel, approve] = useState<Identity>(),
    [generation, reset] = useState(0);
  const api = useRef<Client | null>(null),
    attempt = useRef(0);
  function clear(reason: string, revoke = false) {
    attempt.current++;
    api.current?.stop(revoke);
    api.current = null;
    identify(undefined);
    approve(undefined);
    wait(false);
    setId("");
    setPaid(false);
    msg(reason);
    props.go(0);
    reset((n) => n + 1);
  }
  useEffect(() => {
    if (!eligible()) return;
    if (!gis()) {
      const script = document.createElement("script");
      script.src = scriptURL;
      if (location.hostname === "localhost" && !location.search)
        script.referrerPolicy = "no-referrer-when-downgrade";
      script.onload = () => setReady(!!gis());
      script.onerror = () =>
        msg("Google sign-in could not load. Check your connection and reload.");
      document.head.append(script);
    }
    const hide = () => clear("Session closed.");
    window.addEventListener("pagehide", hide);
    return () => {
      attempt.current++;
      api.current?.stop();
      window.removeEventListener("pagehide", hide);
    };
  }, []);
  useEffect(() => {
    if (!identity) return;
    const verify = () => {
      const a = api.current;
      if (a && !document.hidden)
        a.verify().catch(() => {
          if (api.current === a)
            clear("Access could not be verified. Reconnect.");
        });
    };
    const timer = setInterval(verify, 60000);
    document.addEventListener("visibilitychange", verify);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", verify);
    };
  }, [identity]);
  function connect() {
    if (!eligible() || busy || !gis()) return;
    wait(true);
    msg("Waiting for Google…");
    const key = ++attempt.current;
    const fail = (
      message = "Google authorization did not complete. No channel data loaded.",
    ) => {
      if (key === attempt.current) clear(message);
    };
    try {
      gis()!
        .initTokenClient({
          client_id: id,
          scope: [...basic, ...(paid ? [money] : [])].join(" "),
          include_granted_scopes: false,
          error_callback: ({ type }) =>
            fail(
              type === "popup_failed_to_open"
                ? "Google popup blocked. Check browser permissions."
                : "Google sign-in closed before returning authorization. No channel lookup performed.",
            ),
          callback: async (grant) => {
            if (key !== attempt.current) return;
            const issue = grantIssue(grant, paid);
            if (issue) {
              fail(issue);
              return;
            }
            msg(
              "Read-only scopes verified. Checking the authorized channel ID…",
            );
            const a = session(grant, fail);
            api.current = a;
            try {
              const found = await a.discover();
              if (key === attempt.current) {
                identify(found);
                msg("");
                wait(false);
              }
            } catch {
              fail(
                "Channel lookup failed after authorization. No statistics loaded.",
              );
            }
          },
        })
        .requestAccessToken({ prompt: "select_account" });
    } catch {
      fail();
    }
  }
  async function confirm() {
    const a = api.current;
    if (!a || !identity) return;
    wait(true);
    try {
      const full = await a.confirm(identity.id);
      if (api.current === a) {
        approve(full);
        wait(false);
      }
    } catch {
      if (api.current === a) clear("Unable to verify the selected channel.");
    }
  }
  return (
    <div className="wrap live" key={generation}>
      <header>
        <h1>{channel ? sections[props.page] : "Connect LEVEL 3D"}</h1>
        <div className="actions">
          {(identity || busy) && (
            <button
              className="outline"
              onClick={() =>
                clear(
                  "Local session cleared. Google revocation requested.",
                  true,
                )
              }
            >
              Log out
            </button>
          )}
          <button
            className="outline"
            onClick={() => {
              clear("", true);
              props.exit();
            }}
          >
            Back to demo
          </button>
        </div>
      </header>
      {message && <article role="status">{message}</article>}
      {!identity ? (
        <article>
          <h2>Google authorization · Phase 3</h2>
          <p>
            Use the approved Google account for YouTube Command Center. Confirm
            the channel before loading any statistics. This session stays in
            memory.
          </p>
          {eligible() ? (
            <>
              <label>
                Web client ID
                <input
                  className="row"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={busy}
                  placeholder="263038842093-….apps.googleusercontent.com"
                  value={id}
                  onChange={(e) => setId(e.target.value.trim())}
                />
              </label>
              <p>Authorized JavaScript origin required · {location.origin}</p>
              <label>
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={paid}
                  onChange={(e) => setPaid(e.target.checked)}
                />{" "}
                Include read-only revenue reports
              </label>
              <p>YouTube and Analytics · Read only</p>
              <button
                className="primary"
                disabled={
                  !ready ||
                  busy ||
                  !/^263038842093-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(
                    id,
                  )
                }
                onClick={connect}
              >
                Continue with Google
              </button>
            </>
          ) : (
            <p>
              Open the app in its own tab at the approved HTTPS preview or
              http://localhost:5173.
            </p>
          )}
        </article>
      ) : !channel ? (
        <article>
          <h2>Confirm your authorized channel</h2>
          <p>
            {identity.snippet.title} · {identity.snippet.customUrl}
            <br />
            {identity.id}
          </p>
          <p>
            The ID matches the configured LEVEL 3D channel. Compare it with
            YouTube Studio. Only continue if it belongs to your LEVEL 3D
            channel.
          </p>
          <button className="primary" onClick={confirm} disabled={busy}>
            Confirm LEVEL 3D
          </button>
        </article>
      ) : (
        <Connected
          {...props}
          api={api.current!}
          channel={channel}
          paid={paid}
        />
      )}
    </div>
  );
}
function Connected({
  api,
  channel,
  paid,
  page,
  query,
  go,
  theme,
  setTheme,
}: Props & { api: Client; channel: Identity; paid: boolean }) {
  const [library, setLibrary] = useState<Video[] | null>(),
    [days, range] = useState("28"),
    [today] = useState(() => Date.parse(pacific(new Date()))),
    [from, F] = useState(iso(today - 28 * day)),
    [to, T] = useState(iso(today - day)),
    [id, V] = useState(""),
    [tab, B] = useState(""),
    [data, D] = useState<Record<string, Result>>({}),
    [studio, M] = useState<Row[]>([]),
    [files, L] = useState<FileSet[]>([]),
    [filter, H] = useState("All"),
    [sort, S] = useState("Most viewed"),
    [month, Y] = useState(iso(today).slice(0, 7)),
    [refresh, R] = useState(0),
    [busy, W] = useState(false),
    [message, N] = useState(""),
    [compare, C] = useState(""),
    [age, A] = useState(7),
    [ages, G] = useState<Row[]>([]);
  const [complete, fill] = useState<{ key: string; items: Row[] }>();
  const cancel = useRef(false);
  const client = useMemo(() => reader(api, paid), [api, paid, refresh]);
  const created = channel.snippet.publishedAt
    ? pacific(new Date(channel.snippet.publishedAt))
    : "2005-02-14";
  const p = {
    start:
      days === "custom"
        ? from
        : days === "life"
          ? created
          : iso(today - Number(days) * day),
    end: days === "custom" ? to : iso(today - day),
  };
  const valid =
    !!p.start &&
    !!p.end &&
    p.start <= p.end &&
    p.end <= iso(today - day) &&
    p.start >= "2005-02-14";
  const detail = page === 11,
    ret = page === 6,
    video =
      detail || ret
        ? id
          ? library?.find((x) => x.id === id)
          : library?.find((x) => x.status === "Published") || library?.[0]
        : undefined;
  const videoId = video?.id || "";
  const options = detail
    ? [
        "Daily",
        ...singleVideo,
        ...analytics.slice(2),
        ...audience,
        ...traffic,
        ...financial,
        "Concurrent viewers",
        "Comparisons",
      ].filter((x, i, a) => !channelOnly.includes(x) && a.indexOf(x) === i)
    : page === 2
      ? [...analytics, "Comparisons"]
      : page === 3
        ? audience
        : page === 4
          ? ["Subscriber growth", "Subscription status", "Videos"]
          : page === 5
            ? traffic
            : page === 6
              ? singleVideo
              : page === 8
                ? financial
                : [];
  const active = options.includes(tab) ? tab : options[0] || "";
  const key = JSON.stringify([p.start, p.end, videoId, refresh]);
  const current = (name: string) => data[key + name];
  const scopeManual = studio.filter(
    (r) => r.start === p.start && r.end === p.end,
  );
  const overview = ![7, 9, 10].includes(page) && !ret;
  useEffect(() => {
    let ok = true;
    const playlist = channel.contentDetails?.relatedPlaylists.uploads;
    setLibrary(undefined);
    if (!playlist) {
      setLibrary(null);
      return;
    }
    api
      .library(playlist)
      .then((v) => {
        if (ok) setLibrary(v);
      })
      .catch(() => {
        if (ok) setLibrary(null);
      });
    return () => {
      ok = false;
    };
  }, [api, channel, refresh]);
  useEffect(() => {
    if (!valid || ((detail || ret) && !videoId)) return;
    let ok = true;
    const names = new Set(
      overview
        ? ["Overview", "Daily", "Revenue", "Previous", "Previous Revenue"]
        : [],
    );
    if ([0, 1].includes(page)) {
      names.add("Videos");
      names.add("Video revenue");
    }
    if (active && specs[active]) names.add(active);
    for (const name of names) {
      const prev = name.startsWith("Previous");
      client
        .get(
          name === "Previous"
            ? "Overview"
            : name === "Previous Revenue"
              ? "Revenue"
              : name,
          prev ? previous(p) : p,
          videoId,
        )
        .then((r) => {
          if (ok) D((old) => ({ ...old, [key + name]: r }));
        })
        .catch(() => {});
    }
    return () => {
      ok = false;
    };
  }, [key, client, active, page, valid]);
  useEffect(() => {
    G([]);
    C("");
  }, [videoId]);
  useEffect(() => {
    if (!busy) N("");
  }, [page]);
  function open(id: string) {
    if (!library?.some((x) => x.id === id)) return;
    V(id);
    B("Daily");
    go(11);
  }
  const get = (name: string) =>
    bulk.includes(name) ? filesFor(files, name, p, videoId) : current(name);
  const rows = (name: string) => get(name)?.rows || [];
  const info = filesFor(files, bulk[0], p, videoId),
    impressions = reach(info.rows);
  const m = derived({ ...rows("Overview")[0], ...rows("Revenue")[0] });
  const prior = derived({
    ...rows("Previous")[0],
    ...rows("Previous Revenue")[0],
  });
  const daily = rows("Daily"),
    stats = channel.statistics;
  const snapshot = {
    channelId: channel.id,
    lifetimeViews:
      stats?.viewCount != null ? Number(stats.viewCount) : undefined,
    totalSubscribers:
      stats?.hiddenSubscriberCount || stats?.subscriberCount == null
        ? undefined
        : Number(stats.subscriberCount),
    publicVideos:
      stats?.videoCount == null ? undefined : Number(stats.videoCount),
    scheduledVideos:
      library && !library.some((v) => v.status === "Unavailable")
        ? library.filter((v) => v.status === "Scheduled").length
        : undefined,
  };
  const all = useMemo(
    () =>
      master(
        library || [],
        rows("Videos"),
        rows("Video revenue"),
        byVideo(filesFor(files, bulk[0], p).rows),
      ),
    [library, current("Videos"), current("Video revenue"), files, key],
  );
  const fullRank = complete?.key === key;
  async function completeRank() {
    W(true);
    cancel.current = false;
    const improved: Row[] = [];
    try {
      for (const row of all) {
        ensure();
        if (
          row.views == null &&
          row.status !== "Scheduled" &&
          row.status !== "Unavailable"
        ) {
          N(
            "Checking video " +
              (improved.length + 1) +
              " of " +
              all.length +
              "…",
          );
          const r = await client.get("Overview", p, String(row.video));
          improved.push({ ...row, ...r.rows[0] });
        } else improved.push(row);
      }
      ensure();
      fill({ key, items: improved });
      N(
        "Inventory checked · " +
          improved.filter((r) => r.views == null).length +
          " videos have no reported views for this window.",
      );
    } catch {
      N("Inventory check stopped.");
    } finally {
      W(false);
    }
  }
  const list = (fullRank ? complete.items : all)
    .filter(
      (x) =>
        (page === 0 || filter === "All" || x.status === filter) &&
        [x.title, x.video, x.tags].some((s) =>
          String(s ?? "")
            .toLowerCase()
            .includes(query.toLowerCase()),
        ),
    )
    .sort((a, b) => {
      if (page === 0) return Number(b.views ?? -1) - Number(a.views ?? -1);
      if (sort === "Newest")
        return String(b.published || "").localeCompare(
          String(a.published || ""),
        );
      if (sort === "Title")
        return String(a.title).localeCompare(String(b.title));
      const k = sort === "Lifetime views" ? "lifetimeViews" : "views";
      return a[k] == null
        ? b[k] == null
          ? 0
          : 1
        : b[k] == null
          ? -1
          : (sort === "Least viewed" ? 1 : -1) * (Number(a[k]) - Number(b[k]));
    });
  const coverage = Object.entries(data)
    .filter(([name]) => name.startsWith(key))
    .map(([name, r]) => ({
      report: name.slice(key.length),
      status: r.note,
      count: r.rows.length,
    }));
  const dates = (
    <header>
      <div>
        <h2>
          {p.start} – {p.end}
        </h2>
        <sub>Pacific time · LEVEL 3D · Read only</sub>
      </div>
      <div className="actions">
        <select
          className="native"
          aria-label="Date range"
          value={days}
          onChange={(e) => range(e.target.value)}
        >
          {[7, 28, 90, 365].map((n) => (
            <option key={n} value={n}>
              Last {n} days
            </option>
          ))}
          <option value="life">Lifetime</option>
          <option value="custom">Custom dates</option>
        </select>
        {days === "custom" && (
          <>
            <input
              type="date"
              aria-label="Start"
              value={from}
              min="2005-02-14"
              max={to}
              onChange={(e) => F(e.target.value)}
            />
            <input
              type="date"
              aria-label="End"
              value={to}
              min={from}
              max={iso(today - day)}
              onChange={(e) => T(e.target.value)}
            />
          </>
        )}
        <button
          disabled={busy}
          className="outline"
          onClick={() => {
            D({});
            R((x) => x + 1);
          }}
        >
          Refresh reports
        </button>
        {page !== 9 && !detail && (
          <button className="primary" onClick={() => go(9)}>
            Reports
          </button>
        )}
      </div>
    </header>
  );
  function ensure() {
    api.check();
    if (cancel.current) throw Error();
  }
  async function download(mode: string) {
    if (busy) return;
    cancel.current = false;
    W(true);
    N("Preparing report…");
    try {
      const sheets = await assemble({
        reader: client,
        period: p,
        items: library || undefined,
        paid,
        selected: detail ? video : undefined,
        snapshot,
        files,
        studio: scopeManual,
        check: ensure,
        progress: N,
        mode,
      });
      ensure();
      exportFile(
        sheets,
        mode,
        "LEVEL-3D-" + (detail ? "video-" : "") + p.start + "-" + p.end,
      );
      N(
        "Download prepared · " +
          sheets["Missing video data"].length +
          " unavailable video reports. Review Data Coverage for other limitations.",
      );
    } catch {
      N(
        cancel.current
          ? "Export cancelled."
          : "Could not finish this export. Check access or reduce the date range.",
      );
    } finally {
      W(false);
    }
  }
  const exports = (
    <article>
      <h2>
        {detail ? "Individual video report" : "Complete Channel Analysis"}
      </h2>
      <p>
        Private downloads ·{" "}
        {detail
          ? "selected video"
          : (library?.length ?? "—") + " inventory entries"}{" "}
        · {p.start} – {p.end}. Includes available reports and coverage notes.
        Retention requires one request per eligible video. Large libraries can
        take several minutes.
      </p>
      <div className="actions">
        {[
          ["xlsx", "Excel workbook"],
          ["zip", "CSV bundle"],
          ["docx", "Word summary"],
          ["csv", detail ? "Video CSV" : "Video Master List"],
        ].map(([mode, text], i) => (
          <button
            key={mode}
            className={i ? "outline" : "primary"}
            disabled={
              busy || library === undefined || (!library && mode === "csv")
            }
            onClick={() => download(mode)}
          >
            {text}
          </button>
        ))}
      </div>
      {!library && (
        <p>
          {library === null
            ? "Inventory unavailable. Channel exports will have limited video coverage."
            : "Waiting for inventory…"}
        </p>
      )}
    </article>
  );
  const inventory = (
    <article>
      <header>
        <h2>
          {page === 0 ? "Video performance" : "All Videos"} · {list.length}
        </h2>
        {page === 0 ? (
          <button
            className="link"
            onClick={() => {
              H("All");
              S("Most viewed");
              go(1);
            }}
          >
            View all →
          </button>
        ) : (
          <div className="actions">
            <select
              className="native"
              aria-label="Visibility"
              value={filter}
              onChange={(e) => H(e.target.value)}
            >
              {[
                "All",
                "Published",
                "Scheduled",
                "private",
                "unlisted",
                "Unavailable",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select
              className="native"
              aria-label="Sort"
              value={sort}
              onChange={(e) => S(e.target.value)}
            >
              {[
                "Most viewed",
                "Least viewed",
                "Newest",
                "Title",
                "Lifetime views",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
        )}
      </header>
      <p>
        {library === undefined
          ? "Loading all available pages…"
          : library === null
            ? "Inventory unavailable. Check browser support for Google batch requests."
            : "Click a title for detailed analytics. Ranked reports cover up to 200 videos. Unranked videos may have activity. Exports query missing entries separately."}
      </p>
      {page === 1 && library && (
        <div className="actions">
          <button
            className="outline"
            disabled={busy || fullRank || !current("Videos")}
            onClick={completeRank}
          >
            {fullRank ? "Inventory checked" : "Check unranked videos"}
          </button>
          <sub>
            One additional query per missing video. Use Least viewed to see the
            lowest reported counts.
          </sub>
        </div>
      )}
      {library && (
        <Table
          key={filter + sort + query}
          rows={
            page === 0
              ? list
                  .slice(0, 5)
                  .map((r) => ({
                    title: r.title,
                    views: r.views,
                    watchHours: r.watchHours,
                    netSubscribers: r.netSubscribers,
                    lifetimeViews: r.lifetimeViews,
                    video: r.video,
                  }))
              : list
          }
          open={open}
          order={[
            "title",
            "status",
            "views",
            "watchHours",
            "netSubscribers",
            "impressions",
            "ctrPercent",
            "lifetimeViews",
            "published",
            "duration",
            "video",
          ]}
        />
      )}
    </article>
  );
  const changes = comparisons(m, prior);
  const cards = (
    <div className="cards">
      {["views", "watchHours", "netSubscribers", "estimatedRevenue"].map(
        (k, i) => {
          const Icon = [Eye, Clock3, UserRoundPlus, DollarSign][i],
            delta = changes.find((x) => x.metric === k)?.percentChange;
          return (
            <article key={k} className="card">
              <div>
                <Icon />
                {label(k)}
              </div>
              <strong>
                {i === 3 && !paid
                  ? "Not requested"
                  : !current(i === 3 ? "Revenue" : "Overview")
                    ? "…"
                    : display(m[k])}
              </strong>
              <sub>
                {delta == null
                  ? "Comparison unavailable"
                  : (delta > 0 ? "+" : "") + display(delta) + "% vs prior"}
              </sub>
            </article>
          );
        },
      )}
    </div>
  );
  const reachPanel = (
    <article>
      <header>
        <h2>Thumbnail reach</h2>
        <button className="link" onClick={() => go(9)}>
          Reporting files →
        </button>
      </header>
      <p>{info.note}</p>
      <div className="stats">
        <div>
          Impressions<h2>{display(impressions.impressions)}</h2>
        </div>
        <div>
          Weighted CTR
          <h2>
            {impressions.ctrPercent == null
              ? "—"
              : display(impressions.ctrPercent) + "%"}
          </h2>
        </div>
      </div>
    </article>
  );
  const overviewPanel = (
    <>
      <div className="source-note">
        YouTube Analytics · Delayed · Latest daily row{" "}
        {daily.at(-1)?.day || "—"} · {current("Overview")?.note || "Loading…"}
      </div>
      {cards}
      <Summary
        items={{
          "Subscribers gained": show(m.subscribersGained),
          "Subscribers lost": show(m.subscribersLost),
          "Avg. duration (sec)": show(m.averageViewDuration),
          "Avg. viewed (%)": show(m.averageViewPercentage),
        }}
      />
      {page !== 0 && (
        <Summary
          items={Object.fromEntries(
            [
              "engagedViews",
              "likes",
              "comments",
              "shares",
              "videosAddedToPlaylists",
              "videosRemovedFromPlaylists",
              "redViews",
              "estimatedRedMinutesWatched",
            ].map((k) => [label(k), show(m[k])]),
          )}
        />
      )}
    </>
  );
  const selectVideo = (
    <select
      className="native"
      aria-label="Select video"
      value={videoId}
      onChange={(e) => V(e.target.value)}
    >
      {library?.map((v) => (
        <option key={v.id} value={v.id}>
          {v.title}
        </option>
      ))}
    </select>
  );
  const retentionMode = active.toLowerCase().includes("retention");
  const chartRows: Row[] = retentionMode
    ? rows(active).map((r) => segmentTime(r, video?.duration))
    : active === "Subscriber growth"
      ? daily.map(
          ({ day, netSubscribers, subscribersGained, subscribersLost }) => ({
            day,
            netSubscribers,
            subscribersGained,
            subscribersLost,
          }),
        )
      : active === "Comparisons"
        ? changes
        : rows(active);
  const selectedReport =
    active === "Subscriber growth" || active === "Comparisons"
      ? get("Daily")
      : get(active);
  const titles = new Map(library?.map((v) => [v.id, v.title]));
  const visibleRows =
    active === "Videos" || active === "Video revenue"
      ? chartRows.map((r) => ({
          title: titles.get(String(r.video)) || r.video,
          ...r,
        }))
      : chartRows;
  const quick = detail
    ? [
        "Daily",
        "Retention",
        "Countries",
        "Demographics",
        "Devices",
        "Traffic sources",
        "Revenue",
        "Comparisons",
      ]
    : options.slice(0, 8);
  const reportPanel = (
    <article>
      <header>
        <h2>{active} report</h2>
        {options.length > 8 && (
          <label className="actions">
            All breakdowns
            <select
              className="native"
              aria-label="All breakdowns"
              value={active}
              onChange={(e) => B(e.target.value)}
            >
              {options.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        )}
      </header>
      <div className="tabs">
        {quick.map((k) => (
          <button
            key={k}
            className={k === active ? "active" : ""}
            onClick={() => B(k)}
          >
            {k}
          </button>
        ))}
      </div>
      <p>
        {active === "Comparisons"
          ? "Previous requested window · " +
            previous(p).start +
            " – " +
            previous(p).end
          : selectedReport?.note || "Loading report…"}
      </p>
      {retentionMode && (
        <p>
          Position and watch percentage are derived from YouTube segment ratios.
          Replays can push watch percentage above 100%. Relative performance
          compares videos of similar length.
        </p>
      )}
      {active === "Demographics" && (
        <p>Percentage of reported viewers. Google may withhold small groups.</p>
      )}
      {["Daily", "Subscriber growth", "Daily revenue", ...singleVideo].includes(
        active,
      ) && (
        <Chart
          key={active + key}
          rows={chartRows}
          metric={
            retentionMode
              ? "watchPercent"
              : active === "Subscriber growth"
                ? "netSubscribers"
                : "views"
          }
          timeline={["Daily", "Subscriber growth", "Daily revenue"].includes(
            active,
          )}
        />
      )}
      {![
        "Daily",
        "Subscriber growth",
        "Daily revenue",
        ...singleVideo,
        "Comparisons",
      ].includes(active) && <Bars rows={visibleRows} />}
      {selectedReport && (
        <Table
          key={active + key}
          rows={visibleRows}
          open={
            active.includes("ideo") && active !== "Suggested videos"
              ? open
              : undefined
          }
          order={[
            "title",
            "positionPercent",
            "segmentEndSeconds",
            "watchPercent",
            "relativeRetentionPerformance",
            "day",
          ]}
        />
      )}
    </article>
  );
  const availability = (
    <article>
      <details>
        <summary>Data coverage and definitions</summary>
        <p>
          — means unavailable, unrequested, delayed or withheld. It never means
          zero. Periods end yesterday or earlier. Daily rows and previous
          windows may be incomplete. Some analytics start later than channel
          creation. Missing dates are excluded from totals. Weekly totals start
          Monday. Watch hours use minutes ÷ 60. Net subscribers equal gains
          minus losses. These are derived values. Channel totals are snapshots
          at sign-in.
        </p>
        <p>
          Lifetime starts at channel creation where available. Older history may
          be missing. Ranked detail is limited by YouTube. Audience rows may
          omit small groups. Video subscription counts cover attributed actions
          only.
        </p>
        <Table
          rows={[
            ...coverage,
            ...bulk.map((report) => ({
              report,
              status: get(report)?.note,
              count: rows(report).length,
            })),
          ]}
        />
      </details>
    </article>
  );
  const manual = (
    <article>
      <header>
        <h2>Studio insights · Manual</h2>
        {page !== 9 && (
          <button className="link" onClick={() => go(9)}>
            Import in Reports
          </button>
        )}
      </header>
      <p>
        Unique, returning, new, casual and regular viewers, online times,
        viewing overlap and eligible public watch hours require Studio. Values
        below are owner-supplied for the channel.
      </p>
      {!!scopeManual.length && <Table rows={scopeManual} />}
    </article>
  );
  async function compareAge() {
    if (!video || !compare) return;
    const list = [video, library?.find((v) => v.id === compare)];
    const result: Row[] = [];
    for (const v of list) {
      if (!v?.publishedAt || v.status !== "Published") continue;
      const start = pacific(new Date(v.publishedAt)),
        end = iso(Date.parse(start) + (age - 1) * day);
      const r =
        end >= iso(today)
          ? { rows: [], note: "Window incomplete" }
          : await client.get("Overview", { start, end }, v.id);
      result.push({
        title: v.title,
        start,
        end,
        coverage: r.note,
        ...r.rows[0],
      });
    }
    G(result);
  }
  const comparison = (
    <article>
      <h2>Compare publication age</h2>
      <p>
        First Pacific calendar days, including the partial publication day.
        Independent of the date selector. Recent data may be delayed.
      </p>
      <div className="actions">
        <select
          className="native"
          aria-label="Comparison video"
          value={compare}
          onChange={(e) => {
            C(e.target.value);
            G([]);
          }}
        >
          <option value="">Choose a published video</option>
          {library
            ?.filter((v) => v.id !== videoId && v.status === "Published")
            .map((v) => (
              <option key={v.id} value={v.id}>
                {v.title}
              </option>
            ))}
        </select>
        <select
          className="native"
          aria-label="Age window"
          value={age}
          onChange={(e) => {
            A(+e.target.value);
            G([]);
          }}
        >
          {[7, 28, 90].map((x) => (
            <option key={x} value={x}>
              First {x} days
            </option>
          ))}
        </select>
        <button
          className="primary"
          disabled={!compare}
          onClick={() => compareAge().catch(() => G([]))}
        >
          Compare
        </button>
      </div>
      {!!ages.length && <Table rows={ages} />}
    </article>
  );
  const scheduled = library
    ?.filter(
      (v) => v.published && pacific(new Date(v.published)).startsWith(month),
    )
    .sort((a, b) => String(a.published).localeCompare(String(b.published)));
  const calendar = (
    <article>
      <header>
        <h2>Publishing calendar · Pacific</h2>
        <input
          type="month"
          aria-label="Month"
          className="outline"
          value={month}
          onChange={(e) => Y(e.target.value)}
        />
      </header>
      <p>
        Read-only publication and scheduled dates. Private dates may represent
        the original upload.
      </p>
      {month && (
        <div className="calendar">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((x) => (
            <b key={x}>{x}</b>
          ))}
          {Array.from(
            {
              length: new Date(
                Date.UTC(+month.slice(0, 4), +month.slice(5), 0),
              ).getUTCDate(),
            },
            (_, i) => (
              <div
                key={i}
                style={{
                  gridColumn:
                    i === 0
                      ? new Date(month + "-01").getUTCDay() + 1
                      : undefined,
                }}
              >
                {i + 1}
                {scheduled
                  ?.filter(
                    (v) =>
                      Number(pacific(new Date(v.published!)).slice(-2)) ===
                      i + 1,
                  )
                  .map((v) => (
                    <button
                      key={v.id}
                      title={v.title}
                      onClick={() => open(v.id)}
                    >
                      {v.status} · {v.title}
                    </button>
                  ))}
              </div>
            ),
          )}
        </div>
      )}
      <Table
        rows={(scheduled || []).map((v) => ({
          title: v.title,
          status: v.status,
          UTC: v.published,
          video: v.id,
        }))}
        open={open}
      />
    </article>
  );
  const content = () => {
    if (page === 10)
      return (
        <article>
          <h2>Appearance</h2>
          <div className="tabs">
            {["Light", "Dark", "System"].map((x) => (
              <button
                key={x}
                className={theme === x ? "active" : ""}
                onClick={() => setTheme(x)}
              >
                {x}
              </button>
            ))}
          </div>
          <p>
            LEVEL 3D verified · Read-only YouTube and Analytics{" "}
            {paid ? "including monetary reports" : ""}. Session data and imports
            clear on logout.
          </p>
        </article>
      );
    if (page === 7) return calendar;
    if (!valid)
      return <article>Choose a valid date range ending before today.</article>;
    if (page === 9)
      return (
        <>
          {exports}
          <Imports
            api={api}
            p={p}
            files={files}
            setFiles={L}
            studio={studio}
            setStudio={M}
          />
          {manual}
        </>
      );
    if (page === 1)
      return (
        <>
          {inventory}
          {exports}
        </>
      );
    if ((detail || ret) && !video)
      return (
        <article>
          {library === undefined
            ? "Loading inventory…"
            : "No accessible videos for this selection. Return to All Videos to select another."}
        </article>
      );
    if (page === 0)
      return (
        <>
          <Summary
            items={{
              "Total subscribers · rounded": stats?.hiddenSubscriberCount
                ? "Hidden"
                : show(snapshot.totalSubscribers),
              "Lifetime views": show(snapshot.lifetimeViews),
              "Published videos": show(snapshot.publicVideos),
              "Scheduled · derived": show(snapshot.scheduledVideos),
            }}
          />
          {overviewPanel}
          <article>
            <header>
              <h2>Performance</h2>
              <sub>{daily.length} daily rows returned</sub>
            </header>
            {daily.length ? (
              <Chart rows={daily} timeline />
            ) : (
              <p>{current("Daily")?.note || "Loading activity…"}</p>
            )}
          </article>
          {reachPanel}
          {inventory}
        </>
      );
    return (
      <>
        {(detail || ret) && (
          <header>
            <button className="link" onClick={() => go(1)}>
              ← All Videos
            </button>
            {selectVideo}
          </header>
        )}
        {detail && video && (
          <article>
            <h2>{video.title}</h2>
            <p>
              {video.status} · {video.published} · {video.duration} · {video.id}
            </p>
            <details>
              <summary>Video metadata</summary>
              <p>{video.description}</p>
              <p>{video.tags}</p>
              <Table
                rows={[
                  {
                    video: video.id,
                    lifetimeViews: video.views,
                    lifetimeLikes: video.likes,
                    lifetimeComments: video.comments,
                    privacy: video.privacy,
                    uploadStatus: video.uploadStatus,
                    categoryId: video.categoryId,
                    playlistAdded: video.uploadedToPlaylist,
                    url: video.url,
                    thumbnail: video.thumbnail,
                  },
                ]}
              />
            </details>
          </article>
        )}
        {overview && overviewPanel}
        {page === 4 && (
          <article>
            Total subscribers ·{" "}
            {stats?.hiddenSubscriberCount
              ? "Hidden"
              : show(snapshot.totalSubscribers)}{" "}
            at sign-in
          </article>
        )}
        {page === 8 && (
          <>
            <Summary
              items={{
                "Estimated USD": show(m.estimatedRevenue),
                "Derived USD per 1K views": show(m.revenuePer1000ViewsUSD),
                "CPM · USD": show(m.cpm),
                "Monetized playbacks": show(m.monetizedPlaybacks),
              }}
            />
            <article>
              {paid
                ? "Estimates may change. Derived revenue per thousand total views uses the requested period. It can differ from Studio, especially for Shorts."
                : "Revenue was not requested. Monetary reports require opt-in at sign-in."}{" "}
              Ordinary watch hours do not measure YPP eligibility.
            </article>
          </>
        )}
        {(page === 2 || detail) && reachPanel}
        {reportPanel}
        {(page === 3 || page === 8) && manual}
        {detail && video?.status === "Published" && comparison}
        {detail && exports}
      </>
    );
  };
  return (
    <>
      {![7, 10].includes(page) && dates}
      {(busy || message) && (
        <article role="status">
          {message}
          {busy && (
            <button onClick={() => (cancel.current = true)}>Cancel</button>
          )}
        </article>
      )}
      {content()}
      {valid && ![7, 10].includes(page) && availability}
    </>
  );
}
import {
  channelOnly,
  singleVideo,
  segmentTime,
  analytics,
  audience,
  traffic,
  bulk,
  financial,
  specs,
  reader,
  previous,
  comparisons,
  pacific,
  derived,
  master,
  type Result,
  type Row,
} from "./analytics";
import { byVideo, filesFor, reach, type FileSet } from "./bulk";
import { Table, Chart, display, label } from "./Insights";
import { Imports } from "./Reports";
import { assemble } from "./assemble";
import { exportFile } from "./exports";
const sections = [
  "Dashboard",
  "All Videos",
  "Analytics",
  "Audience",
  "Subscribers",
  "Traffic Sources",
  "Video Retention",
  "Publishing Calendar",
  "Monetization",
  "Reports",
  "Settings",
  "Video analysis",
];
function Bars({ rows }: { rows: Row[] }) {
  const col = [
    "views",
    "viewerPercentage",
    "shares",
    "playlistViews",
    "estimatedRevenue",
    "grossRevenue",
    "watch_time_minutes",
  ].find((k) => typeof rows[0]?.[k] === "number");
  const first = Object.keys(rows[0] || {})[0];
  if (!col || first === col) return null;
  const top = rows
    .slice()
    .sort((a, b) => Number(b[col]) - Number(a[col]))
    .slice(0, 5);
  const max = Number(top[0][col]);
  return (
    <div className="rankings">
      {top.map((r, i) => (
        <div key={i}>
          <header>
            <span>{r[first]}</span>
            <b>
              {label(col)} · {display(r[col])}
            </b>
          </header>
          <div>
            <i
              style={{
                width:
                  (max > 0 ? (Math.max(0, Number(r[col])) / max) * 100 : 0) +
                  "%",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
