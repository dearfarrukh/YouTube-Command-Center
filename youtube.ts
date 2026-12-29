const prefix = "https://www.googleapis.com/auth/";
export const basic = ["youtube.readonly", "yt-analytics.readonly"].map(
  (s) => prefix + s,
);
export const money = prefix + "yt-analytics-monetary.readonly";
export type Grant = {
  access_token: string;
  scope: string;
  expires_in: number | string;
};
type OAuth = {
  initTokenClient: (options: {
    client_id: string;
    scope: string;
    include_granted_scopes: false;
    callback: (r: Grant) => void;
    error_callback: (error: { type?: string }) => void;
  }) => { requestAccessToken: (o: { prompt: string }) => void };
  revoke: (token: string, done: () => void) => void;
};
export const gis = () =>
  (window as Window & { google?: { accounts?: { oauth2?: OAuth } } }).google
    ?.accounts?.oauth2;
export const eligible = () =>
  window.top === window.self &&
  ((location.origin === "https://dearfarrukh.github.io" &&
      /^\/YouTube-Command-Center\/(index\.html)?$/.test(location.pathname)) ||
    location.origin === "http://localhost:5173" ||
    (import.meta.env.MODE !== "pages" &&
    (location.protocol === "https:" &&
      location.hostname ===
        import.meta.env.VITE_PREVIEW_HOST)));
