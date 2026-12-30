import {
  channelOnly,
  singleVideo,
  segmentTime,
  comparisons,
  derived,
  master,
  specs,
  previous,
  periods,
  type Reader,
  type Period,
  type Row,
  type Result,
  bulk,
} from "./analytics";
import { filesFor, byVideo, reach, type FileSet } from "./bulk";
import type { Video } from "./youtube";
export async function assemble({
  reader,
  period,
  items,
  paid,
  selected,
  snapshot,
  files,
  studio,
  check,
  progress,
  mode,
}: {
  reader: Reader;
  period: Period;
  items: Video[] | undefined;
  paid: boolean;
  selected?: Video;
  snapshot: Row;
  files: FileSet[];
  studio: Row[];
  check: () => void;
  progress: (v: string) => void;
  mode: string;
}) {
  const id = selected?.id || "",
    videos = selected ? [selected] : items || [];
  const results: Record<string, Result> = {};
  const coverage: Row[] = [];
  const previousPeriod = previous(period);
  function add(name: string, r: Result) {
    results[name] = r;
    coverage.push({ report: name, rows: r.rows.length, coverage: r.note });
  }
  const masterOnly = mode === "csv";
  const names = masterOnly
    ? ["Videos", "Video revenue"]
    : Object.keys(specs).filter(
        (n) =>
          !(id && channelOnly.includes(n)) && !(!id && singleVideo.includes(n)),
      );
  for (const name of names) {
    check();
    progress(
      Math.floor((names.indexOf(name) * 20) / names.length) +
        "% · Reading " +
        name,
    );
    add(name, await reader.get(name, period, id));
  }
  for (const name of bulk) add(name, filesFor(files, name, period, id));
  if (!masterOnly)
    for (const name of ["Overview", "Revenue"])
      add("Previous " + name, await reader.get(name, previousPeriod, id));
  const rows = (k: string) => results[k]?.rows || [];
  const performance = new Map(rows("Videos").map((r) => [r.video, r]));
  const revenue = new Map(rows("Video revenue").map((r) => [r.video, r]));
  const retention: Row[] = [],
    retentionCoverage: Row[] = [];
  const omissions: Row[] = [];
  const videoRows: Row[] = [];
  for (let start = 0; start < videos.length; start += 3) {
    await Promise.all(
      videos.slice(start, start + 3).map(async (v, j) => {
        const i = start + j;
        check();

        progress(
          Math.floor(20 + (75 * i) / videos.length) +
            "% · Video " +
            (i + 1) +
            " of " +
            videos.length,
        );
        const details: Row = { video: v.id, title: v.title };
        if (v.status !== "Unavailable" && v.status !== "Scheduled") {
          const need = !performance.has(v.id);
          if (need) {
            const r = await reader.get("Overview", period, v.id);
            if (r.rows.length)
              performance.set(v.id, { ...r.rows[0], video: v.id });
            else
              omissions.push({
                video: v.id,
                report: "Performance",
                coverage: r.note,
              });
          }
          if (paid && !revenue.has(v.id)) {
            const r = await reader.get("Revenue", period, v.id);
            if (r.rows.length) revenue.set(v.id, { ...r.rows[0], video: v.id });
            else
              omissions.push({
                video: v.id,
                report: "Revenue",
                coverage: r.note,
              });
          }
          if (!masterOnly) {
            const r = await reader.get("Retention", period, v.id);
            const ratios = r.rows.filter(
              (x) =>
                typeof x.audienceWatchRatio === "number" ||
                typeof x.watchPercent === "number",
            ).length;
            retentionCoverage.push({
              ...details,
              segments: r.rows.length,
              watchRatioSegments: ratios,
              coverage: r.note,
            });
            if (!ratios)
              omissions.push({
                video: v.id,
                report: "Retention",
                coverage: r.note,
              });
            for (const row of r.rows)
              retention.push({ video: v.id, ...segmentTime(row, v.duration) });
          }
        }
        if (!masterOnly && ["Unavailable", "Scheduled"].includes(v.status))
          retentionCoverage.push({
            ...details,
            coverage: "Skipped · " + v.status,
          });
        videoRows.push(
          derived({
            ...details,
            ...performance.get(v.id),
            ...revenue.get(v.id),
          }),
        );
      }),
    );
  }
  progress("96% · Building worksheets");
  await new Promise((resolve) => setTimeout(resolve, 20));
  check();
  const meta = {
    scope: id ? "Video" : "Channel",
    channel: snapshot.channel,
    channelId: snapshot.channelId,
    selectedVideo: id || undefined,
    generatedUTC: new Date().toISOString(),
    ...period,
    timezone: "America/Los_Angeles",
    currency: "USD",
  };
  const all: Row[] = master(
    videos,
    [...performance.values()],
    [...revenue.values()],
    byVideo(rows(bulk[0])),
  ).map((r) => ({
    ...r,
    ...meta,
    sourceDefinitions:
      "Data API metadata and lifetime counts · Analytics period views, hours and subscriptions · Reporting API thumbnail reach · blanks unavailable",
    reachCoverage: results[bulk[0]].note,
    performanceCoverage:
      r.views == null ? "No period views returned" : "Period views available",
    publishedNewYork: r.published
      ? new Date(String(r.published)).toLocaleString("sv-SE", {
          timeZone: "America/New_York",
        })
      : undefined,
  }));
  const daily = rows("Daily");
  const summary = derived({ ...rows("Overview")[0], ...rows("Revenue")[0] });
  const prior = derived({
    ...rows("Previous Overview")[0],
    ...rows("Previous Revenue")[0],
  });
  const views = rows("Countries")
    .slice()
    .sort((a, b) => Number(b.views) - Number(a.views));
  coverage.unshift(
    {
      report: "Video inventory",
      rows: videos.length,
      coverage: items
        ? "Data API · accessible uploads. Uploads playlist date is not an exact upload time."
        : "Inventory unavailable",
    },
    { report: "Latest activity", coverage: daily.at(-1)?.day || "Unavailable" },
    {
      report: "Audience retention",
      rows: retention.length,
      coverage:
        "Per-video segment requests with watch ratio fallback. See Retention Coverage for missing, partial and skipped results.",
    },
    {
      report: "Manual Studio",
      rows: id ? 0 : studio.length,
      coverage:
        "Optional manual import. Unique viewers, returning viewers and YPP eligibility require Studio.",
    },
  );
  const sheets: Record<string, Row[]> = {
    "Channel Summary": [
      meta,
      { scope: "Channel snapshot", ...snapshot },
      {
        ...summary,
        ...reach(rows(bulk[0])),
        reachCoverage: results[bulk[0]].note,
      },
    ],
    "All Videos": all,
    "Daily Performance": daily,
    "Video Performance": videoRows.sort(
      (a, b) => Number(b.views ?? -1) - Number(a.views ?? -1),
    ),
    "Impressions and CTR": rows(bulk[0]),
    "Audience Retention": retention,
    "Retention Coverage": retentionCoverage,
    "Traffic Sources": rows("Traffic sources"),
    "Search Terms": rows("Search terms"),
    "Suggested Videos": rows("Suggested videos"),
    "Audience Geography": views,
    Demographics: rows("Demographics"),
    "Devices and Operating Systems": rows("Device combinations"),
    "Subscriber Growth": daily.map(
      ({ day, subscribersGained, subscribersLost, netSubscribers }) => ({
        day,
        subscribersGained,
        subscribersLost,
        netSubscribers,
      }),
    ),
    Comments: daily.map(({ day, comments }) => ({ day, comments })),
    "End Screens": rows("End screens"),
    Playlists: rows("Playlists"),
    "Publishing Schedule": all.filter((v) => v.status === "Scheduled"),
    Revenue: rows("Daily revenue"),
    "Period Comparisons": comparisons(summary, prior).map((r) => ({
      ...r,
      previousStart: previousPeriod.start,
      previousEnd: previousPeriod.end,
    })),
    "Content Categories": videos.map(({ id, title, categoryId }) => ({
      video: id,
      title,
      categoryId,
    })),
    "Monetization Progress": [
      {
        eligibleHours: "Unavailable from Analytics. See Studio Earn.",
        ordinaryWatchHours: summary.watchHours,
        ...rows("Revenue")[0],
      },
    ],
    "Data Coverage": coverage,
    "Missing video data": omissions,
    "Manual Studio": id ? [] : studio,
    Definitions: Object.entries({
      "Reporting period":
        "Inclusive Pacific dates. API reports can lag. No row or blank means unavailable, never implied zero.",
      Sources:
        "Data API for metadata and lifetime counts. Analytics API for period activity. Reporting files for reach, subtitles and end screens. Studio rows are manual.",
      views:
        "Period views. Engaged views use a separate definition for Shorts.",
      watchHours:
        "Derived from estimatedMinutesWatched / 60. Not YPP eligibility.",
      netSubscribers:
        "Derived gains minus losses. Per-video counts may not sum to channel totals.",
      averageViewDuration:
        "Seconds. Average view percentage and viewer share are percentages.",
      audienceWatchRatio:
        "Segment views divided by video views. Replays may exceed 1. Relative retention compares similar lengths.",
      ctrPercent:
        "Thumbnail click rate in percentage points. Aggregate weighted by reported impressions only.",
      revenuePer1000ViewsUSD:
        "Derived USD estimated revenue per 1000 total views, not Studio Shorts RPM. CPM is per thousand ad impressions.",
      "period comparisons":
        "Adjacent requested windows, potentially partial. Percent change omitted for zero or unavailable baseline.",
      weeks: "Monday start. Only reported daily counts are added.",
      viewerPercentage:
        "Reported share for demographic group, percentage points. Population may exclude signed-out views.",
      retention:
        "positionPercent and watchPercent are ratios multiplied by 100. segmentEndSeconds uses the video duration.",
      reachDays:
        "Days with matching reach rows. Missing dates do not count as zero.",
      adImpressions:
        "Ad impressions are different from thumbnail impressions. CPM uses ad impressions and playbackBasedCpm uses monetized playbacks.",
      comments: "Counts only. No comment text or authors collected.",
    }).map(([field, definition]) => ({ field, definition })),
  };
  if (!id) {
    const ids = new Set(videos.map((v) => v.id));
    const ranked = rows("Videos").filter((r) => !ids.has(String(r.video)));
    if (ranked.length) sheets["Unmatched ranked videos"] = ranked;
  }
  for (const unit of ["Weekly", "Monthly", "Annual"]) {
    sheets[unit] = periods(daily, unit);
    sheets[unit + " Revenue"] = periods(rows("Daily revenue"), unit);
  }
  for (const k of [...Object.keys(specs), "Subtitles"])
    if (
      ![
        ...Object.keys(sheets),
        "Daily",
        "Overview",
        "Videos",
        "Retention",
        "Countries",
        "Daily revenue",
        "Device combinations",
        "Video revenue",
        "Previous Overview",
      ].some((s) => s.toLowerCase() === k.toLowerCase()) &&
      rows(k).length
    )
      sheets[k] = rows(k);
  return sheets;
}
