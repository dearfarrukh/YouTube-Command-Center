const images = Object.values(
  import.meta.glob("./art/*.jpg", { eager: true, import: "default" }),
) as string[];
export const videos = [
  "Universe Size Comparison in 3D",
  "What If Earth Had Rings?",
  "The Biggest Stars in the Universe",
  "Journey Through the Solar System",
  "Earth Evolution in 60 Seconds",
  "The Milky Way Beyond Our Sky",
  "How Big Is a Black Hole?",
  "The Future of Earth",
  "Exploring the Outer Planets",
].map((title, i) => ({
  title,
  image: images[[3, 5, 0, 1, 2, 4, 3, 2, 0][i]],
  status: ["Unlisted", "Private", "Scheduled"][i - 6] || "Published",
  duration: [
    "12:48",
    "8:24",
    "10:16",
    "6:42",
    "0:59",
    "9:21",
    "7:35",
    "5:19",
    "6:34",
  ][i],
  share: [0.302, 0.226, 0.181, 0.135, 0.091, 0.065, null, null, null][i],
  age: [35, 62, 100, 72, 39, 115, 40, 50, -4][i],
}));
export const series = [
  24, 31, 29, 40, 36, 33, 45, 53, 39, 38, 46, 43, 57, 62, 49, 45, 51, 48, 60,
  74, 59, 53, 58, 65, 61, 77, 85, 73,
];
export const colors = ["#7047f9", "#a58aff", "#42c8c1", "#ffb55c", "#cbd2e0"];
export const groups: Record<string, string[]> = {
  "Traffic sources": [
    "Browse features",
    "Suggested videos",
    "YouTube search",
    "External",
    "Other",
  ],
  Countries: ["United States", "India", "United Kingdom", "Canada", "Other"],
  Devices: ["Mobile", "TV", "Computer", "Tablet", "Other"],
  Age: ["25–34", "18–24", "35–44", "45–54", "Other"],
  Gender: ["Male", "Female", "User-specified"],
  "Operating systems": ["Android", "iOS", "Windows", "macOS", "Other"],
  Playback: ["Watch page", "Embedded", "Channel page", "Shorts", "Other"],
  Subtitles: ["Off", "English", "Spanish", "Hindi", "Other"],
  "Search terms": [
    "size comparison",
    "universe 3d",
    "solar system",
    "planet size",
    "Other",
  ],
  Suggested: videos.slice(0, 5).map((v) => v.title),
  External: ["Google", "Reddit", "Facebook", "WhatsApp", "Other"],
  "Subscription status": ["Not subscribed", "Subscribed"],
  Playlists: ["Scale in 3D", "Space journeys", "Planet facts"],
  "Sharing services": ["WhatsApp", "Copy link", "Facebook", "Reddit", "Other"],
  "End screens": ["Video", "Playlist", "Subscribe"],
};
export const fmt = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const short = (n: number) =>
  n >= 1e6 ? fmt(n / 1e6) + "M" : n >= 1000 ? fmt(n / 1000) + "K" : fmt(n);
export const end = Date.UTC(2027, 5, 28),
  day = 86400000;
export const date = (n: number, year = false) =>
  new Date(n).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
    timeZone: "UTC",
  });
