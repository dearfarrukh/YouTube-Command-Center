const prefix = "https://www.googleapis.com/auth/";
export const basic = ["youtube.readonly", "yt-analytics.readonly"].map(
  (s) => prefix + s,
);
export const money = prefix + "yt-analytics-monetary.readonly";
// Owner-supplied channel pins. Never authorize by display name.
import type { Profile } from "./channels";
export type Grant = {
  error?: string;
  token_type?: string;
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
      location.protocol === "https:" &&
      location.hostname === import.meta.env.VITE_PREVIEW_HOST));
// Only return fixed diagnostic text. Never interpolate the OAuth response.
export function grantIssue(r: Grant, paid: boolean): string | undefined {
  if (r?.error === "access_denied")
    return "GIS-DENIED · Google consent was declined or blocked.";
  if (r?.error === "invalid_client")
    return "GIS-CLIENT · Google rejected the web client configuration.";
  if (r?.error) return "GIS-ERROR · Google returned an authorization error.";
  if (
    typeof r?.access_token !== "string" ||
    !r.access_token.trim() ||
    /\s/.test(r.access_token)
  )
    return "GIS-TOKEN · No usable access token returned.";
  if (
    r.token_type !== undefined &&
    (typeof r.token_type !== "string" ||
      r.token_type.toLowerCase() !== "bearer")
  )
    return "GIS-TYPE · Unexpected token type.";
  const seconds = Number(r.expires_in);
  if (!Number.isFinite(seconds) || seconds <= 30 || seconds > 2147483)
    return "GIS-LIFETIME · Token lifetime missing, invalid or too short.";
  const allowed = paid ? [...basic, money] : basic;
  const got = new Set(
    typeof r.scope === "string"
      ? r.scope.trim().split(/\s+/).filter(Boolean)
      : [],
  );
  if ([...got].some((x) => !allowed.includes(x)))
    return "GIS-EXTRA · Google returned an unrequested scope. Access blocked.";
  if (!got.has(basic[0]))
    return "GIS-YOUTUBE · YouTube read-only access missing.";
  if (!got.has(basic[1]))
    return "GIS-ANALYTICS · Analytics read-only access missing.";
  if (paid && !got.has(money))
    return "GIS-REVENUE · Revenue read-only access missing.";
}

