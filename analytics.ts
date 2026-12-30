import type { session, Video } from "./youtube";
export type Api = ReturnType<typeof session>;
export type Row = Record<string, string | number | undefined>;
export type Period = { start: string; end: string };
export type Result = { rows: Row[]; note: string };
export const day = 86400000;
export const iso = (n: number) => new Date(n).toISOString().slice(0, 10);
export const pacific = (d: Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Los_Angeles" }).format(
    d,
  );
export function previous(p: Period) {
  const start = Date.parse(p.start);
  return {
    start: iso(2 * start - Date.parse(p.end) - day),
    end: iso(start - day),
  };
}
const watch = "views,engagedViews,estimatedMinutesWatched";
const basic = watch + ",averageViewDuration,averageViewPercentage";
const full =
  basic +
  ",likes,dislikes,comments,shares,subscribersGained,subscribersLost,videosAddedToPlaylists,videosRemovedFromPlaylists,redViews,estimatedRedMinutesWatched";
const revenue =
  "estimatedRevenue,estimatedAdRevenue,grossRevenue,estimatedRedPartnerRevenue,monetizedPlaybacks,playbackBasedCpm,adImpressions,cpm";
type Spec = [string, string, string?, number?, string?];
export const retentionFilters: Record<string, string> = {
  "Organic retention": "audienceType==ORGANIC",
  "In-stream retention": "audienceType==AD_INSTREAM",
  "Display ad retention": "audienceType==AD_INDISPLAY",
  "Subscribed retention": "subscribedStatus==SUBSCRIBED",
  "Unsubscribed retention": "subscribedStatus==UNSUBSCRIBED",
};
export const singleVideo = [
  "Retention",
  "Concurrent viewers",
  ...Object.keys(retentionFilters),
];
export const specs: Record<string, Spec> = {
  Overview: ["", full],
  Daily: ["day", full, "day"],
  Videos: ["video", full, "-views", 200],
  Revenue: ["", revenue],
  "Daily revenue": ["day", revenue, "day"],
  "Video revenue": ["video", "estimatedRevenue", "-estimatedRevenue", 200],
  "Ad types": ["adType", "grossRevenue,adImpressions,cpm"],
  Countries: ["country", full],
  "US states": ["province", basic, undefined, undefined, "country==US"],
  Cities: ["city,country", basic, "-views", 250],
  "US markets": ["dma", basic, undefined, undefined, "country==US"],
  Demographics: ["ageGroup,gender", "viewerPercentage"],
  Age: ["ageGroup", "viewerPercentage"],
  Gender: ["gender", "viewerPercentage"],
  Devices: ["deviceType", watch],
  "Operating systems": ["operatingSystem", watch],
  "Device combinations": ["deviceType,operatingSystem", watch],
  "Subscription status": [
    "subscribedStatus",
    watch + ",averageViewDuration,averageViewPercentage,likes,shares",
  ],
  "Content formats": ["creatorContentType", watch + ",averageViewDuration"],
  "Live vs on demand": ["liveOrOnDemand", watch + ",averageViewDuration"],
  "YouTube products": ["youtubeProduct", watch + ",averageViewDuration"],
  "Playback locations": ["insightPlaybackLocationType", watch],
  "Embedded players": [
    "insightPlaybackLocationDetail",
    watch,
    "-views",
    25,
    "insightPlaybackLocationType==EMBEDDED",
  ],
  "Traffic sources": ["insightTrafficSourceType", watch],
  ...Object.fromEntries(
    Object.entries({
      "Search terms": "YT_SEARCH",
      "Suggested videos": "RELATED_VIDEO",
      External: "EXT_URL",
      "End screen referrals": "END_SCREEN",
      Hashtags: "HASHTAGS",
      Notifications: "NOTIFICATION",
      "Channel pages": "YT_CHANNEL",
      Remixes: "VIDEO_REMIXES",
      "Sound pages": "SOUND_PAGE",
      "YouTube pages": "YT_OTHER_PAGE",
      "Subscriber feeds": "SUBSCRIBER",
      "Watch together": "WATCH_WITH",
      "Campaign cards": "CAMPAIGN_CARD",
      Advertising: "ADVERTISING",
    }).map(([key, value]) => [
      key,
      [
        "insightTrafficSourceDetail",
        watch,
        "-views",
        25,
        "insightTrafficSourceType==" + value,
      ] as Spec,
    ]),
  ),
  Sharing: ["sharingService", "shares"],
  Cards: [
    "",
    "cardClickRate,cardTeaserClickRate,cardImpressions,cardTeaserImpressions,cardClicks,cardTeaserClicks",
  ],
  Playlists: [
    "playlist",
    "playlistViews,playlistStarts,playlistSaves,playlistAverageViewDuration,playlistEstimatedMinutesWatched,averageTimeInPlaylist,viewsPerPlaylistStart",
    "-playlistViews",
    200,
  ],
  Retention: [
    "elapsedVideoTimeRatio",
    "audienceWatchRatio,relativeRetentionPerformance,startedWatching,stoppedWatching,totalSegmentImpressions",
  ],
  ...Object.fromEntries(
    Object.entries(retentionFilters).map(([key, filter]) => [
      key,
      [
        "elapsedVideoTimeRatio",
        "audienceWatchRatio,relativeRetentionPerformance",
        undefined,
        undefined,
        filter,
      ] as Spec,
    ]),
  ),
  "Concurrent viewers": [
    "livestreamPosition",
    "averageConcurrentViewers,peakConcurrentViewers",
  ],
  "Membership cancellations": [
    "membershipsCancellationSurveyReason",
    "membershipsCancellationSurveyResponses",
  ],
};
export const audience = [
  "Countries",
  "US states",
  "Cities",
  "US markets",
  "Demographics",
  "Age",
  "Gender",
  "Devices",
  "Operating systems",
  "Device combinations",
  "Subscription status",
  "Playback locations",
  "Embedded players",
  "YouTube products",
  "Subtitles",
];
export const traffic = [
  "Traffic sources",
  "Search terms",
  "Suggested videos",
  "External",
  "End screen referrals",
  "Advertising",
  "Hashtags",
  "Notifications",
  "Channel pages",
  "Remixes",
  "Sound pages",
  "YouTube pages",
  "Subscriber feeds",
  "Watch together",
  "Campaign cards",
  "Playback locations",
  "Embedded players",
];
export const analytics = [
  "Daily",
  "Videos",
  "Content formats",
  "Live vs on demand",
  "Cards",
  "End screens",
  "Sharing",
  "Playlists",
  "Impressions and CTR",
  "Membership cancellations",
];
export const financial = [
  "Revenue",
  "Daily revenue",
  "Video revenue",
  "Ad types",
];
export const bulk = ["Impressions and CTR", "End screens", "Subtitles"];
export const channelOnly = [
  "Videos",
  "Video revenue",
  "Playlists",
  "Membership cancellations",
];
export function numeric(x: unknown): number | undefined {
  return typeof x === "number" && Number.isFinite(x) ? x : undefined;
}
export function derived(row: Row): Row {
  const a = { ...row },
    minutes = numeric(row.estimatedMinutesWatched),
    g = numeric(row.subscribersGained),
    l = numeric(row.subscribersLost),
    rev = numeric(row.estimatedRevenue),
    v = numeric(row.views);
  if (minutes != null) a.watchHours = minutes / 60;
  if (g != null && l != null) a.netSubscribers = g - l;
  if (v && rev != null) a.revenuePer1000ViewsUSD = (rev * 1000) / v;
  if (typeof row.audienceWatchRatio === "number")
    a.watchPercent = row.audienceWatchRatio * 100;
  if (typeof row.elapsedVideoTimeRatio === "number")
    a.positionPercent = row.elapsedVideoTimeRatio * 100;
  return a;
}
export function reader(api: Api, paid: boolean) {
  const cache = new Map<string, Promise<Result>>();
  let running = 0;
  const queue: (() => void)[] = [];
  async function execute(params: Record<string, string>) {
    if (running >= 3) await new Promise<void>((resolve) => queue.push(resolve));
    else running++;
    try {
      api.check();
      return (await api.query(params)) as Row[];
    } finally {
      const next = queue.shift();
      if (next) next();
      else running--;
    }
  }
  function get(name: string, p: Period, video = ""): Promise<Result> {
    api.check();
    const key = JSON.stringify([name, p.start, p.end, video]);
    const hit = cache.get(key);
    if (hit) return hit;
    const task = load(name, p, video);
    if (cache.size >= 400) cache.delete(cache.keys().next().value!);
    cache.set(key, task);
    return task;
  }
  async function load(name: string, p: Period, video: string): Promise<Result> {
    const missing = (note: string) => ({ rows: [], note });
    if (p.end < "2005-02-14") return missing("No prior YouTube period");
    if (!specs[name]) return missing("Requires a Reporting CSV");
    if (financial.includes(name) && !paid)
      return missing("Monetary access not requested");
    if (
      (video && channelOnly.includes(name)) ||
      (!video && singleVideo.includes(name))
    )
      return missing("Not applicable to selection");
    const [dim, metrics, sort, limit, filter] = specs[name];
    const filters = [video ? "video==" + video : "", filter]
      .filter(Boolean)
      .join(";");
    const params: Record<string, string> = {
      startDate: p.start,
      endDate: p.end,
      metrics,
    };
    if (dim) params.dimensions = dim;
    if (sort) params.sort = sort;
    if (filters) params.filters = filters;
    if (limit) params.maxResults = String(limit);
    let note = limit
      ? "Ranked subset · up to " + limit + " rows"
      : "YouTube Analytics";
    try {
      let rows: Row[];
      try {
        rows = await execute(params);
      } catch {
        api.check();
        if (
          ![
            "Overview",
            "Daily",
            "Videos",
            "Countries",
            "Retention",
            "Revenue",
            "Daily revenue",
          ].includes(name)
        )
          throw Error();
        const groups =
          name === "Retention"
            ? [
                "audienceWatchRatio,relativeRetentionPerformance",
                "startedWatching,stoppedWatching,totalSegmentImpressions",
              ]
            : financial.includes(name)
              ? [
                  "estimatedRevenue",
                  "estimatedAdRevenue,grossRevenue,adImpressions,cpm",
                ]
              : [
                  "views,estimatedMinutesWatched,subscribersGained,subscribersLost",
                  "averageViewDuration,averageViewPercentage",
                  "likes,comments,shares",
                ];
        const map = new Map<string, Row>();
        for (const group of groups) {
          const part = await execute({
            ...params,
            metrics:
              name === "Videos" && !group.startsWith("views,")
                ? "views," + group
                : group,
          }).catch(() => []);
          for (const r of part) {
            const key = String(r[dim]);
            map.set(key, { ...map.get(key), ...r });
          }
        }
        rows = [...map.values()];
        note += " · reduced metric set";
      }
      api.check();
      if (
        name === "Retention" &&
        !rows.some((r) => typeof r.audienceWatchRatio === "number")
      ) {
        const ratios = await execute({
          ...params,
          metrics: "audienceWatchRatio",
        }).catch(() => []);
        api.check();
        if (ratios.length) {
          const map = new Map(rows.map((r) => [r.elapsedVideoTimeRatio, r]));
          for (const row of ratios)
            map.set(row.elapsedVideoTimeRatio, {
              ...map.get(row.elapsedVideoTimeRatio),
              ...row,
            });
          rows = [...map.values()];
          note += " · watch ratio recovered separately";
        } else if (rows.length)
          note += " · segment counts only, watch ratio unavailable";
      }
      if (!rows.length)
        return missing(note + " · no rows, delayed, unsupported or withheld");
      if (dim === "elapsedVideoTimeRatio")
        rows.sort(
          (a, b) =>
            Number(a.elapsedVideoTimeRatio) - Number(b.elapsedVideoTimeRatio),
        );
      return { rows: rows.map(derived), note };
    } catch {
      api.check();
      return missing(
        "Unavailable · rejected combination, connection or browser restriction",
      );
    }
  }
  return { get, clear: () => cache.clear() };
}
export type Reader = ReturnType<typeof reader>;
export function periods(rows: Row[], unit: string) {
  if (unit === "Daily") return rows;
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    if (typeof row.day !== "string") continue;
    const key =
      unit === "Weekly"
        ? iso(
            Date.parse(row.day) -
              ((new Date(row.day).getUTCDay() + 6) % 7) * day,
          )
        : row.day.slice(0, unit === "Monthly" ? 7 : 4);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }
  return Array.from(groups, ([day, list]) => {
    const r: Row = { day, reportedDays: list.length };
    for (const col of [
      "views",
      "estimatedMinutesWatched",
      "engagedViews",
      "subscribersGained",
      "subscribersLost",
      "comments",
      "shares",
      "likes",
      "estimatedRevenue",
      "adImpressions",
      "estimatedAdRevenue",
      "estimatedRedPartnerRevenue",
      "grossRevenue",
      "monetizedPlaybacks",
      "redViews",
      "estimatedRedMinutesWatched",
      "videosAddedToPlaylists",
      "videosRemovedFromPlaylists",
      "dislikes",
    ]) {
      if (list.every((x) => numeric(x[col]) != null))
        r[col] = list.reduce((n, x) => n + Number(x[col]), 0);
    }
    return derived(r);
  });
}
export function comparisons(current: Row, prior: Row) {
  return Object.keys(current)
    .filter((k) => numeric(current[k]) != null)
    .map((metric) => {
      const a = Number(current[metric]),
        b = numeric(prior[metric]);
      return {
        metric,
        current: a,
        previous: b,
        change: b == null ? undefined : a - b,
        percentChange: b ? ((a - b) / Math.abs(b)) * 100 : undefined,
      };
    });
}
export function master(
  videos: Video[],
  performance: Row[],
  revenue: Row[],
  reach: Row[],
) {
  const index = (rows: Row[]) => new Map(rows.map((r) => [r.video, r]));
  const views = index(performance),
    money = index(revenue),
    impressions = index(reach);
  return videos.map(({ id, views: count, likes, comments, ...meta }) =>
    derived({
      video: id,
      ...meta,
      views: undefined,
      watchHours: undefined,
      subscribersGained: undefined,
      impressions: undefined,
      ctrPercent: undefined,
      lifetimeViews: count != null ? Number(count) : undefined,
      lifetimeLikes: likes,
      lifetimeComments: comments,
      ...views.get(id),
      ...money.get(id),
      ...impressions.get(id),
    }),
  );
}

export function segmentTime(row: Row, duration?: string) {
  const m = duration?.match(
    /^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/,
  );
  if (!m || typeof row.elapsedVideoTimeRatio !== "number") return row;
  const seconds =
    Number(m[1] || 0) * 86400 +
    Number(m[2] || 0) * 3600 +
    Number(m[3] || 0) * 60 +
    Number(m[4] || 0);
  return { ...row, segmentEndSeconds: seconds * row.elapsedVideoTimeRatio };
}
