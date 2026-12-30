import { useState } from "react";
import { day, iso, type Row } from "./analytics";
import { Thumb, Ring } from "./Premium";
import { display } from "./Insights";
import { expectedChannel, type Video } from "./youtube";
const choices = {
  interval: ["15", "5", "10", "30", "60", "0"],
  range: ["28", "7", "90", "365", "life", "launch"],
  zone: ["America/Los_Angeles", "America/New_York", "UTC"],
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
const store = "cc4." + expectedChannel;
export function loadPrefs() {
  const result = { ...defaults };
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
export function saveTheme(appearance: string) {
  try {
    localStorage.setItem(store, JSON.stringify({ ...loadPrefs(), appearance }));
  } catch {}
}
export function Settings({
  prefs,
  change,
}: {
  prefs: Pref;
  change: (p: Pref) => void;
}) {
  const [saved, S] = useState("");
  return (
    <article>
      <h2>Device preferences</h2>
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
                appearance: loadPrefs().appearance,
                [k]: value,
              };
              change(next);
              try {
                localStorage.setItem(store, JSON.stringify(next));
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
  const local = (d: Date) =>
    new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(d);
  const today = local(new Date()),
    [focus, F] = useState(today),
    [mode, M] = useState("Month"),
    [hidden, P] = useState(false);
  const week = mode === "Week",
    first = week
      ? Date.parse(focus) - day * new Date(focus).getUTCDay()
      : Date.parse(focus.slice(0, 7) + "-01");
  const shift = (n: number) => {
    const d = new Date(first);
    return iso(week ? first + 7 * n * day : d.setUTCMonth(d.getUTCMonth() + n));
  };
  const dates = Array.from(
    { length: (Date.parse(shift(1)) - first) / day },
    (_, i) => iso(first + i * day),
  );
  const videos = (library || [])
    .filter(
      (v) =>
        v.published &&
        (hidden || ["Scheduled", "Published"].includes(v.status)) &&
        dates.includes(local(new Date(v.published))),
    )
    .sort((a, b) => String(a.published).localeCompare(String(b.published)));
  return (
    <article>
      <header>
        <h2>
          {new Date(first).toLocaleDateString("en", {
            timeZone: "UTC",
            month: "long",
            year: "numeric",
          })}{" "}
          {week && " · " + dates[0] + " – " + dates.at(-1)}
        </h2>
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
      </header>
      <div className="tabs">
        {["Month", "Week", "List"].map((x) => (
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
      <label>
        <input type="checkbox" checked={hidden} onChange={() => P(!hidden)} />{" "}
        Include private and unlisted uploads
      </label>
      <div className={mode === "List" ? "agenda" : "planner"}>
        {mode !== "List" &&
          ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
            <b key={d}>{d}</b>
          ))}
        {dates.map((d, i) => {
          const items = videos.filter(
            (v) => local(new Date(v.published!)) === d,
          );
          return (
            <div
              className={d === today ? "today" : ""}
              key={d}
              style={{
                gridColumn: i ? undefined : new Date(first).getUTCDay() + 1,
              }}
            >
              <b>{mode === "List" ? d : d.slice(-2)}</b>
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
