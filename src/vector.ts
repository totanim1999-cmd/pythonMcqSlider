import { faPython } from "@fortawesome/free-brands-svg-icons";
import { type Quiz } from "./quiz";
import { darkSyntax, layout, lightSyntax } from "./render";
import { badgeInk, GOOD } from "./skins";
import { inkOf, textOn, themes, type Theme } from "./themes";

/**
 * Vector slide renderer. Everything here emits SVG: shapes, gradients and
 * glyph outlines. Nothing is rasterised, so the exported PDF stays crisp at
 * any zoom level. Text is drawn as glyph paths (see pdf.ts) because jsPDF
 * cannot shape Bangla.
 */
export const SLIDE_W = 1600;
export const SLIDE_H = 900;
// The font stacks the canvas preview uses; the same strings drive the
// measurement canvas so line wrapping matches the preview exactly.
export const SANS = 'Kalpurush, "Inter Variable", sans-serif';
export const MONO = 'Kalpurush, "JetBrains Mono", monospace';

type Box = [number, number, number, number, number];

export type GlyphBox = {
  path: string;
  x: number;
  y: number;
  /** Offset from an alphabetic baseline to a canvas middle baseline. */
  baseline?: number;
  fake?: boolean;
};
export type Shaped = { glyphs: GlyphBox[]; width: number };
export type Engine = {
  /** Width of a string in the given CSS font, exactly like canvas. */
  measure(text: string, font: string): number;
  /** Shaped glyphs for a run, positioned relative to the line origin. */
  shape(text: string, size: number, bold: number, code: boolean): Shaped;
};

// ---------------------------------------------------------------- colours
const rgb = (c: string): [number, number, number] => {
  const h = c.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
};
const hex = (c: string) =>
  "#" + rgb(c).map((v) => v.toString(16).padStart(2, "0")).join("");
/** Alpha of a #rrggbb or #rrggbbaa colour. */
const op = (c: string) => (c.length > 7 ? parseInt(c.slice(7, 9), 16) / 255 : 1);
const fillA = (c: string) =>
  op(c) < 1
    ? `fill="${hex(c)}" fill-opacity="${op(c).toFixed(3)}"`
    : `fill="${hex(c)}"`;

// ---------------------------------------------------------------- defs
type Stop = [number, string];
class Defs {
  private n = 0;
  private out: string[] = [];
  private add(tag: string, attrs: string, stops: Stop[]) {
    const id = `g${++this.n}`;
    const s = stops
      .map(
        ([o, c]) =>
          `<stop offset="${o.toFixed(3)}" stop-color="${hex(c)}" stop-opacity="${op(c).toFixed(3)}"/>`,
      )
      .join("");
    this.out.push(`<${tag} id="${id}" ${attrs}>${s}</${tag}>`);
    return `url(#${id})`;
  }
  /** Object bounding box gradient (coordinates are fractions of the shape). */
  box(x1: number, y1: number, x2: number, y2: number, stops: Stop[]) {
    return this.add(
      "linearGradient",
      `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`,
      stops,
    );
  }
  /** User space gradient (coordinates are slide units). */
  user(x1: number, y1: number, x2: number, y2: number, stops: Stop[]) {
    return this.add(
      "linearGradient",
      `gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`,
      stops,
    );
  }
  radial(cx: number, cy: number, r: number, stops: Stop[]) {
    return this.add(
      "radialGradient",
      `gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}" fx="${cx}" fy="${cy}"`,
      stops,
    );
  }
  get markup() {
    return this.out.join("");
  }
}

const mix = (a: string, b: string, t: number) => {
  const aa = rgb(a);
  const bb = rgb(b);
  return `#${aa
    .map((v, i) => Math.round(v + (bb[i] - v) * t).toString(16).padStart(2, "0"))
    .join("")}`;
};

/** Blend a translucent SVG colour over an opaque backdrop. */
const over = (backdrop: string, color: string) =>
  mix(backdrop, color, op(color));

/**
 * svg2pdf cannot represent a different alpha at each gradient stop: jsPDF
 * averages the stop opacities, which turns a fade into a full-slide wash.
 * Concentric solid circles keep the fade vector and preserve its alpha.
 */
