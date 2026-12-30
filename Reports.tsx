import { useState } from "react";
import { bulk, type Api, type Row, type Period } from "./analytics";
import { parseBulk, parseStudio, combine, type FileSet } from "./bulk";

type Catalog = Awaited<ReturnType<Api["catalog"]>>;
async function readFiles(
  api: Api,
  job: string,
  unit: string,
  N: (s: string) => void,
  p?: Period,
) {
  const reports = await api.catalog("reports", job);
  const latest = new Map<string, Catalog[number]>();
  for (const r of reports) {
    if (!r.downloadUrl || !r.startTime) continue;
    const date = r.startTime.slice(0, 10);
    if (p && (date < p.start || date > p.end)) continue;
    const prev = latest.get(date);
    if (!prev || (prev.createTime || "") < (r.createTime || ""))
      latest.set(date, r);
  }
  let failed = 0,
    received: FileSet[] = [];
  for (const report of latest.values()) {
    api.check();
    try {
      received.push(
        ...parseBulk(
          await api.download(report.downloadUrl!),
          "Reporting API",
          unit,
          api.profile.id,
        ),
      );
    } catch {
      api.check();
      failed++;
    }
    N("Read " + received.length + " daily files · " + failed + " failed");
  }
  api.check();
  return { received, failed };
}
export async function automatic(api: Api) {
  const jobs = await api.catalog("jobs");
  let files: FileSet[] = [],
    failed = 0;
  for (const j of jobs
    .filter((j) =>
      /^channel_(reach_basic|subtitles|end_screens)_a\d+$/.test(
        j.reportTypeId || "",
      ),
    )
    .sort((a, b) => (a.createTime || "").localeCompare(b.createTime || ""))) {
    try {
      const r = await readFiles(api, j.id, "Percent", () => {});
      files = combine(files, r.received);
      failed += r.failed;
    } catch {
      api.check();
      failed++;
    }
  }
  return { files, failed };
}
export function Imports({
  api,
  p,
  files,
  setFiles,
  studio,
  setStudio,
}: {
  api: Api;
  p: Period;
  files: FileSet[];
  setFiles: (f: FileSet[]) => void;
  studio: Row[];
  setStudio: (r: Row[]) => void;
}) {
  const [types, T] = useState<Catalog>(),
    [jobs, J] = useState<Catalog>([]),
    [job, S] = useState(""),
    [unit, U] = useState("Percent"),
    [note, N] = useState(""),
    [busy, B] = useState(false);
  const supported = (id: string) =>
    /^channel_(reach_basic|subtitles|end_screens)_a\d+$/.test(id);
  const [review, R] = useState(false);
  const family = (x: string) => x.replace(/_a\d+$/, "");
  const pending = [
    ...new Map(
      (types || [])
        .filter(
          (t) =>
            supported(t.id) &&
            !jobs.some((j) => family(j.reportTypeId || "") === family(t.id)),
        )
        .sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }))
        .map((t) => [family(t.id), t.id]),
    ).values(),
  ];
  const match = jobs.filter((x) => supported(x.reportTypeId || ""));
  async function run(task: () => Promise<string>) {
    B(true);
    N("Reading…");
    try {
      N(await task());
    } catch {
      N(
        "Read failed. Check channel, dates, headers and units. Browser restrictions may prevent direct downloads. Check existing jobs before retrying.",
      );
    } finally {
      B(false);
    }
  }
  async function discover() {
    const [types, jobs] = await Promise.all([
      api.catalog("reportTypes"),
      api.catalog("jobs"),
    ]);
    T(types);
    J(jobs);
    S("");
    return types.length + " report types · " + jobs.length + " existing jobs";
  }
  async function load() {
    const { received, failed } = await readFiles(api, job, unit, N, p);
    setFiles(combine(files, received));
    return (
      received.length +
      " days read · " +
      failed +
      " failed · " +
      (failed
        ? "Try local CSV if CORS blocks the download."
        : "Older days may have expired.")
    );
  }
  return (
    <>
      <article>
        <h2>{api.profile.name} · Reporting API</h2>
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              R(false);
              const result = await discover();
              R(true);
              return result;
            })
          }
        >
          Enable Automatic Reports
        </button>
        {review && (
          <article>
            {pending.length ? (
              <>
                <h2>Confirm recurring reports for {api.profile.name}</h2>
                <p>{pending.join(" · ")}</p>
                <p>
                  This creates daily reporting jobs at Google. It cannot change
                  your videos. Files may take 48 hours to appear.
                </p>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      R(false);
                      const count = await api.enable(pending);
                      await discover();
                      return (
                        count +
                        " jobs created. Reconnect later to collect files."
                      );
                    })
                  }
                >
                  Confirm creation as owner
                </button>{" "}
                <button className="outline" onClick={() => R(false)}>
                  Cancel
                </button>
              </>
            ) : (
              <p>No missing supported jobs found.</p>
            )}
          </article>
        )}
        <p>
          Existing daily files load on sign-in. Automatic imports use the
          documented percentage unit. Use manual loading to override units.
          Download private exports before files expire (typically 30 days for
          backfill and 60 for regular reports).
        </p>
        <p>
          Reach, end screens and subtitle files stay in this tab until logout.
          Each new daily file replaces that report type for the same day. Only
          import complete daily reports.
        </p>
        <div className="actions">
          <button
            className="outline"
            disabled={busy}
            onClick={() => run(discover)}
          >
            Discover reports and jobs
          </button>
          <label>
            Source CTR unit{" "}
            <select
              className="native"
              value={unit}
              onChange={(e) => U(e.target.value)}
            >
              <option>Percent</option>
              <option>Fraction</option>
            </select>
          </label>
        </div>
        <p>
          For a 5% click rate, choose Percent if the source contains 5 or
          Fraction if it contains 0.05. Values are never guessed.
        </p>
        {types && (
          <>
            <details>
              <summary>Available report types</summary>
              {types.map((x) => (
                <p key={x.id}>
                  {x.name} · {x.id} ·{" "}
                  {jobs.some((j) => j.reportTypeId === x.id)
                    ? "Job found"
                    : "No existing job"}
                </p>
              ))}
            </details>
            {match.length ? (
              <div className="actions">
                <select
                  className="native"
                  aria-label="Reporting job"
                  onChange={(e) => S(e.target.value)}
                  value={job}
                >
                  <option value="">Choose existing job</option>
                  {match.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name} · {j.reportTypeId}
                    </option>
                  ))}
                </select>
                <button
                  className="primary"
                  disabled={busy || !job}
                  onClick={() => run(load)}
                >
                  Read selected period
                </button>
              </div>
            ) : (
              <p>
                No compatible job found. New jobs require separate approval.
              </p>
            )}
          </>
        )}
        <p>
          Files can take 48 hours to appear. New jobs normally backfill 30 days.
          Historical files expire after 30 days and regular files after 60 days.
        </p>
        <label>
          Import reach basic, end screens or subtitles CSV
          <input
            className="row"
            type="file"
            multiple
            accept=".csv"
            disabled={busy}
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              e.target.value = "";
              run(async () => {
                const added: FileSet[] = [];
                for (const f of list) {
                  if (f.size > 32000000) throw Error();
                  added.push(
                    ...parseBulk(
                      await f.text(),
                      "Local Reporting CSV",
                      unit,
                      api.profile.id,
                    ),
                  );
                }
                api.check();
                setFiles(combine(files, added));
                return added.length + " daily files imported.";
              });
            }}
          />
        </label>
        <p>
          {bulk
            .map(
              (k) =>
                k + " · " + files.filter((f) => f.kind === k).length + " days",
            )
            .join("   /   ")}
        </p>
        <div role="status">{note}</div>
      </article>
      <article>
        <h2>Manual Studio data</h2>
        <p>
          Use this for unique, new, returning, casual and regular viewers,
          online hours, viewing overlap or monetization eligibility. Copy Studio
          values into the template for this exact period. Replace the example
          row. Manual values stay separate from API results.
        </p>
        <a
          download="Studio-template.csv"
          href={
            "data:text/csv;charset=utf-8," +
            encodeURIComponent(
              "channel_id,start,end,metric,value,unit\r\n" +
                api.profile.id +
                "," +
                p.start +
                "," +
                p.end +
                ",Unique viewers,,people",
            )
          }
        >
          Download CSV template
        </a>
        <label className="row">
          Import Studio CSV
          <input
            type="file"
            disabled={busy}
            accept=".csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f)
                run(async () => {
                  if (f.size > 2000000) throw Error();
                  const rows = parseStudio(await f.text(), p, api.profile.id);
                  api.check();
                  setStudio([
                    ...studio.filter(
                      (r) => r.start !== p.start || r.end !== p.end,
                    ),
                    ...rows,
                  ]);
                  return rows.length + " manual rows saved in memory.";
                });
            }}
          />
        </label>
        <button
          disabled={busy}
          onClick={() => {
            setFiles([]);
            setStudio([]);
            N("Imported data cleared.");
          }}
        >
          Clear all imported data
        </button>
      </article>
    </>
  );
}
