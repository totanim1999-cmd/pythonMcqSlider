export type Style = "classic" | "glass" | "bento" | "neon" | "neu";
export type Theme = {
  name: string;
  style: Style;
  /** Dark text on a pale background. */
  light?: boolean;
  /** Slide and page background. */
  base: string;
  /** Second background stop, or the card colour for flat styles. */
  mid: string;
  accent: string;
  /** Supporting colours: glass orbs, bento letters, the second neon tube. */
  extra: string[];
};

// The saved deck stores a theme by its position, so add new themes at the end
// of the list. The picker groups them by style.
export const themes: Theme[] = [
  classic("Cosmic Violet", "#10112e", "#251663", "#9864ff"),
  classic("Ocean Blue", "#04162e", "#073e73", "#36cafe"),
  classic("Emerald", "#041e24", "#084b49", "#34efbb"),
  classic("Rose", "#230c29", "#601d54", "#ff77ad"),
  {
    name: "Aurora Glass",
    style: "glass",
    base: "#0a1030",
    mid: "#251c5c",
    accent: "#6ff0dc",
    extra: ["#1fd1c1", "#7a5cff", "#ff5fa8"],
  },
  {
    name: "Sunset Glass",
    style: "glass",
    base: "#2b0f33",
    mid: "#6b1f45",
    accent: "#ffbd7a",
    extra: ["#ff8a4c", "#ff4778", "#8f5cff"],
  },
  {
    name: "Lagoon Glass",
    style: "glass",
    base: "#03202e",
    mid: "#0a4c63",
    accent: "#7be6ff",
    extra: ["#22c7b0", "#2f7dff", "#9be15d"],
  },
  {
    name: "Frost Glass",
    style: "glass",
    light: true,
    base: "#dbe7fb",
    mid: "#f5e6f8",
    accent: "#4a42d4",
    extra: ["#73b2ff", "#bd92ff", "#ff9dbd"],
  },
  {
    name: "Midnight Bento",
    style: "bento",
    base: "#0a0b0f",
    mid: "#191b22",
    accent: "#c8f04f",
    extra: ["#8db6ff", "#ffb56b", "#f59ac4"],
  },
  {
    name: "Plum Bento",
    style: "bento",
    base: "#170d1e",
    mid: "#2a1935",
    accent: "#ffb0cf",
    extra: ["#c7a2ff", "#ffd07a", "#8fe0d2"],
  },
  {
    name: "Paper Bento",
    style: "bento",
    light: true,
    base: "#efebe3",
    mid: "#fffefb",
    accent: "#c2401c",
    extra: ["#2459c4", "#0c7257", "#8a3fa8"],
  },
  {
    name: "Garden Bento",
    style: "bento",
    light: true,
    base: "#dfeae2",
    mid: "#fbfdfb",
    accent: "#14644a",
    extra: ["#9a4a0c", "#2f5bb0", "#a5316b"],
  },
  {
    name: "Cyberpunk Neon",
    style: "neon",
    base: "#07050e",
    mid: "#1a0a2a",
    accent: "#ff3ddb",
    extra: ["#1fe5ff"],
  },
  {
    name: "Matrix Neon",
    style: "neon",
    base: "#020805",
    mid: "#06210f",
    accent: "#3dff8b",
    extra: ["#c4ff3d"],
  },
  {
    name: "Electric Neon",
    style: "neon",
    base: "#030712",
    mid: "#0a1740",
    accent: "#3db4ff",
    extra: ["#a07dff"],
  },
  {
    name: "Inferno Neon",
    style: "neon",
    base: "#0c0504",
    mid: "#2c0d05",
    accent: "#ff6a2b",
    extra: ["#ffc733"],
  },
  {
    name: "Cloud Soft",
    style: "neu",
    light: true,
    base: "#e3e8f1",
    mid: "#e3e8f1",
    accent: "#3f51d6",
    extra: [],
  },
  {
    name: "Sand Soft",
    style: "neu",
    light: true,
    base: "#ebe2d7",
    mid: "#ebe2d7",
    accent: "#a34218",
    extra: [],
  },
  {
    name: "Blush Soft",
    style: "neu",
    light: true,
    base: "#f0dfe5",
    mid: "#f0dfe5",
    accent: "#ab2a5e",
    extra: [],
  },
  {
    name: "Graphite Soft",
    style: "neu",
    base: "#2b2e37",
    mid: "#2b2e37",
    accent: "#83c9ff",
    extra: [],
  },
];
function classic(
  name: string,
  base: string,
  mid: string,
  accent: string,
): Theme {
  return { name, style: "classic", base, mid, accent, extra: [] };
}

export const styles: [Style, string][] = [
  ["glass", "Glassmorphism"],
  ["bento", "Bento grid"],
  ["neon", "Dark neon glow"],
  ["neu", "Neumorphism"],
  ["classic", "Classic"],
];

export const inkOf = (t: Theme) => (t.light ? "#1b1e30" : "#ffffff");

/** Black or white, whichever reads better on the given #rrggbb colour. */
export function textOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(color.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? "#10121c" : "#ffffff";
}

/** Restyles the app itself; index.css has the rules for each data-ui value. */
export function applyTheme(t: Theme) {
  const root = document.documentElement;
  root.dataset.ui = t.style;
  root.dataset.mode = t.style === "classic" || t.light ? "light" : "dark";
  const vars = {
    "--base": t.base,
    "--mid": t.mid,
    "--tint": t.accent,
    "--on-tint": textOn(t.accent),
    "--ink": inkOf(t),
    "--x1": t.extra[0] ?? t.accent,
    "--x2": t.extra[1] ?? t.accent,
    "--x3": t.extra[2] ?? t.accent,
  };
  for (const [name, value] of Object.entries(vars))
    root.style.setProperty(name, value);
}
