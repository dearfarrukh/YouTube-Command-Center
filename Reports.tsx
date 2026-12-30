import { useState } from "react";
import { bulk, type Api, type Row, type Period } from "./analytics";
import { parseBulk, parseStudio, combine, type FileSet } from "./bulk";
import { expectedChannel } from "./youtube";
type Catalog = Awaited<ReturnType<Api["catalog"]>>;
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
  const match = jobs.filter((x) => supported(x.reportTypeId || ""));
  async function run(task: () => Promise<string>) {
    B(true);
    N("Reading…");
    try {
      N(await task());
    } catch {
      N(
        "Read failed. Check channel, dates, headers and units. Browser restrictions may prevent direct downloads. No job was created.",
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
    const reports = await api.catalog("reports", job);
    const latest = new Map<string, Catalog[number]>();
    for (const r of reports) {
      if (!r.downloadUrl || !r.startTime) continue;
      const date = r.startTime.slice(0, 10);
      if (date < p.start || date > p.end) continue;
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
          ),
        );
      } catch {
        api.check();
        failed++;
      }
      N("Read " + received.length + " daily files · " + failed + " failed");
    }
    api.check();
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
        <h2>Reporting API</h2>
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
                    ...parseBulk(await f.text(), "Local Reporting CSV", unit),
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
                expectedChannel +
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
                  const rows = parseStudio(await f.text(), p);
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
