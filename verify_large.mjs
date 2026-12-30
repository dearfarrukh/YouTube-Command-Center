// Synthetic export benchmark. No credentials, channel responses or remote calls.
import { createServer } from "vite";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  configFile: false,
});
try {
  const { assemble } = await server.ssrLoadModule("/assemble.ts");
  const { encodeReport } = await server.ssrLoadModule("/exports.ts");
  const items = Array.from({ length: 300 }, (_, i) => ({
    title: "Synthetic " + i,
    id: "item" + i,
    status: "Published",
    duration: "PT10M",
    description: "Test only ".repeat(50),
  }));
  const period = { start: "2021-01-01", end: "2025-12-31" };
  const daily = Array.from({ length: 1826 }, (_, i) => ({
    day: new Date(Date.UTC(2021, 0, 1 + i)).toISOString().slice(0, 10),
    views: 20,
    subscribersGained: 4,
    subscribersLost: 3,
    netSubscribers: 1,
  }));
  const reader = {
    async get(name) {
      return {
        note: "Synthetic",
        rows:
          name === "Retention"
            ? Array.from({ length: 100 }, (_, j) => ({
                elapsedVideoTimeRatio: (j + 1) / 100,
                watchPercent: 100 - j,
              }))
            : name === "Daily"
              ? daily
              : name === "Overview"
                ? [{ views: 40 }]
                : [],
      };
    },
  };
  let progress = "";
  const args = {
    reader,
    period,
    items,
    paid: false,
    files: [],
    studio: [],
    snapshot: { channelId: "test-only" },
    check() {},
    progress(x) {
      progress = x;
    },
    mode: "xlsx",
  };
  await assert.rejects(
    assemble({
      ...args,
      check() {
        if (progress.includes("Video 4 of")) throw Error("Cancelled");
      },
    }),
    /Cancelled/,
  );
  console.time("assemble and encode");
  const sheets = await assemble(args);
  assert.equal(sheets["Audience Retention"].length, 30000);
  assert.equal(sheets["Subscriber Growth"].length, daily.length);
  assert.equal(sheets.Annual.length, 5);
  assert.equal(sheets.Monthly.length, 60);
  assert.equal(sheets["Retention Coverage"].length, 300);
  const analytics = await server.ssrLoadModule("/analytics.ts");
  const partial = analytics.reader({
    check() {},
    async query(params) {
      assert.equal(params.filters, "video==test");
      return params.metrics === "audienceWatchRatio"
        ? [{ elapsedVideoTimeRatio: 0.25, audienceWatchRatio: 0.72 }]
        : [{ elapsedVideoTimeRatio: 0.25, startedWatching: 6 }];
    },
  }, false);
  const recovered = await partial.get("Retention", period, "test");
  assert.equal(recovered.rows.length, 1);
  assert.equal(recovered.rows[0].watchPercent, 72);
  assert.equal(recovered.rows[0].startedWatching, 6);
  console.log("Separate retention ratio recovery PASS");
  const bytes = encodeReport(sheets, "xlsx");
  console.timeEnd("assemble and encode");
  await writeFile(process.argv[2], bytes, { flag: "wx" });
  console.log(
    bytes.length,
    "bytes",
    process.resourceUsage().maxRSS,
    "KiB peak RSS",
  );
} finally {
  await server.close();
}