export function scopesOK(r: Grant, paid: boolean) {
  const allowed = paid ? [...basic, money] : basic;
  const got = new Set((r.scope || "").split(/\s+/));
  return (
    !!r.access_token &&
    Number.isFinite(+r.expires_in) &&
    +r.expires_in > 30 &&
    allowed.every((x) => got.has(x)) &&
    got.size === allowed.length
  );
}
type Channel = {
  id: string;
  snippet: { title: string; customUrl?: string };
  contentDetails?: { relatedPlaylists: { uploads: string } };
  statistics?: {
    viewCount?: string;
    subscriberCount?: string;
    hiddenSubscriberCount?: boolean;
    videoCount?: string;
  };
};
export type Video = {
  id: string;
  title: string;
  status: string;
  published?: string;
  views?: string;
  duration?: string;
};
type RawVideo = {
  id: string;
  snippet: { title: string; publishedAt: string; channelId: string };
  status: { privacyStatus: string; publishAt?: string; uploadStatus: string };
  statistics?: { viewCount?: string };
  contentDetails: { duration: string };
};
export type Metrics = Record<string, number | undefined>;
export function session(grant: Grant, expired: () => void) {
  let token = grant.access_token;
  const until = Date.now() + (+grant.expires_in - 30) * 1000;
  const ctl = new AbortController();
  const timer = setTimeout(expired, until - Date.now());
  function stop(revoke = false) {
    clearTimeout(timer);
    ctl.abort();
    const old = token;
    token = "";
    if (revoke && old)
      try {
        gis()?.revoke(old, () => {});
      } catch {}
  }
  function check() {
    if (!token) throw Error();
    if (Date.now() >= until) {
      expired();
      throw Error();
    }
  }
  function status(code: number) {
    check();
    if (code === 401 || code === 403) expired();
    if (code !== 200) throw Error();
  }
  async function request(url: string, init: RequestInit = {}) {
    check();
    const r = await fetch(url, {
      ...init,
      headers: { ...init.headers, Authorization: "Bearer " + token },
      signal: ctl.signal,
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
    status(r.status);
    return r;
  }
  let confirmed = "";
  async function identity(full = false): Promise<Channel> {
    const part = full ? "snippet,contentDetails,statistics" : "snippet";
    const fields = full
      ? "items(id,snippet(title),contentDetails(relatedPlaylists(uploads)),statistics)"
      : "items(id,snippet(title,customUrl))";
    const r = await request(
      "https://youtube.googleapis.com/youtube/v3/channels?mine=true&part=" +
        part +
        "&fields=" +
        fields,
    );
    const { items } = await r.json();
    check();
    if (
      items?.length !== 1 ||
      !/^UC[\w-]{22}$/.test(items[0].id) ||
      items[0].snippet.title !== "LEVEL 3D" ||
      (confirmed && items[0].id !== confirmed)
    ) {
      expired();
      throw Error();
    }
    return items[0];
  }
  // Google's multipart transport keeps private resource identifiers out of the outer URL.
  // The only enclosed operations are playlistItems.list and videos.list.
  async function read<T>(
    kind: "playlistItems" | "videos",
    params: Record<string, string>,
  ): Promise<{ items: T[]; nextPageToken?: string }> {
    if (!confirmed) throw Error();
    const boundary = "cc_" + crypto.randomUUID();
    const path = "/youtube/v3/" + kind + "?" + new URLSearchParams(params);
    const r = await request("https://youtube.googleapis.com/batch", {
      method: "POST",
      headers: { "Content-Type": "multipart/mixed; boundary=" + boundary },
      body: [
        "--" + boundary,
        "Content-Type: application/http",
        "",
        "GET " + path + " HTTP/1.1",
        "",
        "",
        "--" + boundary + "--",
        "",
      ].join("\r\n"),
    });
    const raw = await r.text();
    const code = raw.match(/\r?\nHTTP\/1\.1 (\d{3})/);
    status(Number(code?.[1]));
    return JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  }
  async function library(playlistId: string) {
    const videos = new Map<string, Video>(),
      tokens = new Set<string>();
    let page = "";
    do {
      if (tokens.has(page)) throw Error();
      tokens.add(page);
      const data = await read<{ contentDetails: { videoId: string } }>(
        "playlistItems",
        {
          part: "contentDetails",
          playlistId,
          maxResults: "50",
          ...(page ? { pageToken: page } : {}),
        },
      );
      const ids = data.items.map((i) => i.contentDetails.videoId);
      if (ids.length) {
        const result = await read<RawVideo>("videos", {
          part: "snippet,status,statistics,contentDetails",
          id: ids.join(","),
          fields:
            "items(id,snippet(title,publishedAt,channelId),status(privacyStatus,publishAt,uploadStatus),statistics(viewCount),contentDetails(duration))",
        });
        for (const id of ids) {
          const v = result.items.find(
            (x) => x.id === id && x.snippet.channelId === confirmed,
          );
          const scheduled =
            v?.status.privacyStatus === "private" &&
            Date.parse(v.status.publishAt || "") > Date.now();
          videos.set(
            id,
            v
              ? {
                  id,
                  title: v.snippet.title,
                  status: scheduled
                    ? "Scheduled"
                    : v.status.privacyStatus === "public" &&
                        v.status.uploadStatus === "processed"
                      ? "Published"
                      : v.status.privacyStatus,
                  published: scheduled
                    ? v.status.publishAt
                    : v.snippet.publishedAt,
                  views: v.statistics?.viewCount,
                  duration: v.contentDetails.duration,
                }
              : { id, title: "Unavailable", status: "Unavailable" },
          );
        }
      }
      page = data.nextPageToken || "";
    } while (page);
    return Array.from(videos.values());
  }
  async function report(
    startDate: string,
    endDate: string,
    metrics: string,
    daily = false,
  ) {
    if (!confirmed) throw Error();
    const params = new URLSearchParams({
      ids: "channel==MINE",
      startDate,
      endDate,
      metrics,
      ...(daily ? { dimensions: "day", sort: "day" } : {}),
    });
    const r = await request(
      "https://youtubeanalytics.googleapis.com/v2/reports?" + params,
    );
    const data = await r.json();
    check();
    return (data.rows || []).map((row: unknown[]) =>
      Object.fromEntries(
        data.columnHeaders.map((c: { name: string }, i: number) => [
          c.name,
          row[i],
        ]),
      ),
    ) as (Metrics & { day: string })[];
  }
  return {
    stop,
    check,
    discover: () => identity(),
    async confirm(id: string) {
      const current = await identity();
      if (id !== current.id) {
        expired();
        throw Error();
      }
      confirmed = id;
      return identity(true);
    },
    verify: () => identity(),
    library,
    report,
  };
}