const softCircle = (
  x: number,
  y: number,
  r: number,
  from: string,
  to: string,
  alpha: number,
) => {
  if (r <= 0 || alpha <= 0) return "";
  const layers = 24;
  let out = "";
  let previous = 0;
  for (let k = 1; k <= layers; k++) {
    const target = (alpha * k) / layers;
    const opacity = Math.max(0, Math.min(1, 1 - (1 - target) / (1 - previous)));
    const color = mix(to, from, (k - 1) / (layers - 1));
    const radius = r * (1 - (k - 1) / layers);
    out += `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" fill-opacity="${opacity.toFixed(4)}"/>`;
    previous = target;
  }
  return out;
};

const glow = (_defs: Defs, x: number, y: number, r: number, color: string) =>
  softCircle(x, y, r, hex(color), hex(color), op(color));

// ---------------------------------------------------------------- scenes
function background(t: Theme, defs: Defs) {
  const flat = t.style === "bento" || t.style === "neu";
  const g = defs.box(0, 0, 1490 / SLIDE_W, 540 / SLIDE_H, [
    [0, t.base],
    [1, flat ? t.base : t.mid],
  ]);
  return `<rect width="${SLIDE_W}" height="${SLIDE_H}" fill="${g}"/>`;
}

function classicScene(t: Theme, defs: Defs) {
  const out: string[] = [
    glow(defs, 1540, 480, 680, t.accent + "75"),
    glow(defs, 170, 1010, 480, t.accent + "40"),
  ];
  for (let i = 0; i < 180; i++)
    out.push(
      `<circle cx="${(i * 823.4) % 1610}" cy="${450 + 445 * Math.sin(i * i)}" r="${(i % 3) * 0.75 + 0.5}" fill="#ffffff" fill-opacity="${((i % 4 ? 0x45 : 0x88) / 255).toFixed(3)}"/>`,
    );
  // Canvas blends these with "screen"; over the dark base a plain alpha
  // stroke lands on the same colour.
  for (let i = 0; i < 84; i++) {
    out.push(
      `<path d="M360 ${1010 + i * 3}C940 ${540 + i * 6} 1260 ${1310 - i * 5} 1690 ${-40 + i * 9}" fill="none" stroke="${hex(t.accent)}" stroke-opacity="${((i < 38 ? 0x83 : 0x49) / 255).toFixed(3)}" stroke-width="1.7"/>`,
      `<path d="M-100 ${720 + i * 4}C550 ${1200 - i * 2} 1230 ${590 + i * 7} 1700 ${310 + i * 4}" fill="none" stroke="${hex(t.accent)}" stroke-opacity="${(0x48 / 255).toFixed(3)}" stroke-width="1.7"/>`,
    );
  }
  out.push(
    glow(defs, 1550, 460, 200, t.accent + "78"),
    glow(defs, 1200, 814, 180, t.accent + "59"),
  );
  return out.join("");
}

function glassScene(t: Theme, defs: Defs) {
  const [a, b, c] = t.extra;
  const soft = t.light ? "a0" : "80";
  const out: string[] = [
    glow(defs, 1500, 120, 620, b + soft),
    glow(defs, 120, 860, 640, a + soft),
    glow(defs, 860, 960, 520, c + soft),
  ];
  const orbs: [number, number, number, string, string][] = [
    [1490, 250, 175, c, b],
    [968, 806, 128, a, b],
    [250, 800, 190, b, a],
    [640, 118, 74, a, c],
  ];
  for (const [x, y, r, from, to] of orbs) {
    // Pre-blend the translucent end stop into the slide colour. This keeps
    // the orb's crisp linear gradient without svg2pdf averaging its alpha.
    const gradient = defs.user(x - r, y - r, x + r * 0.7, y + r, [
      [0, from],
      [1, over(t.base, to + (t.light ? "66" : "30"))],
    ]);
    out.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${gradient}"/>`);
  }
  return out.join("");
}

/** Strokes a circle as a lit neon tube (the canvas blur is layered strokes). */
function tube(x: number, y: number, r: number, color: string, strength = 1) {
  let s = "";
  for (const [w, a] of [
    [26, 0.05],
    [16, 0.1],
    [9, 0.22],
  ] as const)
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${hex(color)}" stroke-opacity="${(a * strength).toFixed(3)}" stroke-width="${w}"/>`;
  s += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${hex(color)}" stroke-opacity="${strength}" stroke-width="3.5"/>`;
  return (
    s +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#ffffff" stroke-opacity="${(0.65 * strength).toFixed(3)}" stroke-width="1.2"/>`
  );
}