// Allowlist provider reasons. Never display messages, request URLs or unknown values.
function reason(body: any) {
  const e = body?.error;
  const codes = [e?.errors?.[0]?.reason, e?.details?.[0]?.reason, e?.status];
  if (
    codes.some((c) =>
      [
        "quotaExceeded",
        "dailyLimitExceeded",
        "rateLimitExceeded",
        "RESOURCE_EXHAUSTED",
        "RATE_LIMIT_EXCEEDED",
      ].includes(c),
    )
  )
    return "QUOTA · API quota or rate limit reached.";
  if (
    codes.some((c) => ["SERVICE_DISABLED", "accessNotConfigured"].includes(c))
  )
    return "DISABLED · API disabled for this Google project.";
  if (
    codes.some((c) =>
      ["ACCESS_TOKEN_SCOPE_INSUFFICIENT", "insufficientPermissions"].includes(
        c,
      ),
    )
  )
    return "SCOPE · Google reports insufficient permissions.";
  if (codes.includes("youtubeSignupRequired"))
    return "NO-PROFILE · Google account has no linked YouTube profile.";
  if (codes.includes("channelForbidden"))
    return "FORBIDDEN · Channel access is restricted.";
  return "DENIED · Google refused this API request.";
}
type Channel = {
  id: string;
  snippet: {
    title: string;
    thumbnails?: { default?: { url?: string } };
    customUrl?: string;
    publishedAt?: string;
  };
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
  uploadedToPlaylist?: string;
  scheduledAt?: string;
  publishedAt?: string;
  description?: string;
  tags?: string;
  thumbnail?: string;
  url?: string;
  privacy?: string;
  uploadStatus?: string;
  categoryId?: string;
  likes?: number;
  comments?: number;
  broadcast?: string;
};
type RawVideo = {
  id: string;
  snippet: {
    title: string;
    publishedAt: string;
    channelId: string;
    description?: string;
    tags?: string[];
    categoryId?: string;
    liveBroadcastContent?: string;
    thumbnails?: { medium?: { url: string } };
  };
  status: { privacyStatus: string; publishAt?: string; uploadStatus: string };
  statistics?: {
    viewCount?: string;
    likeCount?: string;
    commentCount?: string;
  };
  contentDetails: { duration: string };
};
export type Metrics = Record<string, number | undefined>;
export function session(
  profile: Profile,
  grant: Grant,
  onEnd: (message: string) => void,
) {
  const expectedChannel = profile.id;
  let token = grant.access_token;
  let until = Date.now() + (+grant.expires_in - 30) * 1000;
  const ctl = new AbortController();
  function end(message: string): never {
    stop();
    onEnd(message);
    throw new Error("Session closed");
  }
  const elapsed = "SESSION-TIME · Token reached its expiry safety window.";
  const schedule = () =>
    setTimeout(() => {
      stop();
      onEnd(elapsed);
    }, until - Date.now());
  let timer = schedule();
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
      end(elapsed);
    }
  }
  type Stage =
    | "DISCOVERY"
    | "CONFIRM"
    | "SNAPSHOT"
    | "RECHECK"
    | "UPLOADS"
    | "VIDEOS"
    | "ANALYTICS"
    | "REPORTING";
  function status(stage: Stage, code: number, body?: unknown) {
    check();
    if (code === 200 || (stage === "REPORTING" && code === 201)) return;
    if (code === 401)
      end(
        stage +
          "-401 · Google rejected the token. It may have expired or been revoked.",
      );
    if (code === 403 || code === 429)
      end(stage + "-" + code + "-" + reason(body));
    if (stage === "REPORTING") throw Error();
    if (stage !== "UPLOADS" && stage !== "VIDEOS" && stage !== "ANALYTICS")
      end(stage + "-" + code + " · Channel API request failed.");
    throw Error();
  }
  async function request(
    stage: Stage,
    url: string,
    init: RequestInit = {},
    retry = true,
  ): Promise<Response> {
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
    if (retry && [500, 502, 503, 504].includes(r.status)) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return request(stage, url, init, false);
    }
    status(
      stage,
      r.status,
      r.ok ? undefined : await r.json().catch(() => undefined),
    );
    return r;
  }
  let confirmed = "";
  async function identity(
    stage: "DISCOVERY" | "CONFIRM" | "SNAPSHOT" | "RECHECK",
  ): Promise<Channel> {
    const full = stage === "SNAPSHOT";
    const params = new URLSearchParams({
      mine: "true",
      maxResults: "50",
      part: full ? "id,snippet,contentDetails,statistics" : "id,snippet",
      fields: full
        ? "nextPageToken,items(id,snippet(title,publishedAt,thumbnails),contentDetails(relatedPlaylists(uploads)),statistics)"
        : "nextPageToken,items(id,snippet(title,customUrl))",
    });
    const r = await request(
      stage,
      "https://youtube.googleapis.com/youtube/v3/channels?" + params,
    ).catch(() => {
      check();
      return end(stage + "-NETWORK · Channel lookup could not reach Google.");
    });
    const data = await r.json().catch(() => null);
    check();
    if (!data || !Array.isArray(data.items))
      end(stage + "-FORMAT · Missing channel list in the API response.");
    if (data.nextPageToken || data.items.length > 1)
      end(
        stage +
          "-MULTIPLE · Multiple channels returned. Select only the " +
          profile.name +
          " YouTube profile.",
      );
    if (!data.items.length)
      end(
        stage + "-EMPTY · No YouTube channel returned for this Google profile.",
      );
    const item = data.items[0];
    if (typeof item?.id !== "string" || !/^UC[\w-]{22}$/.test(item.id))
      end(stage + "-ID · YouTube returned a missing or malformed channel ID.");
    if (item.id !== expectedChannel || (confirmed && item.id !== confirmed))
      end(
        stage +
          "-MISMATCH · The authorized YouTube profile has a different channel ID from " +
          profile.name +
          ". Check the selected Brand Account.",
      );
    if (typeof item.snippet?.title !== "string")
      end(stage + "-TITLE · Channel title missing from the API response.");
    return item;
  }
  // Google's multipart transport keeps private resource identifiers out of the outer URL.
  // Only GET requests for playlist items, video metadata and filtered Analytics reports are enclosed.
  async function read<T>(
    kind: "playlistItems" | "videos" | "reports",
    params: Record<string, string>,
  ): Promise<{ items: T[]; nextPageToken?: string }> {
    if (!confirmed) throw Error();
    const boundary = "cc_" + crypto.randomUUID();
    const path =
      (kind === "reports" ? "/v2/" : "/youtube/v3/") +
      kind +
      "?" +
      new URLSearchParams(params);
    const stage =
      kind === "reports"
        ? "ANALYTICS"
        : kind === "videos"
          ? "VIDEOS"
          : "UPLOADS";
    const r = await request(
      stage,
      kind === "reports"
        ? "https://youtubeanalytics.googleapis.com/batch"
        : "https://youtube.googleapis.com/batch",
      {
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
      },
    );
    const raw = await r.text();
    const code = raw.match(/\r?\nHTTP\/1\.1 (\d{3})/);
    let body;
    try {
      body = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    } catch {
      /* non-JSON errors still require a status check */
    }
    status(stage, Number(code?.[1]), body);
    return body;
  }
  async function library(playlistId: string) {
    const videos = new Map<string, Video>(),
      tokens = new Set<string>();
    let page = "";
    do {
      if (tokens.has(page)) throw Error();
      tokens.add(page);
      const data = await read<{
        snippet?: { publishedAt: string };
        contentDetails: { videoId: string };
      }>("playlistItems", {
        part: "snippet,contentDetails",
        fields:
          "nextPageToken,items(snippet(publishedAt),contentDetails(videoId))",
        playlistId,
        maxResults: "50",
        ...(page ? { pageToken: page } : {}),
      });
      const ids = [
        ...new Set(data.items.map((i) => i.contentDetails.videoId)),
      ].filter((id) => !videos.has(id));
      if (ids.length) {
        const result = await read<RawVideo>("videos", {
          part: "id,snippet,status,statistics,contentDetails",
          id: ids.join(","),
          fields:
            "items(id,snippet(title,publishedAt,channelId,tags,description,thumbnails,categoryId,liveBroadcastContent),status(privacyStatus,publishAt,uploadStatus),statistics(viewCount,likeCount,commentCount),contentDetails(duration))",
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
                  description: v.snippet.description,
                  tags: v.snippet.tags?.join(", "),
                  categoryId: v.snippet.categoryId,
                  thumbnail: v.snippet.thumbnails?.medium?.url,
                  url:
                    "https://www.youtube.com/watch?v=" + encodeURIComponent(id),
                  broadcast: v.snippet.liveBroadcastContent,
                  privacy: v.status.privacyStatus,
                  uploadStatus: v.status.uploadStatus,
                  scheduledAt: v.status.publishAt,
                  publishedAt: v.snippet.publishedAt,
                  uploadedToPlaylist: data.items.find(
                    (x) => x.contentDetails.videoId === id,
                  )?.snippet?.publishedAt,
                  likes:
                    v.statistics?.likeCount === undefined
                      ? undefined
                      : Number(v.statistics.likeCount),
                  comments:
                    v.statistics?.commentCount === undefined
                      ? undefined
                      : Number(v.statistics.commentCount),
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
  async function query(params: Record<string, string>) {
    check();
    if (confirmed !== expectedChannel) throw Error();
    const args = { ...params, ids: "channel==MINE" };
    type ResponseData = {
      columnHeaders: { name: string }[];
      rows?: unknown[][];
    };
    async function page(args: Record<string, string>) {
      const data: ResponseData = params.filters?.includes("video==")
        ? ((await read("reports", args)) as unknown as ResponseData)
        : await (
            await request(
              "ANALYTICS",
              "https://youtubeanalytics.googleapis.com/v2/reports?" +
                new URLSearchParams(args),
            )
          ).json();
      check();
      if (!data?.columnHeaders?.length) throw Error();
      return (data.rows || []).map((row) =>
        Object.fromEntries(data.columnHeaders.map((c, i) => [c.name, row[i]])),
      );
    }
    if (params.dimensions !== "day") return page(args);
    // Sorted day queries use one-based row offsets. Reject a repeated page
    // instead of double-counting dates if a server ignores the offset.
    const rows: Record<string, unknown>[] = [];
    let last = "";
    while (true) {
      const batch = await page({
        ...args,
        startIndex: String(rows.length + 1),
        maxResults: "200",
      });
      for (const row of batch) {
        if (typeof row.day !== "string" || row.day <= last) throw Error();
        last = row.day;
        rows.push(row);
      }
      if (batch.length < 200) return rows;
    }
  }
  const reportingRoot = "https://youtubereporting.googleapis.com";
  async function catalog(kind: "jobs" | "reportTypes" | "reports", job = "") {
    if (!confirmed) throw Error();
    const list: {
      id: string;
      reportTypeId?: string;
      name?: string;
      downloadUrl?: string;
      startTime?: string;
      endTime?: string;
      createTime?: string;
      expireTime?: string;
    }[] = [];
    const path =
      kind === "reports"
        ? "jobs/" + encodeURIComponent(job) + "/reports"
        : kind;
    const seen = new Set<string>();
    let page = "";
    do {
      if (seen.has(page)) throw Error();
      seen.add(page);
      const data = await (
        await request(
          "REPORTING",
          reportingRoot +
            "/v1/" +
            path +
            (page ? "?pageToken=" + encodeURIComponent(page) : ""),
        )
      ).json();
      check();
      list.push(...(data[kind] || []));
      page = data.nextPageToken;
    } while (page);
    return list;
  }
  async function download(url: string) {
    const target = new URL(url);
    if (
      !confirmed ||
      target.origin !== reportingRoot ||
      !target.pathname.startsWith("/v1/media/") ||
      target.username ||
      target.password
    )
      throw Error();
    const res = await request("REPORTING", url);
    const bytes = await res.arrayBuffer();
    check();
    if (bytes.byteLength > 32000000) throw Error();
    return new TextDecoder().decode(bytes);
  }
  return {
    profile,
    expires: () => until,
    async renew(next: Grant, paid: boolean) {
      check();
      if (confirmed !== expectedChannel || grantIssue(next, paid))
        throw Error();
      const nextExpiry = Date.now() + (Number(next.expires_in) - 30) * 1000;
      const probe = session(profile, next, () => {});
      try {
        const found = await probe.discover();
        check();
        if (found.id !== confirmed || nextExpiry <= Date.now()) throw Error();
        clearTimeout(timer);
        token = next.access_token;
        until = nextExpiry;
        timer = schedule();
      } finally {
        probe.stop();
      }
    },
    stop,
    check,
    discover: () => identity("DISCOVERY"),
    async confirm(id: string) {
      const current = await identity("CONFIRM");
      if (id !== current.id) {
        end("CONFIRM-CHANGED · Channel changed before confirmation.");
      }
      confirmed = id;
      return identity("SNAPSHOT");
    },
    verify: () => identity("RECHECK"),
    snapshot: () => {
      if (!confirmed) throw Error();
      return identity("SNAPSHOT");
    },
    async enable(ids: string[]) {
      if (confirmed !== expectedChannel || !navigator.locks) throw Error();
      return navigator.locks.request(
        "reporting-" + expectedChannel,
        async () => {
          const available = await catalog("reportTypes");
          const active = await catalog("jobs");
          const family = (s: string) => s.replace(/_a\d+$/, "");
          const used = new Set(active.map((j) => family(j.reportTypeId || "")));
          let created = 0;
          for (const id of ids) {
            if (
              !/^channel_(reach_basic|end_screens|subtitles)_a\d+$/.test(id) ||
              !available.some((t) => t.id === id) ||
              used.has(family(id))
            )
              continue;
            await request(
              "REPORTING",
              reportingRoot + "/v1/jobs",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  reportTypeId: id,
                  name: "Command Center " + family(id),
                }),
              },
              false,
            );
            used.add(family(id));
            created++;
          }
          return created;
        },
      );
    },
    library,
    async suggestions(candidates: string[]): Promise<Video[]> {
      const ids = candidates
        .filter((s) => /^[A-Za-z0-9_-]{11}$/.test(s))
        .slice(0, 25);
      if (!ids.length) return [];
      const { items } = await read<RawVideo>("videos", {
        part: "snippet,status",
        id: ids.join(","),
        fields: "items(id,snippet(title,thumbnails),status(privacyStatus))",
      });
      return items
        .filter(
          (v) => ids.includes(v.id) && v.status.privacyStatus === "public",
        )
        .map((v) => ({
          id: v.id,
          title: v.snippet.title,
          thumbnail: v.snippet.thumbnails?.medium?.url,
          status: "Published",
        }));
    },
    query,
    catalog,
    download,
  };
}
