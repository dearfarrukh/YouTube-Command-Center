import { Now, mergeHistory, type Sample } from "./Now";
import { Calendar, Settings, loadPrefs, Earn } from "./Settings";
import { Ring, Thumb, Breakdown, Videos, Spark, lengthOf } from "./Premium";
import { clock } from "./Insights";
import { Retention } from "./Retention";
import { automatic } from "./Reports";
import { combine } from "./bulk";
import { channels, type Profile } from "./channels";
import { useLayoutEffect, useMemo, useEffect, useRef, useState } from "react";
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
  profile: Profile;
  selected: boolean;
  select: (profile: Profile) => void;
  onSession: (logo: string) => void;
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
  const { profile, selected } = props;
  const visible = useRef(selected);
  const [validated, validate] = useState(true);
  const picker = (
    <select
      className="native"
      aria-label="Channel"
      value={profile.id}
      onChange={(e) =>
        props.select(channels.find((c) => c.id === e.target.value)!)
      }
    >
      {channels.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
  const id =
      "263038842093-jdvomql6kueu471ei80rjshotfg6ccqd.apps.googleusercontent.com",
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

    renewState(false);
    setPaid(false);
    msg(reason);
    props.onSession("");
    validate(true);
    if (visible.current) props.go(0);
    reset((n) => n + 1);
  }
  useEffect(() => {
    if (!eligible()) return;
    if (!gis()) {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="' + scriptURL + '"]',
      );
      const script = existing || document.createElement("script");
      if (!existing) {
        script.src = scriptURL;
        if (location.hostname === "localhost" && !location.search)
          script.referrerPolicy = "no-referrer-when-downgrade";
      }
      script.addEventListener("load", () => setReady(!!gis()), { once: true });
      script.addEventListener(
        "error",
        () => msg("Google sign-in could not load. Reload this page."),
        { once: true },
      );
      if (!existing) document.head.append(script);
    }
    const hide = () => clear("Session closed.");
    window.addEventListener("pagehide", hide);
    return () => {
      attempt.current++;
      api.current?.stop();
      window.removeEventListener("pagehide", hide);
    };
  }, []);
  useLayoutEffect(() => {
    visible.current = selected;
    if (!selected) {
      if (channel) validate(false);
      else if (busy || identity) clear("");
      return;
    }
    const current = api.current;
    if (channel && current && !validated) {
      let ok = true;
      current
        .verify()
        .then(() => {
          if (ok && current === api.current) validate(true);
        })
        .catch(() => {
          if (ok && current === api.current)
            clear("Access could not be verified. Reconnect.");
        });
      return () => {
        ok = false;
      };
    }
  }, [selected, channel, validated]);
  useEffect(() => {
    if (!identity || !selected || !validated) return;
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
  }, [identity, selected, validated]);
  const [renewing, renewState] = useState(false);
  const [soon, remind] = useState(false);
  useEffect(() => {
    if (!channel || !selected || !api.current) {
      remind(false);
      return;
    }
    const inspect = () =>
      remind((api.current?.expires() || 0) - Date.now() <= 300000);
    inspect();
    const timer = setInterval(inspect, 15000);
    return () => clearInterval(timer);
  }, [channel, selected, renewing]);
  function renew() {
    const current = api.current;
    if (!current || !channel || renewing || !gis()) return;
    const finish = (message: string) => {
      if (api.current === current) {
        renewState(false);
        msg(message);
      }
    };
    const fail = () =>
      finish(
        "Renewal incomplete. Choose the same channel before this session expires.",
      );
    renewState(true);
    msg("Waiting for Google to renew access…");
    try {
      gis()!
        .initTokenClient({
          client_id: id,
          scope: [...basic, ...(paid ? [money] : [])].join(" "),
          include_granted_scopes: false,
          error_callback: fail,
          callback: async (grant) => {
            if (current !== api.current) return;
            if (!visible.current) return fail();
            try {
              await current.renew(grant, paid);
              finish("Access renewed for " + profile.name + ".");
            } catch {
              fail();
            }
          },
        })
        .requestAccessToken({ prompt: "select_account" });
    } catch {
      fail();
    }
  }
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
            const a = session(profile, grant, fail);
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
        .requestAccessToken({
          prompt:
            loadPrefs(profile).account === "Select account"
              ? "select_account"
              : "",
        });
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
        const logo = full.snippet.thumbnails?.default?.url || "";
        props.onSession(
          /^https:\/\/yt3\.(ggpht|googleusercontent)\.com\//.test(logo)
            ? logo
            : "verified",
        );
        approve(full);
        wait(false);
      }
    } catch {
      if (api.current === a) clear("Unable to verify the selected channel.");
    }
  }
  return (
    <div
      hidden={!selected}
      className={selected ? "wrap live" : ""}
      key={generation}
    >
      {selected && (
        <>
          <header>
            <h1>
              {channel ? sections[props.page] : "Connect " + profile.name}
            </h1>
            <div className="actions">
              {channel && validated && (soon || props.page === 10) && (
                <button className="primary" disabled={renewing} onClick={renew}>
                  Renew access
                </button>
              )}
              {(identity || busy) && (
                <button
                  className="outline"
                  onClick={() => clear("Local session cleared.")}
                >
                  Log out
                </button>
              )}
              {identity && (
                <button
                  className="outline"
                  onClick={() =>
                    clear(
                      "Local session cleared. Google revocation requested.",
                      true,
                    )
                  }
                >
                  Disconnect
                </button>
              )}
              <button
                title="End all channel sessions and return to demo"
                className="outline"
                onClick={() => {
                  clear("");
                  props.exit();
                }}
              >
                Back to demo
              </button>
            </div>
          </header>
          {soon && channel && !renewing && (
            <article>
              Access expires in under five minutes. Renew to keep this workspace
              open.
            </article>
          )}
          {message && <article role="status">{message}</article>}
          {channel && !validated && (
            <article>Verifying {profile.name}…</article>
          )}
        </>
      )}
      {!selected && !channel ? null : !identity ? (
        <article>
          <h2>Google authorization · Phase 6</h2>
          <p>
            Use the approved Google account for YouTube Command Center. Confirm
            the channel before loading any statistics. This session stays in
            memory. Allow Google popups in your regular browser on this device.
          </p>
          {eligible() ? (
            <>
              {picker}{" "}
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
            The ID matches the configured {profile.name} channel. Compare it
            with YouTube Studio. Only continue if it belongs to your{" "}
            {profile.name}
            channel.
          </p>
          <button className="primary" onClick={confirm} disabled={busy}>
            Confirm {profile.name}
          </button>
        </article>
      ) : (
        <Connected
          {...props}
          selected={selected && validated}
          picker={picker}
          api={api.current!}
          channel={channel}
          paid={paid}
        />
      )}
    </div>
  );
}
function Connected({
  profile,
  selected,
  picker,
  api,
  channel,
  paid,
  page,
  query,
  go,
  theme,
  setTheme,
}: Props & {
  picker: React.ReactNode;
  api: Client;
  channel: Identity;
  paid: boolean;
}) {
  const [prefs, change] = useState(() => loadPrefs(profile)),
    [latest, update] = useState(channel),
    [updated, time] = useState(Date.now),
    [history, keep] = useState<Sample[]>([]),
    [status, report] = useState("Checking Reporting API…"),
    [sync, syncing] = useState(true);
  const [library, setLibrary] = useState<Video[] | null>(),
    [days, range] = useState(prefs.range),
    [today] = useState(() => Date.parse(pacific(new Date()))),
    [from, F] = useState(iso(today - 28 * day)),
    [to, T] = useState(iso(today - day)),
    [id, V] = useState(""),
    [tab, B] = useState(""),
    [data, D] = useState<Record<string, Result>>({}),
    [studio, M] = useState<Row[]>([]),
    [files, L] = useState<FileSet[]>([]),
    [filter, H] = useState("Published"),
    [sort, S] = useState("Most viewed"),
    [refresh, R] = useState(0),
    [busy, W] = useState(false),
    [message, N] = useState(""),
    [compare, C] = useState(""),
    [age, A] = useState(7),
    [ages, G] = useState<Row[]>([]);
  const [complete, fill] = useState<{ key: string; items: Row[] }>();
  const abort = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      cancel.current = true;
      abort.current?.abort();
    },
    [],
  );
  const cancel = useRef(false),
    activeRef = useRef(selected);
  useLayoutEffect(() => {
    activeRef.current = selected;
    if (!selected) {
      cancel.current = true;
      abort.current?.abort();
    }
  }, [selected]);
  const client = useMemo(() => reader(api, paid), [api, paid, refresh]);
  const created = channel.snippet.publishedAt
    ? pacific(new Date(channel.snippet.publishedAt))
    : "2005-02-14";
  const p = {
    start:
      days === "custom"
        ? from
        : days === "launch"
          ? prefs.launch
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
                ? [
                    "Daily revenue",
                    ...financial.filter((s) => s !== "Daily revenue"),
                  ]
                : [];
  const active = options.includes(tab) ? tab : options[0] || "";
  const key = JSON.stringify([p.start, p.end, videoId, refresh]);
  const current = (name: string) => data[key + name];
  const scopeManual = studio.filter(
    (r) => r.start === p.start && r.end === p.end,
  );
  const overview = [0, 2, 4, 8, 11].includes(page);
  const [fileCheck, recheck] = useState(0);
  useEffect(() => {
    let ok = true;
    automatic(api)
      .then(({ files, failed }) => {
        if (ok) {
          L((old) => combine(old, files));
          report(files.length + " daily files loaded · " + failed + " failed");
        }
      })
      .catch(() => {
        if (ok) report("Automatic retrieval unavailable. Try manual import.");
      })
      .finally(() => {
        if (ok) syncing(false);
      });
    return () => {
      ok = false;
    };
  }, [api, fileCheck]);
  const [warning, warn] = useState("");
  useEffect(() => {
    let ok = true,
      running = false;
    async function load(fetchNew: boolean) {
      if (running) return;
      running = true;
      try {
        const next = fetchNew ? await api.snapshot() : channel,
          at = Date.now();
        const playlist = next.contentDetails?.relatedPlaylists.uploads;
        const entries = playlist
          ? await api.library(playlist).catch(() => null)
          : null;
        api.check();
        if (!ok) return;
        update(next);
        time(at);
        setLibrary(entries);
        warn(entries ? "" : "Inventory unavailable.");
        const views = Number(next.statistics?.viewCount);
        if (Number.isSafeInteger(views))
          keep((old) =>
            mergeHistory([
              ...old,
              {
                at,
                views,
                items: Object.fromEntries(
                  (entries || [])
                    .filter(
                      (v) =>
                        v.status === "Published" &&
                        Number.isSafeInteger(Number(v.views)),
                    )
                    .map((v) => [v.id, Number(v.views)]),
                ),
              },
            ]),
          );
      } catch {
        if (ok) warn("Refresh failed. Showing last successful counters.");
      } finally {
        running = false;
      }
    }
    load(refresh > 0 || !!library);
    const timer = +prefs.interval
      ? setInterval(() => {
          if (activeRef.current && !document.hidden) load(true);
        }, +prefs.interval * 60000)
      : undefined;
    return () => {
      ok = false;
      clearInterval(timer);
    };
  }, [api, channel, refresh, prefs.interval]);
  useEffect(() => {
    if (!selected || !valid || ((detail || ret) && !videoId)) return;
    let ok = true;
    const names = new Set(
      overview
        ? ["Overview", "Daily", "Revenue", "Previous", "Previous Revenue"]
        : [],
    );
    if (page === 0) {
      names.add("Devices");
      names.add("Traffic sources");
    }
    if (page === 1) {
      names.add("Videos");
      names.add("Video revenue");
    }
    if (overview) {
      names.add("Previous Daily");
      if (paid) names.add("Daily revenue");
    }
    if (active && specs[active]) names.add(active);
    for (const name of names) {
      const prev = name.startsWith("Previous");
      client
        .get(
          name === "Previous Daily"
            ? "Daily"
            : name === "Previous"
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
  }, [key, client, active, page, valid, selected]);
  useEffect(() => {
    G([]);
    C("");
  }, [videoId]);
  useEffect(() => {
    if (!busy) {
      N("");
      setRetry("");
    }
  }, [page, videoId, p.start, p.end]);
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
    stats = latest.statistics;
  const snapshot = {
    channel: profile.name,
    channelId: channel.id,
    snapshotUTC: new Date(updated).toISOString(),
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
      abort.current = null;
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
        <sub>
          Analytics · Pacific time · Display · {prefs.zone} · {profile.name} ·
          Read only
        </sub>
      </div>
      <div className="actions">
        <select
          className="native"
          disabled={busy}
          aria-label="Date range"
          value={days}
          onChange={(e) => range(e.target.value)}
        >
          {[7, 28, 90, 365].map((n) => (
            <option key={n} value={n}>
              Last {n} days
            </option>
          ))}
          {prefs.launch && (
            <option value="launch">Since relaunch · {prefs.launch}</option>
          )}
          <option value="life">Lifetime</option>
          <option value="custom">Custom dates</option>
        </select>
        {days === "custom" && (
          <>
            <input
              disabled={busy}
              type="date"
              aria-label="Start"
              value={from}
              min="2005-02-14"
              max={to}
              onChange={(e) => F(e.target.value)}
            />
            <input
              disabled={busy}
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
  const [format, setFormat] = useState("");
  const [retry, setRetry] = useState("");
  const [locked, lock] = useState("");
  const pending = useRef(false);
  const last = useRef({ key: "", until: 0 });
  const exportNames: Record<string, string> = {
    xlsx: "Excel workbook",
    zip: "CSV bundle",
    docx: "Word summary",
    csv: detail ? "Video CSV" : "Video Master List",
  };
  const stopExport = () => {
    cancel.current = true;
    abort.current?.abort();
  };
  const feedback = message && (
    <div className="exporting" role="status" aria-live="polite">
      <b>
        {format ? exportNames[format] + " · " : ""}
        {message}
      </b>
      {busy && (
        <button className="outline" onClick={stopExport}>
          Cancel
        </button>
      )}
      {busy && format && (
        <progress
          aria-label="Export progress"
          value={parseInt(message) || 0}
          max="100"
        />
      )}
      {!busy && retry && (
        <button className="outline" onClick={() => download(retry)}>
          Retry {exportNames[retry]}
        </button>
      )}
    </div>
  );
  function ensure() {
    api.check();
    if (cancel.current) throw Error();
  }
  async function download(mode: string) {
    const signature = JSON.stringify([mode, videoId, p]);
    if (
      busy ||
      pending.current ||
      !activeRef.current ||
      (last.current.key === signature && last.current.until > Date.now())
    )
      return;
    pending.current = true;
    setFormat(mode);
    setRetry("");
    cancel.current = false;
    W(true);
    N("0% · Preparing report…");
    try {
      await new Promise((resolve) => setTimeout(resolve, 50));
      ensure();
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
      N("98% · Packaging download…");
      const ctl = new AbortController();
      abort.current = ctl;
      const bytes = await new Promise<Uint8Array>((resolve, reject) => {
        const worker = new Worker(
          new URL("./report.worker.ts", import.meta.url),
          { type: "module" },
        );
        const fail = () => {
          worker.terminate();
          reject(Error());
        };
        ctl.signal.addEventListener("abort", fail, { once: true });
        worker.onmessage = (e) => {
          worker.terminate();
          resolve(e.data);
        };
        worker.onerror = fail;
        worker.postMessage({ sheets, type: mode });
      });
      ensure();
      exportFile(
        bytes,
        mode,
        profile.prefix +
          (detail
            ? "_Video_Analytics"
            : mode === "csv"
              ? "_Video_Master_List"
              : "_Complete_Channel_Analytics") +
          "_" +
          p.start +
          "_to_" +
          p.end +
          "_generated_" +
          iso(Date.now()),
      );
      last.current = { key: signature, until: Date.now() + 4500 };
      lock(mode);
      setTimeout(() => {
        if (last.current.key === signature) lock("");
      }, 4500);
      N(
        "100% · " +
          exportNames[mode] +
          " download initiated · " +
          sheets["Missing video data"].length +
          " unavailable video reports. Review Data Coverage for other limitations.",
      );
    } catch {
      if (!cancel.current) setRetry(mode);
      N(
        cancel.current
          ? "Export cancelled."
          : "Could not finish this export. Check access or reduce the date range.",
      );
    } finally {
      pending.current = false;
      setFormat("");
      abort.current = null;
      W(false);
    }
  }
  const exports = (
    <article>
      <sub>
        {profile.name} · {profile.prefix}
      </sub>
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
        take several minutes. Switching channels cancels active downloads.
      </p>
      <div className="actions exportActions" aria-busy={!!format}>
        {Object.entries(exportNames)
          .sort(
            ([a], [b]) =>
              Number(b === prefs.format) - Number(a === prefs.format),
          )
          .map(([mode, text]) => (
            <button
              key={mode}
              className={mode === format ? "primary" : "outline"}
              aria-pressed={mode === format}
              disabled={
                busy ||
                sync ||
                locked === mode ||
                library === undefined ||
                (!library && mode === "csv")
              }
              onClick={() => download(mode)}
            >
              {mode === format && <i className="spinner" aria-hidden="true" />}
              {text}
            </button>
          ))}
      </div>
      {feedback}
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
                <option key={x} value={x}>
                  {x === "Published"
                    ? "Public"
                    : x === "private"
                      ? "Private"
                      : x === "unlisted"
                        ? "Unlisted"
                        : x}
                </option>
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
        <Videos
          zone={prefs.zone}
          key={filter + sort + query}
          list={list}
          open={open}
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
              <Spark
                rows={i === 3 ? rows("Daily revenue") : daily}
                field={k}
                i={i}
              />
              <sub
                className={
                  delta == null || delta === 0
                    ? ""
                    : +delta > 0
                      ? "positive"
                      : "negative"
                }
              >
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
      <sub>
        {daily.length} / {1 + (Date.parse(p.end) - Date.parse(p.start)) / day}{" "}
        days · Previous equal window {rows("Previous Daily").length} days
        returned · Missing dates, partial weeks and recent delays can affect
        comparisons. Snapshot counters include activity after the Pacific
        reporting cutoff. Analytics can lag, omit dates or reflect later
        adjustments. Subscriber totals are rounded and cannot be reconstructed
        exactly from daily changes.
      </sub>
      {cards}
      <Summary
        items={{
          "Subscribers gained": show(m.subscribersGained),
          "Subscribers lost": show(m.subscribersLost),
          "Avg. duration": clock(m.averageViewDuration),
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
  const attribution = page === 4 && active === "Videos";
  const rankedRows = attribution
    ? visibleRows
        .slice()
        .sort(
          (a, b) =>
            Number(b.subscribersGained ?? -1) -
            Number(a.subscribersGained ?? -1),
        )
    : visibleRows;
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
  const [suggestions, setSuggestions] = useState<Video[]>([]);
  const suggestionsData = current("Suggested videos");
  useEffect(() => {
    let ok = true;
    setSuggestions([]);
    if (active === "Suggested videos" && suggestionsData) {
      api
        .suggestions(
          suggestionsData.rows.map((r) => String(r.insightTrafficSourceDetail)),
        )
        .then((r) => {
          if (ok) setSuggestions(r);
        })
        .catch(() => {});
    }
    return () => {
      ok = false;
    };
  }, [api, suggestionsData, active]);
  const visual = [
    "Countries",
    "Devices",
    "Gender",
    "Age",
    "Operating systems",
    "Traffic sources",
    "Search terms",
    "Suggested videos",
    "External",
    "Subscription status",
    "Content formats",
  ].includes(active);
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
      {retentionMode && video && (
        <Retention
          key={video.id + active + key}
          rows={chartRows}
          library={library || []}
          video={video}
          client={client}
          p={p}
          name={active}
        />
      )}
      {visual && (
        <Breakdown
          key={active + key}
          rows={visibleRows}
          name={active}
          library={[...(library || []), ...suggestions]}
        />
      )}
      {attribution && (
        <p>
          Attributed subscriptions among the ranked videos by views. Complete
          available video results are in the workbook.
        </p>
      )}
      {retentionMode && (
        <p>
          Position and watch percentage are derived from YouTube segment ratios.
          Replays can push watch percentage above 100%. Relative performance
          compares videos of similar length.
        </p>
      )}
      {["Demographics", "Age", "Gender"].includes(active) && (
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
      ].includes(active) &&
        !visual &&
        !attribution && <Bars rows={visibleRows} />}
      {selectedReport && (
        <details
          open={[
            "Videos",
            "Video revenue",
            "Comparisons",
            "Demographics",
          ].includes(active)}
        >
          <summary>Detailed records</summary>
          <Table
            key={active + key}
            rows={rankedRows}
            open={
              active.includes("ideo") && active !== "Suggested videos"
                ? open
                : undefined
            }
            order={[
              "title",
              ...(attribution
                ? ["subscribersGained", "subscribersLost", "netSubscribers"]
                : []),
              "positionPercent",
              "segmentEndSeconds",
              "watchPercent",
              "relativeRetentionPerformance",
              "day",
            ]}
          />
        </details>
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
          at the latest refresh.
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
  const content = () => {
    if (page === 10)
      return (
        <>
          <Settings profile={profile} prefs={prefs} change={change} />
          <article>
            {picker}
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
              {profile.name} verified · Read-only YouTube and Analytics{" "}
              {paid ? "including monetary reports" : ""}. Session data and
              imports clear on logout.
            </p>
          </article>
        </>
      );
    if (page === 7)
      return <Calendar library={library} zone={prefs.zone} open={open} />;
    if (!valid)
      return <article>Choose a valid date range ending before today.</article>;
    if (page === 9)
      return (
        <>
          {exports}
          <article>
            <header>
              <h2>Reporting files · {profile.name}</h2>
              <button
                className="outline"
                disabled={sync || busy}
                onClick={() => {
                  syncing(true);
                  report("Checking available jobs and files…");
                  recheck((n) => n + 1);
                }}
              >
                Check for new files
              </button>
            </header>
            <p>{status}</p>
            <p>
              New daily files replace matching dates, including manually
              imported days. Reapply manual unit overrides if needed. This check
              never creates jobs.
            </p>
            {bulk.map((name) => (
              <p key={name}>
                <b>{name}</b> · {filesFor(files, name, p).note}
              </p>
            ))}
          </article>
          {!sync && (
            <Imports
              api={api}
              p={p}
              files={files}
              setFiles={L}
              studio={studio}
              setStudio={M}
            />
          )}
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
          <div className="duo">
            {["Traffic sources", "Devices"].map((name, i) => (
              <article key={name}>
                <header>
                  <h2>{name}</h2>
                  <button
                    className="link"
                    onClick={() => {
                      B(name);
                      go(i ? 3 : 5);
                    }}
                  >
                    Explore →
                  </button>
                </header>
                {rows(name).length ? (
                  <Breakdown name={name} library={[]} rows={rows(name)} />
                ) : (
                  <p>{get(name)?.note || "Loading…"}</p>
                )}
              </article>
            ))}
          </div>
          {reachPanel}
        </>
      );
    return (
      <>
        {(detail || ret) && (
          <header>
            <button className="link" onClick={() => go(1)}>
              ← All Videos
            </button>
            <Thumb url={video?.thumbnail} />
            {selectVideo}
          </header>
        )}
        {detail && video && (
          <article>
            <h2>{video.title}</h2>
            <p>
              {video.status} ·{" "}
              {video.published
                ? new Date(video.published).toLocaleString(undefined, {
                    timeZone: prefs.zone,
                    timeZoneName: "short",
                  })
                : "—"}{" "}
              · {lengthOf(video.duration)}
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
        {(detail || page === 2) && overviewPanel}
        {page === 4 && (
          <article>
            {m.subscribersGained != null && m.subscribersLost != null && (
              <div className="duo">
                <Ring
                  parts={[+m.subscribersGained, +m.subscribersLost]}
                  total={+m.subscribersGained + +m.subscribersLost}
                  caption={display(m.netSubscribers) + " net"}
                />
                <div>
                  🟣 Gained {display(m.subscribersGained)} · 🟢 Lost{" "}
                  {display(m.subscribersLost)}
                </div>
              </div>
            )}
            Total subscribers ·{" "}
            {stats?.hiddenSubscriberCount
              ? "Hidden"
              : show(snapshot.totalSubscribers)}{" "}
            at latest refresh
          </article>
        )}
        {page === 8 && (
          <>
            <Earn
              prefs={prefs}
              subs={snapshot.totalSubscribers}
              hours={
                scopeManual.find(
                  (r) =>
                    r.metric === "Eligible watch hours" &&
                    typeof r.value === "number",
                )?.value as number | undefined
              }
              edit={(value) =>
                M([
                  ...studio.filter(
                    (r) =>
                      !(
                        r.start === p.start &&
                        r.end === p.end &&
                        r.metric === "Eligible watch hours"
                      ),
                  ),
                  {
                    ...p,
                    source: "Manual · Studio",
                    metric: "Eligible watch hours",
                    value,
                    unit: "hours",
                  },
                ])
              }
            />
            <Summary
              items={{
                "Estimated USD": show(m.estimatedRevenue),
                "RPM · derived USD per 1K views": show(
                  m.revenuePer1000ViewsUSD,
                ),
                "CPM · USD": show(m.cpm),
                "Monetized playbacks": show(m.monetizedPlaybacks),
              }}
            />
            <article>
              {paid
                ? "Estimates may change. Derived revenue per thousand total views uses the requested period. It can differ from Studio, especially for Shorts."
                : "Revenue was not requested. Monetary reports require opt-in at latest refresh."}{" "}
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
  if (!selected) return null;
  return (
    <>
      {warning && <article>{warning}</article>}
      {page === 0 && (
        <Now
          profile={profile}
          snapshot={snapshot}
          interval={prefs.interval}
          zone={prefs.zone}
          library={library}
          updated={updated}
          history={history}
          set={keep}
          refresh={() => R((x) => x + 1)}
          open={open}
        />
      )}
      {![7, 10].includes(page) && dates}
      {![1, 9, 11].includes(page) && feedback}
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
