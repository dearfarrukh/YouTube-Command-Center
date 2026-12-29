import { useEffect, useRef, useState } from "react";
import { Eye, Clock3, UserRoundPlus, DollarSign } from "lucide-react";
import {
  session,
  scopesOK,
  eligible,
  basic,
  money,
  gis,
  type Video,
  type Metrics,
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
            if (!scopesOK(grant, paid)) {
              fail(
                "Authorization failed. Missing, expired or unexpected access grant.",
              );
              return;
            }
            const a = session(grant, () => {
              if (key === attempt.current)
                clear(
                  "Access expired, denied or channel mismatch. Reconnect with LEVEL 3D.",
                );
            });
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
        <h1>{channel ? "LEVEL 3D" : "Connect LEVEL 3D"}</h1>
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
          <h2>Google authorization · Phase 2 test</h2>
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
            Compare this ID with YouTube Studio. Only continue if it belongs to
            your LEVEL 3D channel.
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
    [days, range] = useState(28),
    [metrics, setMetrics] = useState<Metrics>({}),
    [daily, trend] = useState<{ day: string; views?: number }[]>(),
    [status, filter] = useState("All"),
    [sort, order] = useState("Newest"),
    [loading, setLoading] = useState(true);
  const [today] = useState(() =>
    Date.parse(
      new Intl.DateTimeFormat("sv-SE", {
        timeZone: "America/Los_Angeles",
      }).format(new Date()),
    ),
  );
  const start = iso(today - days * day),
    end = iso(today - day);
  useEffect(() => {
    let active = true;
    const playlist = channel.contentDetails?.relatedPlaylists.uploads;
    if (!playlist) {
      setLibrary(null);
      return;
    }
    api
      .library(playlist)
      .then((rows) => {
        if (active) setLibrary(rows);
      })
      .catch(() => {
        if (active) setLibrary(null);
      });
    return () => {
      active = false;
    };
  }, [api, channel]);
  useEffect(() => {
    let active = true;
    setMetrics({});
    trend(undefined);
    setLoading(true);
    const reports = [
      "views,estimatedMinutesWatched,subscribersGained,subscribersLost",
      "averageViewDuration,averageViewPercentage",
      ...(paid ? ["estimatedRevenue"] : []),
    ];
    Promise.all(
      reports.map(
        async (fields) =>
          (await api.report(start, end, fields).catch(() => []))[0],
      ),
    ).then((results) => {
      if (active) {
        setMetrics(Object.assign({}, ...results.filter(Boolean)));
        setLoading(false);
      }
    });
    api
      .report(start, end, "views", true)
      .then((rows) => {
        if (active) trend(rows);
      })
      .catch(() => {
        if (active) trend([]);
      });
    return () => {
      active = false;
    };
  }, [api, start, end, paid]);
  const s = channel.statistics,
    m = metrics;
  const net =
    m.subscribersGained != null && m.subscribersLost != null
      ? m.subscribersGained - m.subscribersLost
      : undefined;
  const list = library
    ?.filter(
      (x) =>
        (status === "All" || x.status === status) &&
        x.title.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Title"
        ? a.title.localeCompare(b.title)
        : sort === "Views"
          ? Number(b.views ?? -1) - Number(a.views ?? -1)
          : (b.published || "").localeCompare(a.published || ""),
    );
  const inventory = (
    <article>
      <header>
        <h2>All Videos · {list?.length ?? "—"}</h2>
        <div className="actions">
          {[
            [
              "Visibility",
              status,
              filter,
              [
                "All",
                "Published",
                "Scheduled",
                "private",
                "unlisted",
                "Unavailable",
              ],
            ],
            ["Sort", sort, order, ["Newest", "Views", "Title"]],
          ].map(([name, value, change, opts]) => (
            <label className="select" key={String(name)}>
              {String(value)} ▾
              <select
                aria-label={String(name)}
                value={String(value)}
                onChange={(e) =>
                  (change as (s: string) => void)(e.target.value)
                }
              >
                {(opts as string[]).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </header>
      {!list?.length ? (
        <p>
          {library === null
            ? "Video inventory unavailable."
            : library
              ? "No matches."
              : "Loading all upload pages…"}
        </p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Video</th>
                <th>Status</th>
                <th>Published / scheduled · UTC</th>
                <th>Duration · ISO</th>
                <th>Lifetime views</th>
              </tr>
            </thead>
            <tbody>
              {list.map((v) => (
                <tr key={v.id}>
                  <td
                    style={{
                      textAlign: "left",
                      whiteSpace: "normal",
                      minWidth: 180,
                    }}
                  >
                    {v.title}
                    <sub>{v.id}</sub>
                  </td>
                  <td>{v.status}</td>
                  <td>{v.published || "—"}</td>
                  <td>{v.duration || "—"}</td>
                  <td>{show(v.views)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
  if (page === 1) return inventory;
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
          Owner verified · Read-only YouTube and Analytics{" "}
          {paid ? "including monetary reports" : ""}
        </p>
      </article>
    );
  if (![0, 2, 4, 8].includes(page))
    return (
      <article>
        <h2>Unavailable in Phase 2</h2>
        <p>This report has no live integration yet.</p>
        <button className="outline" onClick={() => go(0)}>
          Dashboard
        </button>
      </article>
    );
  const peak = Math.max(1, ...(daily || []).map((x) => x.views ?? 0));
  return (
    <>
      <h2>Channel snapshot · YouTube Data API</h2>
      <Summary
        items={{
          "Total subscribers (rounded)": s?.hiddenSubscriberCount
            ? "Hidden"
            : show(s?.subscriberCount),
          "Lifetime views": show(s?.viewCount),
          "Published videos (public)": show(s?.videoCount),
          "Scheduled · derived":
            library && !library.some((v) => v.status === "Unavailable")
              ? show(library.filter((v) => v.status === "Scheduled").length)
              : "Unavailable",
        }}
      />
      <header>
        <h2>
          {start} – {end} · Pacific
        </h2>
        <label className="select">
          Last {days} days ▾
          <select
            aria-label="Date range"
            value={days}
            onChange={(e) => range(+e.target.value)}
          >
            {[7, 28, 90, 365].map((n) => (
              <option key={n} value={n}>
                Last {n} days
              </option>
            ))}
          </select>
        </label>
      </header>
      <div>
        Analytics API ·{" "}
        {loading ? "Loading…" : "Delayed, coverage varies by metric"} · Latest
        daily views {daily?.at(-1)?.day || "unavailable"}
      </div>
      <div className="cards">
        {[
          "Views",
          "Watch hours · derived",
          "Net growth · derived",
          "Est. revenue · USD",
        ].map((label, i) => {
          const Icon = [Eye, Clock3, UserRoundPlus, DollarSign][i];
          return (
            <article className="card" key={label}>
              <div>
                <Icon />
                {label}
              </div>
              <strong>
                {loading
                  ? "…"
                  : [
                      show(m.views),
                      show(
                        m.estimatedMinutesWatched == null
                          ? undefined
                          : m.estimatedMinutesWatched / 60,
                      ),
                      show(net),
                      paid ? show(m.estimatedRevenue) : "Not requested",
                    ][i]}
              </strong>
            </article>
          );
        })}
      </div>
      <Summary
        items={{
          "Subscribers gained": show(m.subscribersGained),
          "Subscribers lost": show(m.subscribersLost),
          "Avg. duration (sec)": show(m.averageViewDuration),
          "Avg. viewed (%)": show(m.averageViewPercentage),
        }}
      />
      <article>
        <h2>Daily views</h2>
        {daily?.length ? (
          <div className="bars">
            {daily.map((x) => (
              <button
                key={x.day}
                title={x.day + " · " + show(x.views)}
                aria-label={x.day + " · " + show(x.views)}
                style={{ height: (100 * (x.views ?? 0)) / peak + "%" }}
              />
            ))}
          </div>
        ) : (
          <p>{daily ? "Unavailable" : "Loading…"}</p>
        )}
        <p>
          Impressions and thumbnail CTR unavailable until bulk reach reports are
          connected.
        </p>
      </article>
      {page === 0 && inventory}
    </>
  );
}
