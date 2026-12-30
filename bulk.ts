import Papa from "papaparse";

import { bulk, day, iso, type Period, type Row } from "./analytics";
export type FileSet = {
  kind: string;
  date: string;
  source: string;
  rows: Row[];
};
function number(value: string) {
  if (!value?.trim()) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw Error();
  return n;
}
export function parseBulk(
  csv: string,
  source: string,
  unit: string,
  expectedChannel: string,
): FileSet[] {
  const parsed = Papa.parse<Record<string, string>>(
    csv.trim().replace(/^\uFEFF/, ""),
    { header: true, skipEmptyLines: "greedy" },
  );
  const fields = parsed.meta.fields || [];
  if (
    parsed.errors.length ||
    !parsed.data.length ||
    !fields.includes("channel_id") ||
    !fields.includes("video_id")
  )
    throw Error();
  const kind = fields.includes("video_thumbnail_impressions")
    ? bulk[0]
    : fields.includes("end_screen_element_clicks")
      ? bulk[1]
      : fields.includes("subtitle_language")
        ? bulk[2]
        : "";
  if (
    !kind ||
    fields.includes("traffic_source_type") ||
    fields.includes("device_type")
  )
    throw Error();
  const groups = new Map<string, Row[]>();
  const seen = new Set<string>();
  for (const x of parsed.data) {
    const date = x.date?.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
    if (
      x.channel_id !== expectedChannel ||
      !date ||
      iso(Date.parse(date)) !== date ||
      !x.video_id
    )
      throw Error();
    const r: Row = { date, video: x.video_id };
    if (kind === bulk[0]) {
      const key = date + "|" + x.video_id;
      if (seen.has(key)) throw Error();
      seen.add(key);
      r.impressions = number(x.video_thumbnail_impressions);
      const ctr = number(x.video_thumbnail_impressions_ctr);
      if (r.impressions == null || !Number.isSafeInteger(r.impressions))
        throw Error();
      if (ctr != null) {
        r.ctrPercent = ctr * (unit === "Fraction" ? 100 : 1);
        if (r.ctrPercent > 100) throw Error();
      }
    } else {
      for (const k of [
        "country_code",
        "subscribed_status",
        "live_or_on_demand",
        "end_screen_element_id",
        "end_screen_element_type",
        "subtitle_language",
        "subtitle_language_autotranslated",
      ])
        if (x[k]) r[k] = x[k];
      for (const k of [
        "views",
        "engaged_views",
        "watch_time_minutes",
        "average_view_duration_seconds",
        "average_view_duration_percentage",
        "end_screen_element_clicks",
        "end_screen_element_impressions",
        "end_screen_element_click_rate",
      ])
        if (k in x) r[k] = number(x[k]);
    }
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date)!.push(r);
  }
  return Array.from(groups, ([date, rows]) => ({
    kind,
    date,
    source: source + (kind === bulk[0] ? " · CTR input " + unit : ""),
    rows,
  }));
}
export function combine(current: FileSet[], incoming: FileSet[]) {
  const map = new Map<string, FileSet>();
  for (const item of [...current, ...incoming])
    map.set(item.kind + "|" + item.date, item);
  return [...map.values()];
}
export function reach(rows: Row[]): Row {
  if (!rows.length) return {};
  let impressions = 0,
    weighted = 0,
    valid = true;
  for (const row of rows) {
    const n = Number(row.impressions);
    impressions += n;
    if (n && row.ctrPercent == null) valid = false;
    else if (n) weighted += n * Number(row.ctrPercent);
  }
  return {
    impressions,
    ctrPercent: impressions && valid ? weighted / impressions : undefined,
  };
}
export function byVideo(rows: Row[]) {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = String(row.video);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }
  return Array.from(groups, ([video, values]) => ({
    video,
    ...reach(values),
    reachDays: values.length,
  }));
}
export function filesFor(
  files: FileSet[],
  kind: string,
  p: Period,
  video = "",
) {
  const selected = files
    .filter((f) => f.kind === kind && f.date >= p.start && f.date <= p.end)
    .sort((a, b) => a.date.localeCompare(b.date));
  const rows = selected.flatMap((f) =>
    video ? f.rows.filter((x) => x.video === video) : f.rows,
  );
  const count = new Set(rows.map((x) => x.date)).size;
  const total = 1 + (Date.parse(p.end) - Date.parse(p.start)) / day;
  const sources = [...new Set(selected.map((x) => x.source))].join(", ");
  return {
    rows,
    note: count
      ? count +
        " of " +
        total +
        " days with rows · " +
        sources +
        " · " +
        rows[0].date +
        " – " +
        rows.at(-1)?.date +
        (count < total ? " · partial coverage" : "")
      : "Unavailable · no matching bulk rows for these dates",
  };
}
export function parseStudio(
  csv: string,
  p: Period,
  expectedChannel: string,
): Row[] {
  const result = Papa.parse<Record<string, string>>(csv.trim(), {
    header: true,
    skipEmptyLines: "greedy",
  });
  if (result.errors.length || !result.data.length) throw Error();
  return result.data.map((r) => {
    if (
      r.channel_id !== expectedChannel ||
      r.start !== p.start ||
      r.end !== p.end ||
      !r.metric ||
      !r.value ||
      !r.unit
    )
      throw Error();
    return {
      source: "Manual · Studio",
      start: p.start,
      end: p.end,
      metric: r.metric,
      value: /^-?\d+(\.\d+)?$/.test(r.value) ? Number(r.value) : r.value,
      unit: r.unit,
    };
  });
}
