const prefix = "https://www.googleapis.com/auth/";
export const basic = ["youtube.readonly", "yt-analytics.readonly"].map(
  (s) => prefix + s,
);
export const money = prefix + "yt-analytics-monetary.readonly";
// Owner-supplied public identifier. Never authorize by display name.
const expectedChannel = "UCA1s7xxtDfgaD8nsnwJWGGQ";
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
export function session(grant: Grant, onEnd: (message: string) => void) {
  let token = grant.access_token;
  const until = Date.now() + (+grant.expires_in - 30) * 1000;
  const ctl = new AbortController();
  function end(message: string): never {
    stop();
    onEnd(message);
    throw new Error("Session closed");
  }
  const elapsed = "SESSION-TIME · Token reached its expiry safety window.";
  const timer = setTimeout(() => {
    stop();
    onEnd(elapsed);
  }, until - Date.now());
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
    | "ANALYTICS";
  function status(stage: Stage, code: number, body?: unknown) {
    check();
    if (code === 200) return;
    if (code === 401)
      end(
        stage +
          "-401 · Google rejected the token. It may have expired or been revoked.",
      );
    if (code === 403 || code === 429)
      end(stage + "-" + code + "-" + reason(body));
    if (stage !== "UPLOADS" && stage !== "VIDEOS" && stage !== "ANALYTICS")
      end(stage + "-" + code + " · Channel API request failed.");
    throw Error();
  }
  async function request(stage: Stage, url: string, init: RequestInit = {}) {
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
        ? "nextPageToken,items(id,snippet(title),contentDetails(relatedPlaylists(uploads)),statistics)"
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
          "-MULTIPLE · Multiple channels returned. Select only the LEVEL 3D YouTube profile.",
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
          "-MISMATCH · The authorized YouTube profile has a different channel ID from LEVEL 3D. Check the selected Brand Account.",
      );
    if (typeof item.snippet?.title !== "string")
      end(stage + "-TITLE · Channel title missing from the API response.");
    return item;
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
    const stage = kind === "videos" ? "VIDEOS" : "UPLOADS";
    const r = await request(stage, "https://youtube.googleapis.com/batch", {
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
          part: "id,snippet,status,statistics,contentDetails",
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
      "ANALYTICS",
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
    library,
    report,
  };
}
