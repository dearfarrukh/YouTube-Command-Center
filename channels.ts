export const channels = [
  {
    id: "UCuR5LROFE29HDmLEKCZwElw",
    name: "LEVEL 3D",
    prefix: "LEVEL_3D",
    short: "L3D",
  },
  {
    id: "UCA1s7xxtDfgaD8nsnwJWGGQ",
    name: "Data Rank Hub",
    prefix: "DRH",
    short: "DRH",
  },
] as const;
export type Profile = (typeof channels)[number];
export function lastChannel(): Profile {
  try {
    return (
      channels.find((c) => c.prefix === localStorage.getItem("cc5.selected")) ||
      channels[0]
    );
  } catch {
    return channels[0];
  }
}
export function remember(profile: Profile) {
  try {
    localStorage.setItem("cc5.selected", profile.prefix);
  } catch {}
}