function neonScene(t: Theme, defs: Defs) {
  const [second] = t.extra;
  const out: string[] = [
    glow(defs, 1600, 60, 760, t.accent + "38"),
    glow(defs, 60, 900, 760, second + "30"),
  ];
  let grid = "";
  for (let i = 50; i < 1600; i += 50) grid += `M${i} 0L${i} 900`;
  for (let i = 50; i < 1600; i += 50) grid += `M0 ${i}L1600 ${i}`;
  out.push(
    `<path d="${grid}" fill="none" stroke="${hex(t.accent)}" stroke-opacity="${(0x17 / 255).toFixed(3)}" stroke-width="1"/>`,
  );
  for (const [x, y, r, color] of [
    [150, 850, 250, second],
    [150, 850, 190, t.accent],
    [1590, 40, 190, t.accent],
  ] as const)
    out.push(tube(x, y, r, color, 0.75));
  return out.join("");
}

function auroraScene(t: Theme, _defs: Defs) {
  const [a, b, c] = t.extra;
  const out: string[] = [];
  for (let i = 0; i < 150; i++)
    out.push(
      `<circle cx="${(i * 523.7) % 1600}" cy="${(i * i * 37.3) % 900}" r="${0.7 + (i % 3) * 0.5}" fill="#ffffff" fill-opacity="${((i % 5 ? 0x3d : 0x94) / 255).toFixed(3)}"/>`,
    );
  // Nested translucent bands approximate the soft canvas rays without a
  // raster blur or an alpha gradient (which svg2pdf cannot preserve).
  const curtains: [number, number, string, string, number][] = [
    [520, 390, b, c, 0.4],
    [900, 420, c, b, 0.4],
    [735, 500, a, b, 0.62],
  ];
  curtains.forEach(([base, height, low, high, strength], n) => {
    const top: [number, number][] = [];
    const foot: [number, number][] = [];
    for (let x = -20; x <= 1620; x += 40) {
      const u = x / 1600 + n * 0.37;
      const f = base + 105 * Math.sin(u * 5.1 + n) + 38 * Math.sin(u * 13.7 + n * 2);
      const tp = height * (0.78 + 0.22 * Math.sin(u * 23 + n));
      top.push([x, f - tp]);
      foot.push([x, f]);
    }
    for (let layer = 0; layer < 12; layer++) {
      const inset = layer * 4;
      const upper = top.map(([x, y]) => `${x} ${y + inset}`);
      const lower = [...foot].reverse().map(([x, y]) => `${x} ${y - inset}`);
      const d = `M${upper.join(" L")} L${lower.join(" L")} Z`;
      out.push(
        `<path d="${d}" fill="${mix(high, low, layer / 11)}" fill-opacity="${(strength * 0.07).toFixed(3)}"/>`,
      );
    }
  });
  return out.join("");
}

const relief = (t: Theme) =>
  t.light
    ? { hi: "#ffffff", lo: "#1f264638" }
    : { hi: "#ffffff24", lo: "#000000a8" };

/** Neumorphic raised shape: a light and a dark copy peek out from behind. */
function raised(t: Theme, b: Box, depth = 1, fill = t.base) {
  const { hi, lo } = relief(t);
  const [x, y, w, h, r] = b;
  return (
    `<rect x="${x + 10 * depth}" y="${y + 10 * depth}" width="${w}" height="${h}" rx="${Math.min(r, h / 2)}" fill="${hex(lo)}" fill-opacity="${op(lo).toFixed(3)}"/>` +
    `<rect x="${x - 9 * depth}" y="${y - 9 * depth}" width="${w}" height="${h}" rx="${Math.min(r, h / 2)}" fill="${hex(hi)}" fill-opacity="${op(hi).toFixed(3)}"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(r, h / 2)}" fill="${hex(fill)}"/>`
  );
}

