import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Clapperboard,
  ChartNoAxesCombined,
  Users,
  UserRoundPlus,
  Waypoints,
  Timer,
  CalendarDays,
  Wallet,
  Files,
  Settings,
  Search,
  Moon,
  Sun,
  Download,
  ArrowUpRight,
  ArrowRight,
  Eye,
  Clock3,
  DollarSign,
  ChevronsUpDown,
  ChevronDown,
  Menu,
  X,
  ShieldCheck,
  Play,
  Ellipsis,
  ArrowLeft,
  FlaskConical,
  Monitor,
  Check,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import { videos, fmt, short, date, end, day } from "./data";
import { Spark, Plot, Breakdown } from "./charts";
const names = [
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
];
const icons = [
  LayoutDashboard,
  Clapperboard,
  ChartNoAxesCombined,
  Users,
  UserRoundPlus,
  Waypoints,
  Timer,
  CalendarDays,
  Wallet,
  Files,
  Settings,
];
const metrics = [
  "Views",
  "Watch time (hrs)",
  "Net subscribers",
  "Est. revenue",
];
const deltas = [24.8, 18.6, 12.4, 21.3];
const ranges = [
  "Last 7 days",
  "Last 28 days",
  "Last 90 days",
  "Last 365 days",
  "Lifetime",
  "Custom",
];
const audience = [
  "Countries",
  "Age",
  "Gender",
  "Devices",
  "Operating systems",
  "Subscription status",
  "Playback",
  "Subtitles",
  "Traffic sources",
];
const traffic = ["Traffic sources", "Search terms", "Suggested", "External"];
const states = ["Ready", "Loading", "Empty", "Error", "Disconnected"];
function Select({
  options,
  value,
  on,
  label,
}: {
  options: string[];
  value: string;
  on: (v: string) => void;
  label: string;
}) {
  return (
    <label className="select">
      {value}
      <ChevronDown size={15} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => on(e.target.value)}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
import { loadPrefs, saveTheme } from "./Settings";
import { channels, lastChannel, remember, type Profile } from "./channels";
import { Live } from "./Live";
function App() {
  const [live, switchLive] = useState(false);
  const [selected, choose] = useState(lastChannel),
    [sessions, mark] = useState<Record<string, string>>({});
  function select(profile: Profile) {
    choose(profile);
    remember(profile);
    updateTheme(loadPrefs(profile).appearance);
    go(0);
  }
  function connect() {
    go(0);
    switchLive(true);
  }
  const [page, P] = useState(0),
    [theme, updateTheme] = useState(() => loadPrefs(selected).appearance),
    [panel, M] = useState(""),
    [range, R] = useState(ranges[1]),
    [from, F] = useState("2027-06-01"),
    [to, U] = useState("2027-06-28"),
    [query, Q] = useState(""),
    [sort, S] = useState("Most viewed"),
    [status, H] = useState("All statuses"),
    [video, V] = useState(0),
    [metric, A] = useState(0),
    [tab, B] = useState(""),
    [channel, C] = useState("LEVEL 3D"),
    [state, Z] = useState("Ready"),
    [month, L] = useState(5);
  const custom = range === "Custom",
    last = custom ? Date.parse(to) : end,
    days = custom
      ? (last - Date.parse(from)) / day + 1
      : [7, 28, 90, 365, 730][ranges.indexOf(range)],
    start = last - (days - 1) * day;
  const detail = page === 11,
    v = videos[video],
    k =
      (days / 28) *
      (channel === "LEVEL 3D" ? 1 : 0.56) *
      (1 - (end - last) / day / 2000);
  const totals = [1248000, 86400, 5820, 3840].map((n) => Math.round(n * k));
  const values = totals.map((n) =>
    Math.round(n * (detail ? (v.share ?? 0) : 1)),
  );
  const views = values[0];
  const dark =
    theme === "Dark" ||
    (theme === "System" && matchMedia("(prefers-color-scheme: dark)").matches);
  function T(value: string) {
    updateTheme(value);
    saveTheme(selected, value);
  }
  function go(i: number) {
    P(i);
    M("");
    B("");
    Q("");
    H("All statuses");
    A(i === 8 ? 3 : i === 4 ? 2 : 0);
    window.scrollTo(0, 0);
  }
  function open(i: number) {
    V(i);
    go(11);
  }
  const nav = (i: number) => {
    const Icon = icons[i];
    return (
      <button
        key={i}
        className={(detail ? 1 : page) === i ? "active" : ""}
        onClick={() => {
          if (i === 6 && video > 5) V(0);
          go(i);
        }}
      >
        <Icon />
        {names[i]}
      </button>
    );
  };
  const list = videos
    .map((x, i) => ({ ...x, i }))
    .filter(
      (x) =>
        (status === "All statuses" || x.status === status) &&
        x.title.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Newest"
        ? a.age - b.age
        : sort === "Least viewed"
          ? (a.share ?? 1) - (b.share ?? 1)
          : sort === "Title"
            ? a.title.localeCompare(b.title)
            : a.i - b.i,
    );
  const rows = videos.map((x) => [
    x.title,
    x.status,
    date(end - x.age * day, true),
    x.duration,
    ...totals.map((n) => (x.share ? Math.round(n * x.share) : "")),
  ]);
  function save(type: string) {
    const data =
      type === "Summary"
        ? [metrics, totals]
        : [
            [
              "Title",
              "Status",
              "Publication date",
              "Duration",
              "Views",
              "Watch hours",
              "Net subscribers",
              "Estimated USD",
            ],
            ...(type === "Video" ? [rows[video]] : rows),
          ];
    const a = document.createElement("a");
    a.href =
      "data:text/csv;charset=utf-8," +
      encodeURIComponent(
        [["DEMO", channel, date(start, true), date(last, true)], ...data]
          .map((row) => row.map((x) => '"' + x + '"').join(","))
          .join("\r\n"),
      );
    a.download = "Demo-" + type + ".csv";
    a.click();
    M("");
  }
  const table = (top = false) => (
    <article>
      <header>
        <h2>{top ? "Top videos" : list.length + " videos"}</h2>
        {top ? (
          <button className="link" onClick={() => go(1)}>
            View all <ArrowRight />
          </button>
        ) : (
          <div className="actions">
            <Select
              label="Visibility"
              options={[
                "All statuses",
                "Published",
                "Scheduled",
                "Private",
                "Unlisted",
              ]}
              value={status}
              on={H}
            />
            <Select
              label="Sort"
              value={sort}
              options={["Most viewed", "Least viewed", "Newest", "Title"]}
              on={S}
            />
          </div>
        )}
      </header>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Video",
                "Views ↓",
                "Watch time (hrs)",
                "Subscribers",
                "Revenue",
              ].map((s, i) => (
                <th key={s}>
                  {i === 1 && sort !== "Most viewed" ? "Views" : s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.slice(0, top ? 5 : 9).map((x) => (
              <tr key={x.title} onClick={() => open(x.i)}>
                <td>
                  <button className="thumb">
                    <span>
                      <img src={x.image} />
                      <small>{x.duration}</small>
                    </span>
                    <div>
                      {x.title}
                      <sub>
                        {date(end - day * x.age, true)} · {x.status}
                      </sub>
                    </div>
                  </button>
                </td>
                {totals.map((n, i) => (
                  <td key={i}>
                    {x.share
                      ? ["", "", "+", "$"][i] + fmt(Math.round(x.share * n))
                      : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <p>No matching videos. Try another title or filter.</p>}
    </article>
  );
  const cards = (
    <div className="cards">
      {metrics.map((m, i) => {
        const Icon = [Eye, Clock3, UserRoundPlus, DollarSign][i],
          color = ["#774aff", "#3387f9", "#10b49b", "#f39a29"][i];
        return (
          <button className="card" key={m} onClick={() => A(i)}>
            <div>
              <i style={{ background: color + "17", color }}>
                <Icon />
              </i>
              {m}
            </div>
            <strong>
              {["", "", "+", "$"][i]}
              {short(values[i])}
            </strong>
            <div className="growth">
              <ArrowUpRight />
              {deltas[i]}%
            </div>
            <Spark i={i} color={color} />
          </button>
        );
      })}
    </div>
  );
  const graph = (ret = false) => (
    <article>
      <header>
        <h2>{ret ? "Audience retention" : "Performance"}</h2>
        {!ret && (
          <Select
            label="Chart metric"
            options={metrics}
            value={metrics[metric]}
            on={(m) => A(metrics.indexOf(m))}
          />
        )}
      </header>
      <Plot
        ret={ret}
        start={start}
        days={days}
        total={values[metric]}
        delta={deltas[metric]}
        money={metric === 3}
      />
    </article>
  );
  const stats = (items: Record<string, string | number>) => (
    <article className="stats">
      {Object.entries(items).map(([s, n]) => (
        <div key={s}>
          {s}
          <h2>{n}</h2>
        </div>
      ))}
    </article>
  );
  function breakdown(opts: string[]) {
    const name = opts.includes(tab) ? tab : opts[0];
    return (
      <article>
        <div className="tabs">
          {opts.map((s) => (
            <button
              className={s === name ? "active" : ""}
              key={s}
              onClick={() => B(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <Breakdown
          name={name}
          total={Math.round(
            views *
              (name === "Sharing services"
                ? 0.003
                : name === "End screens"
                  ? 0.012
                  : name === "Playlists"
                    ? 0.14
                    : name === "Search terms"
                      ? 0.168
                      : name === "Suggested"
                        ? 0.284
                        : name === "External"
                          ? 0.072
                          : 1),
          )}
        />
      </article>
    );
  }
  const reports = (
    <>
      <h2>Export demo data</h2>
      <p>
        {channel} · {date(start, true)} – {date(last, true)}
      </p>
      {(detail ? ["Video"] : ["Summary", "Video Master List"]).map((t) => (
        <button key={t} className="row" onClick={() => save(t)}>
          <Download />
          {t} · CSV
        </button>
      ))}
      <p>
        Connect a channel for Complete Channel Analysis (Excel workbook), CSV
        bundle and Word summary.
      </p>
    </>
  );
  const [age, setAge] = useState("First 7 days");
  const compare = (
    <article>
      <header>
        <h2>Views by publication age</h2>
        <Select
          label="Age window"
          options={["First 7 days", "First 28 days"]}
          value={age}
          on={setAge}
        />
      </header>
      <p>
        Fixed windows from publication · independent of the selected calendar
        range
      </p>
      {videos.slice(0, 6).map((x, i) => {
        const n =
          (age === "First 7 days"
            ? [92310, 71400, 80130, 34200, 31000, 13800]
            : [312000, 284100, 242100, 134002, 127900, 41030])[i] *
          (channel === "LEVEL 3D" ? 1 : 0.56);
        return (
          <button className="age" key={x.title} onClick={() => open(i)}>
            {x.title}
            <b>{fmt(Math.round(n))}</b>
            <span style={{ width: n / 3200 + "%" }} />
          </button>
        );
      })}
    </article>
  );
  const cal = new Date(Date.UTC(2027, month, 1));
  const content = () => {
    if (page === 10)
      return (
        <>
          <article>
            <h2>Appearance</h2>
            <div className="tabs">
              {["Light", "Dark", "System"].map((s, i) => {
                const Icon = [Sun, Moon, Monitor][i];
                return (
                  <button
                    key={s}
                    className={theme === s ? "active" : ""}
                    onClick={() => T(s)}
                  >
                    <Icon />
                    {s}
                  </button>
                );
              })}
            </div>
          </article>
          <article>
            <h2>Preview states</h2>
            <p>
              Explore the disconnected, loading and recovery screens with
              fictional data.
            </p>
            <div className="tabs">
              {states.map((s) => (
                <button
                  className={s === state ? "active" : ""}
                  key={s}
                  onClick={() => {
                    Z(s);
                    go(0);
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </article>
          <article>
            <h2>Channel access</h2>
            <p>
              Demo only. Google is disconnected. No account data or tokens are
              stored.
            </p>
            <button
              className="outline"
              onClick={() => (live ? go(10) : M("channel"))}
            >
              {channel}
              <ChevronsUpDown />
            </button>
          </article>
        </>
      );
    if (!days || days < 1 || last > end || start < end - 729 * day)
      return <article>Choose a valid date range.</article>;
    if (state !== "Ready")
      return (
        <article>
          <h2>
            {
              [
                "",
                "Loading analytics…",
                "No data for this period",
                "Report unavailable",
                "Google is disconnected",
              ][states.indexOf(state)]
            }
          </h2>
          <p>Simulated state · No live request</p>
          <button className="primary" onClick={() => Z("Ready")}>
            Restore demo
          </button>
        </article>
      );
    if (page === 1) return table();
    if (page === 9)
      return (
        <>
          <article>{reports}</article>
          <article>
            <h2>Bulk reports</h2>
            <p>
              Disconnected · No reporting jobs requested. New jobs will require
              explicit approval.
            </p>
          </article>
        </>
      );
    if (page === 7)
      return (
        <article>
          <header>
            <button onClick={() => L(month - 1)}>← Prev</button>
            <h2>
              {cal.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })}
            </h2>
            <button onClick={() => L(month + 1)}>Next →</button>
          </header>
          <div className="calendar">
            {"Sun Mon Tue Wed Thu Fri Sat".split(" ").map((s) => (
              <b key={s}>{s}</b>
            ))}
            {Array.from(
              { length: new Date(Date.UTC(2027, month + 1, 0)).getUTCDate() },
              (_, i) => (
                <div
                  key={i}
                  style={{
                    gridColumn: i === 0 ? cal.getUTCDay() + 1 : undefined,
                  }}
                >
                  {i + 1}
                  {videos.map(
                    (x, j) =>
                      end - x.age * day === +cal + i * day && (
                        <button key={j} onClick={() => open(j)}>
                          {x.status} · {x.title}
                        </button>
                      ),
                  )}
                </div>
              ),
            )}
          </div>
        </article>
      );
    if (page === 3)
      return (
        <>
          {breakdown(audience)}
          <article>
            <h2>Studio-only insights</h2>
            <p>
              Unique, new, returning, casual and regular viewers, online times
              and viewing overlap are unavailable here. Connect and open Reports
              for manual import.
            </p>
          </article>
        </>
      );
    if (page === 5) return breakdown(traffic);
    if (page === 6)
      return (
        <>
          <Select
            label="Video"
            options={videos.slice(0, 6).map((x) => x.title)}
            value={v.title}
            on={(s) => V(videos.findIndex((x) => x.title === s))}
          />
          {graph(true)}
        </>
      );
    if (page === 4)
      return (
        <>
          {stats({
            "Total subscribers": channel === "LEVEL 3D" ? "84,200" : "47,152",
            Gained: fmt(values[2] + Math.round(k * 420)),
            Lost: fmt(Math.round(k * 420)),
            "Net growth": "+" + fmt(values[2]),
          })}
          {graph()}
          {breakdown(["Subscription status"])}
        </>
      );
    if (page === 8)
      return (
        <>
          {stats({
            "Estimated revenue": "$" + fmt(values[3]),
            "Derived RPM": "$" + fmt((values[3] * 1000) / views),
            CPM: "$7.24",
            "Eligible public hours": "Unavailable",
          })}
          {graph()}
          <article>
            Watch time shown in Analytics includes ordinary hours. Check
            eligibility in Studio.
          </article>
        </>
      );
    if (detail && !v.share)
      return (
        <article>
          <img width="220" src={v.image} />
          <p>
            {v.status} · {date(end - v.age * day, true)} · {v.duration}
          </p>
          No demo analytics available.
        </article>
      );
    return (
      <>
        {detail && (
          <article>
            <div className="thumb">
              <img src={v.image} />
              {v.status} · {date(end - v.age * day, true)} · {v.duration} ·
              DEMO-{video + 1}
            </div>
          </article>
        )}
        {page === 0 &&
          stats({
            "Total subscribers": channel === "LEVEL 3D" ? "84,200" : "47,152",
            "Lifetime views": channel === "LEVEL 3D" ? "18.7M" : "10.4M",
            "Published videos": 6,
            "Scheduled videos": 1,
          })}
        {cards}
        {page === 0 ? (
          <>
            <div className="split">
              {graph()}
              <article>
                <header>
                  <h2>Traffic sources</h2>
                  <button aria-label="Explore traffic" onClick={() => go(5)}>
                    <ArrowUpRight />
                  </button>
                </header>
                <Breakdown name="Traffic sources" total={views} compact />
              </article>
            </div>
            <article>
              <header>
                <h2>Selected period</h2>
              </header>
              <div className="stats">
                <div>
                  Subscribers gained
                  <h2>{fmt(values[2] + Math.round(k * 420))}</h2>
                </div>
                <div>
                  Subscribers lost<h2>{fmt(Math.round(k * 420))}</h2>
                </div>
                <div>
                  Impressions<h2>{short(Math.round(views * 8))}</h2>
                </div>
                <div>
                  Thumbnail CTR<h2>6.8%</h2>
                </div>
                <div>
                  Avg. duration<h2>4:09</h2>
                </div>
                <div>
                  Avg. viewed<h2>47.3%</h2>
                </div>
              </div>
            </article>
            {table(true)}
          </>
        ) : (
          <>
            {graph()}
            {stats({
              Impressions: short(Math.round(views * 8)),
              CTR: "6.8%",
              Likes: fmt(Math.round(views * 0.038)),
              Comments: fmt(Math.round(views * 0.002)),
              "Avg. duration": "4:09",
            })}
            {detail && graph(true)}
            {breakdown([
              ...traffic,
              ...audience.slice(0, -1),
              "Sharing services",
              "End screens",
              "Playlists",
            ])}
            {compare}
            {!detail && table()}
          </>
        )}
      </>
    );
  };
  return (
    <div
      className={dark ? "app dark" : "app"}
      onKeyDown={(e) => {
        if (e.key === "Escape") M("");
      }}
    >
      <nav className={panel === "menu" ? "show" : ""}>
        <div className="brand">
          <i>
            <Play fill="white" />
          </i>
          <div>
            YouTube
            <sub>
              Command Center <b>2027</b>
            </sub>
          </div>
        </div>
        {live ? (
          <div className="switcher" role="group" aria-label="Channels">
            {channels.map((c) => {
              const logo = sessions[c.id];
              return (
                <button
                  key={c.id}
                  className="channel"
                  aria-label={c.name}
                  aria-pressed={selected === c}
                  onClick={() => select(c)}
                >
                  <div className="avatar">
                    {logo?.startsWith("https:") ? (
                      <img alt="" referrerPolicy="no-referrer" src={logo} />
                    ) : (
                      c.short
                    )}
                  </div>
                  <div>
                    {c.name}
                    <sub>{logo ? "Connected" : "Sign in"}</sub>
                  </div>
                  <i aria-hidden="true" />
                </button>
              );
            })}
          </div>
        ) : (
          <button className="channel" onClick={() => M("channel")}>
            <div className="avatar">
              {channel === "LEVEL 3D" ? "L3D" : "DH"}
            </div>
            <div>
              {channel}
              <sub>Demo channel</sub>
            </div>
            <ChevronsUpDown />
          </button>
        )}
        {icons.map((_, i) => (
          <React.Fragment key={i}>
            {[0, 2, 7].includes(i) && (
              <small>
                {i === 0 ? "Workspace" : i === 2 ? "Insights" : "Management"}
              </small>
            )}
            {nav(i)}
          </React.Fragment>
        ))}
        <footer>
          <ShieldCheck />
          Read-only mode
        </footer>
      </nav>
      <main>
        <div className="bar">
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => M("menu")}
          >
            <Menu />
          </button>
          <Search />
          <input
            placeholder="Search videos..."
            aria-label="Search videos"
            value={query}
            onChange={(e) => {
              if (page !== 1) go(1);
              Q(e.target.value);
            }}
          />
          {live ? (
            <button className="demo" onClick={() => go(10)}>
              <ShieldCheck />
              {selected.short} · Live
            </button>
          ) : (
            <>
              <button className="primary connect" onClick={connect}>
                Connect
              </button>
              <button className="demo" onClick={() => go(10)}>
                <FlaskConical />
                Demo data
              </button>
            </>
          )}
          <button
            aria-label="Toggle theme"
            onClick={() => T(dark ? "Light" : "Dark")}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            className="profile"
            aria-label="Channel menu"
            onClick={() => (live ? go(10) : M("channel"))}
          >
            {live ? selected.short : "L3"}
          </button>
        </div>
        {live ? (
          channels.map((profile) => (
            <Live
              key={profile.id}
              profile={profile}
              selected={selected === profile}
              select={select}
              onSession={(logo) =>
                mark((prev) => ({ ...prev, [profile.id]: logo }))
              }
              page={profile === selected ? page : 0}
              go={go}
              query={profile === selected ? query : ""}
              theme={theme}
              setTheme={T}
              exit={() => {
                mark({});
                switchLive(false);
              }}
            />
          ))
        ) : (
          <div className="wrap" key={page}>
            {detail && (
              <button onClick={() => go(1)}>
                <ArrowLeft /> All Videos
              </button>
            )}
            <header className="heading">
              <div>
                <h1>{detail ? v.title : names[page]}</h1>
                {page !== 10 && page !== 7 && (
                  <sub>
                    {date(start)} – {date(last, true)} · {channel}
                  </sub>
                )}
              </div>
              {page !== 10 && page !== 7 && (
                <div className="actions">
                  <div className="range">
                    <CalendarDays />
                    <Select
                      label="Date range"
                      options={ranges}
                      value={range}
                      on={R}
                    />
                  </div>
                  {page !== 9 &&
                    state === "Ready" &&
                    days > 0 &&
                    last <= end &&
                    start >= end - 729 * day && (
                      <button className="primary" onClick={() => M("export")}>
                        <Download />
                        Export
                      </button>
                    )}
                </div>
              )}
            </header>
            {custom && ![7, 10].includes(page) && (
              <div className="actions">
                <input
                  aria-label="Start date"
                  type="date"
                  min="2025-06-29"
                  max={to}
                  value={from}
                  onChange={(e) => e.target.value && F(e.target.value)}
                />{" "}
                –{" "}
                <input
                  aria-label="End date"
                  type="date"
                  min={from}
                  max="2027-06-28"
                  value={to}
                  onChange={(e) => e.target.value && U(e.target.value)}
                />
              </div>
            )}
            {content()}
            <center>Fictional preview · Data through Jun 28, 2027 · USD</center>
          </div>
        )}
      </main>
      <div className="bottom">
        {[0, 1, 2, 3].map(nav)}
        <button onClick={() => M("menu")}>
          <Ellipsis />
          More
        </button>
      </div>
      {panel && (
        <div
          className="overlay"
          style={{ zIndex: panel === "menu" ? 4 : 8 }}
          onClick={() => M("")}
        >
          {panel !== "menu" && (
            <article role="dialog" onClick={(e) => e.stopPropagation()}>
              <button
                style={{ float: "right" }}
                aria-label="Close"
                onClick={() => M("")}
              >
                <X />
              </button>
              {panel === "export" ? (
                reports
              ) : (
                <>
                  <h2>Switch demo channel</h2>
                  <p>Fictional examples only. No Google connection.</p>
                  {["LEVEL 3D", "Sample Channel"].map((s) => (
                    <button
                      key={s}
                      className="row"
                      onClick={() => {
                        C(s);
                        go(0);
                      }}
                    >
                      {s}
                      {channel === s && <Check />}
                    </button>
                  ))}
                </>
              )}
            </article>
          )}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
