import { useState } from "react";
import { day, iso, type Row } from "./analytics";
import { Thumb, Ring } from "./Premium";
import { display } from "./Insights";
import { type Profile, channels } from "./channels";
import { type Video } from "./youtube";
const choices = {
  interval: ["15", "5", "10", "30", "60", "0"],
  range: ["28", "7", "90", "365", "life", "launch"],
  zone: ["America/New_York", "America/Los_Angeles", "UTC"],
  format: ["xlsx", "zip", "docx", "csv"],
  account: ["Select account", "Use Google default"],
  appearance: ["System", "Dark", "Light"],
};
const defaults = {
  launch: "2026-11-29",
  subs: "1000",
  hours: "4000",
  interval: "15",
  range: "28",
  zone: choices.zone[0],
  format: "xlsx",
  account: choices.account[0],
  appearance: "System",
};
type Pref = typeof defaults;
const storageKey = (profile: Profile) => "cc4." + profile.id;
export function loadPrefs(profile: Profile) {
  const store = storageKey(profile);
  const result = { ...defaults };
  if (profile === channels[1]) {
    result.zone = "America/New_York";
    result.launch = "";
  }
  try {
    const data = JSON.parse(localStorage.getItem(store) || "{}");
    for (const k of Object.keys(defaults) as (keyof Pref)[]) {
      const x = data[k];
      if (
        typeof x === "string" &&
        (k === "launch"
          ? /^\d{4}-\d\d-\d\d$/.test(x) && iso(Date.parse(x)) === x
          : k === "subs" || k === "hours"
            ? /^[1-9]\d{0,6}$/.test(x)
            : choices[k].includes(x))
      )
        result[k] = x;
    }
  } catch {}
  return result;
}
export function saveTheme(profile: Profile, appearance: string) {
  try {
    localStorage.setItem(
      storageKey(profile),
      JSON.stringify({ ...loadPrefs(profile), appearance }),
    );
  } catch {}
}
export function Settings({
  profile,
  prefs,
  change,
}: {
  profile: Profile;
  prefs: Pref;
  change: (p: Pref) => void;
}) {
  const [saved, S] = useState("");
  return (
    <article>
      <h2>Device preferences</h2>
      <details>
        <summary>iPhone Home Screen and sign-in</summary>
        <p>
          In Safari, open Share → Add to Home Screen and choose Open as Web App
          if available. Sign in within the installed app. Safari and the Home
          Screen app may use separate sessions. Allow popups for Google.
        </p>
        <p>
          Stay Signed In across restarts requires a secure server and is
          currently unavailable. Use Renew access during an open session.
          Reopening the app requires Google authorization.
        </p>
      </details>
      <p>
        Changes apply to this device. The default range applies at next sign-in.
        Analytics dates always use Pacific time.
      </p>
      <div className="prefGrid">
        {(Object.keys(defaults) as (keyof Pref)[])
          .filter((k) => k !== "appearance")
          .map((k, i) => {
            const edit = (value: string) => {
              const next = {
                ...prefs,
                appearance: loadPrefs(profile).appearance,
                [k]: value,
              };
              change(next);
              try {
                localStorage.setItem(storageKey(profile), JSON.stringify(next));
                S("Preferences saved");
              } catch {
                S("Session only");
              }
            };
            return (
              <label key={k}>
                {
                  [
                    "Channel relaunch",
                    "YPP subscribers",
                    "YPP eligible hours",
                    "Refresh minutes · 0 off",
                    "Default range · days",
                    "Display timezone",
                    "Preferred export",
                    "Google sign-in",
                  ][i]
                }
                {k === "launch" || k === "subs" || k === "hours" ? (
                  <input
                    className="outline"
                    type={k === "launch" ? "date" : "number"}
                    min={k === "launch" ? "2005-02-14" : 1}
                    value={prefs[k]}
                    onChange={(e) => edit(e.target.value)}
                  />
                ) : (
                  <select
                    className="native"
                    value={prefs[k]}
                    onChange={(e) => edit(e.target.value)}
                  >
                    {choices[k].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                )}
              </label>
            );
          })}
      </div>
      <sub>{saved}</sub>
      <p>
        Google manages account cookies. Access ends on logout, tab closure or
        token expiry. Disconnect also requests Google grant revocation, which
        can affect other devices.
      </p>
    </article>
  );
}
export function Calendar({
  library,
  zone,
  open,
}: {
  library?: Video[] | null;
  zone: string;
  open: (id: string) => void;
}) {
  const local = new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format;
  const today = local(new Date()),
    [focus, F] = useState(today),
    [mode, M] = useState("Month"),
    [hidden, P] = useState(false);
  const upcoming = mode === "Next 90 days",
    agenda = upcoming || mode === "List",
    week = mode === "Week",
    first = upcoming
      ? Date.parse(today)
      : week
        ? Date.parse(focus) - day * new Date(focus).getUTCDay()
        : Date.parse(focus.slice(0, 7) + "-01");
  const shift = (n: number) => {
    const d = new Date(first);
    return iso(week ? first + 7 * n * day : d.setUTCMonth(d.getUTCMonth() + n));
  };
  const dates = Array.from(
    { length: upcoming ? 90 : (Date.parse(shift(1)) - first) / day },
    (_, i) => iso(first + i * day),
  );
  const videos = (library || [])
    .filter(
      (v) =>
        v.published &&
        (upcoming
          ? v.status === "Scheduled"
          : hidden || ["Scheduled", "Published"].includes(v.status)) &&
        dates.includes(local(new Date(v.published))),
    )
    .sort((a, b) => String(a.published).localeCompare(String(b.published)));
  const grouped = new Map<string, Video[]>();
  for (const v of videos) {
    const key = local(new Date(v.published!));
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(v);
  }
  return (
    <article>
      <header>
        <h2>
          {upcoming
            ? "Upcoming schedule"
            : new Date(first).toLocaleDateString("en", {
                timeZone: "UTC",
                month: "long",
                year: "numeric",
              })}{" "}
          {(week || upcoming) && " · " + dates[0] + " – " + dates.at(-1)}
        </h2>
        {!upcoming && (
          <div className="actions">
            <button className="outline" onClick={() => F(shift(-1))}>
              ← Previous
            </button>
            <button className="outline" onClick={() => F(today)}>
              Today
            </button>
            <button className="outline" onClick={() => F(shift(1))}>
              Next →
            </button>
          </div>
        )}
      </header>
      <div className="tabs">
        {["Month", "Week", "List", "Next 90 days"].map((x) => (
          <button
            key={x}
            className={mode === x ? "active" : ""}
            onClick={() => M(x)}
          >
            {x}
          </button>
        ))}
      </div>
      <p>
        {zone} ·{" "}
        {library
          ? ["Published", "Scheduled"]
              .map((x) => videos.filter((v) => v.status === x).length + " " + x)
              .join(" · ")
          : library === null
            ? "Inventory unavailable"
            : "Loading…"}
      </p>
      {upcoming && (
        <p>
          {dates[0]} – {dates.at(-1)} ·{" "}
          {library
            ? dates.length - grouped.size + " dates without a scheduled upload"
            : "Checking scheduled uploads"}
        </p>
      )}
      {!upcoming && (
        <label>
          <input type="checkbox" checked={hidden} onChange={() => P(!hidden)} />{" "}
          Include private and unlisted uploads
        </label>
      )}
      <div className={agenda ? "agenda" : "planner"}>
        {!agenda &&
          ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
            <b key={d}>{d}</b>
          ))}
        {dates.map((d, i) => {
          const items = grouped.get(d) || [];
          if (upcoming && !items.length) return null;
          return (
            <div
              className={d === today ? "today" : ""}
              key={d}
              style={{
                gridColumn: i ? undefined : new Date(first).getUTCDay() + 1,
              }}
            >
              <b>{agenda ? d : d.slice(-2)}</b>
              {!items.length && <sub>—</sub>}
              {items.map((v) => (
                <button
                  className={v.status}
                  title={v.title}
                  key={v.id}
                  onClick={() => open(v.id)}
                >
                  <Thumb url={v.thumbnail} />
                  <span>{v.title}</span>
                  <small>
                    {v.status} ·{" "}
                    {new Date(v.published!).toLocaleTimeString(undefined, {
                      timeZone: zone,
                      timeStyle: "short",
                    })}
                  </small>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </article>
  );
}
export function Earn({
  subs,
  prefs,
  hours,
  edit,
}: {
  subs?: number;
  prefs: Pref;
  hours?: number;
  edit: (n: number) => void;
}) {
  return (
    <article>
      <h2>Partner Program · targets</h2>
      <div className="duo">
        {[subs, hours].map((v, i) => {
          const goal = Number(i ? prefs.hours : prefs.subs);
          return (
            <div key={i} className="centered">
              <Ring
                parts={v == null ? [] : [Math.min(goal, v)]}
                total={goal}
                caption={
                  goal > 0 && v != null ? display((v * 100) / goal) + "%" : "—"
                }
              />
              <b>{i ? "Eligible hours · manual" : "Subscribers · rounded"}</b>
              <p>
                {display(v)} / {display(goal)} ·{" "}
                {v != null && goal > 0 ? display(Math.max(0, goal - v)) : "—"}{" "}
                remaining
              </p>
            </div>
          );
        })}
      </div>
      <form
        className="actions"
        onSubmit={(e) => {
          e.preventDefault();
          edit(Number(new FormData(e.currentTarget).get("hours")));
        }}
      >
        <input
          name="hours"
          className="outline"
          type="number"
          placeholder="Studio Earn · eligible hours"
          min="0"
          required
          step="any"
        />
        <button className="outline">Use Studio value</button>
      </form>
      <p>
        For this selection only. Check Studio Earn for the rolling eligibility
        window and other requirements. No forecast without a verified history of
        eligible hours.
      </p>
    </article>
  );
}