/** Neumorphic pressed shape: a diagonal light-to-shadow wash. */
function pressed(t: Theme, b: Box, _defs: Defs) {
  const { hi, lo } = relief(t);
  const rad = Math.min(b[4], b[3] / 2);
  const rect = (fill: string, opacity = 1) =>
    `<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" rx="${rad}" fill="${hex(fill)}" fill-opacity="${opacity.toFixed(3)}"/>`;
  return (
    rect(t.base) +
    rect(t.light ? "#1f2646" : "#000000", t.light ? 0.04 : 0.12) +
    rect(hi, op(hi) * 0.18) +
    rect(lo, op(lo) * 0.12)
  );
}

function neuScene(t: Theme) {
  let s = "";
  for (const r of [330, 235, 140])
    s += raised(t, [120 - r, 860 - r, r * 2, r * 2, r], 1);
  return s;
}

function scene(t: Theme, defs: Defs, engine: Engine) {
  let s = "";
  if (t.style === "classic") s += classicScene(t, defs);
  if (t.style === "glass") s += glassScene(t, defs);
  if (t.style === "aurora") s += auroraScene(t, defs);
  if (t.style === "neon") s += neonScene(t, defs);
  if (t.style === "neu") s += neuScene(t);
  // The brand sits in the background layer, exactly like the canvas scene.
  if (t.style === "bento") {
    s += `<rect x="1160" y="44" width="396" height="106" rx="34" fill="${hex(t.mid)}"/>`;
    s += brand(t, 1198, 60, engine);
  } else s += brand(t, 88, 50, engine);
  return s;
}

// ---------------------------------------------------------------- brand
function brand(t: Theme, x: number, y: number, engine: Engine) {
  const paths = String(faPython.icon[4]).split("M").slice(1);
  const colors = t.light ? ["#e0a200", "#2f6ea5"] : ["#ffda4b", "#60aff0"];
  let s = `<g transform="translate(${x},${y}) scale(0.148)">`;
  for (const i of [0, 2])
    s += `<path d="M${paths[i]}M${paths[i + 1]}" fill="${colors[i ? 1 : 0]}" fill-rule="evenodd"/>`;
  s += `</g>`;
  // The canvas brand also includes the wordmark at the alphabetic baseline.
  s += glyphRun(engine.shape("Python Quiz", 39, 650, false), x + 88, y + 53, inkOf(t));
  return s;
}

// ---------------------------------------------------------------- panels
function panel(
  t: Theme,
  kind: "card" | "option" | "code" | "pill",
  b: Box,
  correct: boolean,
  defs: Defs,
) {
  const [x, y, w, h, r] = b;
  const rad = Math.min(r, h / 2);
  if (t.style === "classic") {
    const [fill, line] = correct
      ? ["#08795c", "#5effc6"]
      : {
          card: ["#ffffff18", "#ffffff52"],
          option: ["#ffffff18", "#ffffff52"],
          code: ["#080b22ed", "#ffffff32"],
          pill: ["#ffffff16", "#ffffff42"],
        }[kind];
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="${hex(fill)}" fill-opacity="${op(fill).toFixed(3)}" stroke="${hex(line)}" stroke-opacity="${op(line).toFixed(3)}" stroke-width="2"/>`;
  }
  if (t.style === "aurora") {
    const fill = correct ? GOOD : t.base + (kind === "code" ? "e0" : "b8");
    const line = correct ? "#7dffd4" : t.accent + "80";
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="${hex(fill)}" fill-opacity="${op(fill).toFixed(3)}" stroke="${hex(line)}" stroke-opacity="${op(line).toFixed(3)}" stroke-width="2"/>`;
  }
  if (t.style === "bento") {
    const fill = correct ? GOOD : kind === "pill" ? t.accent : t.mid;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="${hex(fill)}"/>`;
  }
  if (t.style === "glass") {
    // The canvas frosts the scene with a blur; a translucent wash plus the
    // sheen keeps the same frosted look without a raster image.
    const [from, to] = correct
      ? [GOOD + "f2", GOOD + "d9"]
      : kind === "code"
        ? t.light
          ? ["#ffffffb8", "#ffffff94"]
          : ["#050716b8", "#0507168c"]
        : t.light
          ? ["#ffffffa8", "#ffffff66"]
          : ["#ffffff30", "#ffffff12"];
    const sheenRect = (color: string, strength: number) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="${hex(color)}" fill-opacity="${(op(color) * strength).toFixed(3)}"/>`;
    const wash = t.light ? 0.5 : 0.1;
    const edge = t.light ? 0.85 : 0.6;
    return (
      `<rect x="${x}" y="${y + 14}" width="${w}" height="${h}" rx="${rad}" fill="#000000" fill-opacity="${t.light ? 0.12 : 0.3}"/>` +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="#ffffff" fill-opacity="${wash}"/>` +
      sheenRect(from, 0.55) +
      sheenRect(to, 0.35) +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="none" stroke="${correct ? "#7dffd4" : "#ffffff"}" stroke-opacity="${correct ? 1 : edge}" stroke-width="2"/>`
    );
  }
  if (t.style === "neon") {
    const color = correct
      ? "#7dffd4"
      : kind === "code"
        ? t.extra[0]
        : t.accent;
    const strength = correct ? 1 : 0.9;
    const fill = correct ? GOOD : t.base + "d9";
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="${hex(fill)}" fill-opacity="${op(fill).toFixed(3)}"/>`;
    for (const [lw, a] of [
      [26, 0.05],
      [16, 0.1],
      [9, 0.22],
    ] as const)
      s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="none" stroke="${hex(color)}" stroke-opacity="${(a * strength).toFixed(3)}" stroke-width="${lw}"/>`;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="none" stroke="${hex(color)}" stroke-opacity="${strength}" stroke-width="3.5"/>`;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="none" stroke="#ffffff" stroke-opacity="${(0.65 * strength).toFixed(3)}" stroke-width="1.2"/>`;
    return s;
  }
  // neu
  if (kind === "code" || kind === "pill") return pressed(t, b, defs);
  return raised(t, b, 1, correct ? GOOD : t.base);
}

function badge(t: Theme, b: Box, correct: boolean, defs: Defs) {
  if (t.style === "neu" && !correct) return pressed(t, b, defs);
  const classic = t.style === "classic";
  const [x, y, w, h, r] = b;
  const fill = correct
    ? classic
      ? "#19af80"
      : "#ffffff"
    : t.accent + (classic ? "9c" : "");
  const rect = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(r, h / 2)}" fill="${hex(fill)}" fill-opacity="${op(fill).toFixed(3)}"/>`;
  return classic
    ? rect + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(r, h / 2)}" fill="none" stroke="#ffffff" stroke-opacity="0.078" stroke-width="2"/>`
    : rect;
}

function tick(x: number, y: number) {
  return (
    `<circle cx="${x}" cy="${y}" r="24" fill="#ffffff"/>` +
    `<path d="M${x - 10} ${y + 1}L${x - 3} ${y + 8}L${x + 11} ${y - 7}" fill="none" stroke="${GOOD}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

// ---------------------------------------------------------------- text
const CODE_RE = /(\bprint\b|\b\d+\b|".*?"|'.*?'|\*\*|\/\/|[+\-*%=])/g;

function codeColor(token: string, t: Theme) {
  const s = t.light ? lightSyntax : darkSyntax;
  return token === "print"
    ? s.call
    : /^\d/.test(token)
      ? s.number
      : /^["']/.test(token)
        ? s.string
        : /^[+\-*%=/]/.test(token)
          ? s.operator
          : s.plain;
}

function glyphRun(
  shaped: Shaped,
  x: number,
  y: number,
  ink: string,
  middle = false,
  scaleX = 1,
) {
  return shaped.glyphs
    .map((g) => {
      const stroke = g.fake
        ? ` stroke="${hex(ink)}" stroke-width="1.1" stroke-linejoin="round"`
        : "";
      const baseline = middle ? (g.baseline ?? 0) : 0;
      return `<path d="${g.path}" transform="translate(${(x + g.x * scaleX).toFixed(2)},${(y + g.y + baseline).toFixed(2)}) scale(${scaleX},-1)" ${fillA(ink)}${stroke}/>`;
    })
    .join("");
}

function textBlock(
  value: string,
  x: number,
  y: number,
  width: number,
  height: number,
  size: number,
  bold: number,
  ink: string,
  code: boolean,
  align: "left" | "center",
  t: Theme,
  engine: Engine,
) {
  let px = size;
  let lines: string[] = [];
  do {
    const font = `${bold} ${px}px ${code ? MONO : SANS}`;
    lines = [];
    for (const row of value.split("\n")) {
      let line = "";
      for (const word of row.split(/(\s+)/)) {
        if (engine.measure(line + word, font) > width && line.trim()) {
          lines.push(line.trimEnd());
          line = word.trimStart();
        } else line += word;
      }
      lines.push(line);
    }
    if (lines.length * px * 1.25 <= height) break;
    px -= 2;
  } while (px > 6);

  const out: string[] = [];
  lines.forEach((line, i) => {
    const cy = y + height / 2 + (i - (lines.length - 1) / 2) * px * 1.25;
    const font = `${bold} ${px}px ${code ? MONO : SANS}`;
    if (code) {
      // Canvas uses its plain ink and horizontally fits an overlong code
      // line; only lines that fit are split into syntax-coloured tokens.
      const fits = engine.measure(line, font) <= width;
      const tokens = fits ? line.split(CODE_RE) : [line];
      const runs = tokens.map((token) => ({
        token,
        shaped: engine.shape(token, px, bold, true),
        color: fits ? codeColor(token, t) : ink,
      }));
      const total = runs.reduce((sum, run) => sum + run.shaped.width, 0);
      const scaleX = total > width && total > 0 ? width / total : 1;
      let dx = align === "center" ? x - (total * scaleX) / 2 : x;
      for (const run of runs) {
        out.push(glyphRun(run.shaped, dx, cy, run.color, true, scaleX));
        dx += run.shaped.width * scaleX;
      }
    } else {
      const shaped = engine.shape(line, px, bold, false);
      const scaleX = shaped.width > width && shaped.width > 0 ? width / shaped.width : 1;
      const start = align === "center" ? x - (shaped.width * scaleX) / 2 : x;
      out.push(glyphRun(shaped, start, cy, ink, true, scaleX));
    }
  });
  return out.join("");
}

// ---------------------------------------------------------------- slide
export function slideSvg(
  q: Quiz,
  n: number,
  theme: number,
  engine: Engine,
  reveal = false,
): string {
  const t = themes[theme];
  const at = layout(q, t);
  const defs = new Defs();
  const parts: string[] = [background(t, defs), scene(t, defs, engine)];
  const tile = ([x, y, , h]: Box): Box => {
    const b = Math.min(68, h * 0.72);
    return [x + 30, y + (h - b) / 2, b, b, 17];
  };

  if (at.titleCard) parts.push(panel(t, "card", at.titleCard, false, defs));
  parts.push(panel(t, "pill", at.pill, false, defs));
  if (at.code) parts.push(panel(t, "code", at.code, false, defs));
  at.options.forEach((box, i) => {
    const correct = reveal && q.answer === i;
    parts.push(panel(t, "option", box, correct, defs));
    parts.push(badge(t, tile(box), correct, defs));
    if (correct && t.style !== "classic")
      parts.push(tick(box[0] + box[2] - 14, box[1] + 10));
  });

  const [tx, ty, tw, th] = at.title;
  parts.push(textBlock(q.title, tx, ty, tw, th, 60, 720, inkOf(t), false, "left", t, engine));
  if (at.code) {
    const [x, y, w, h] = at.code;
    parts.push(textBlock(q.code, x + 36, y + 20, w - 72, h - 40, 44, 500, inkOf(t), true, "left", t, engine));
  }
  const [px, py, pw, ph] = at.pill;
  parts.push(
    textBlock(
      "Question " + String(n + 1).padStart(2, "0"),
      px + pw / 2,
      py,
      pw - 20,
      ph,
      33,
      600,
      t.style === "bento" ? textOn(t.accent) : inkOf(t),
      false,
      "center",
      t,
      engine,
    ),
  );
  at.options.forEach((box, i) => {
    const [x, y, w, h] = box;
    const [bx, , b] = tile(box);
    const correct = reveal && q.answer === i;
    parts.push(
      textBlock(q.labels[i], bx + b / 2, y, b, h, b * 0.6, 700, badgeInk(t, correct), false, "center", t, engine),
    );
    parts.push(
      textBlock(q.options[i], x + 58 + b, y + 6, w - 90 - b, h - 12, 43, 550, correct ? "#ffffff" : inkOf(t), false, "left", t, engine),
    );
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SLIDE_W}" height="${SLIDE_H}" viewBox="0 0 ${SLIDE_W} ${SLIDE_H}"><defs>${defs.markup}</defs>${parts.join("")}</svg>`;
}
