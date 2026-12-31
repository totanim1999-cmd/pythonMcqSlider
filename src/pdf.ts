import { jsPDF } from "jspdf";
import "svg2pdf.js";
import type { Font as HbFont } from "harfbuzzjs";
import { type Quiz } from "./quiz";
import { fontsReady } from "./render";
import { MONO, SANS, slideSvg, type Engine, type GlyphBox, type Shaped } from "./vector";

import kalpurushUrl from "./fonts/kalpurush.ttf?url";
import interUrl from "./fonts/inter-var.ttf?url";
import monoUrl from "./fonts/jetbrains-mono-400.ttf?url";

const PAGE: [number, number] = [960, 540];

type Hb = typeof import("harfbuzzjs");

let engine: Promise<Engine> | undefined;

// Kalpurush only covers Bangla, so Latin runs fall through to Inter. The
// canvas preview resolves the same ranges through the font stack.
const isBangla = (ch: string) => {
  const c = ch.codePointAt(0)!;
  return (
    (c >= 0x980 && c <= 0x9ff) ||
    c === 0x964 ||
    c === 0x965 ||
    c === 0x200c ||
    c === 0x200d ||
    c === 0x25cc
  );
};

function splitRuns(text: string) {
  const runs: { text: string; bangla: boolean }[] = [];
  for (const ch of text) {
    const b = isBangla(ch);
    const last = runs[runs.length - 1];
    if (last && last.bangla === b) last.text += ch;
    else runs.push({ text: ch, bangla: b });
  }
  return runs;
}

async function makeEngine(): Promise<Engine> {
  const HB: Hb = await import("harfbuzzjs");
  const [kalBuf, interBuf, monoBuf] = await Promise.all([
    fetch(kalpurushUrl).then((r) => r.arrayBuffer()),
    fetch(interUrl).then((r) => r.arrayBuffer()),
    fetch(monoUrl).then((r) => r.arrayBuffer()),
  ]);
  const kal = new HB.Font(new HB.Face(new HB.Blob(kalBuf)));
  const inter = new HB.Font(new HB.Face(new HB.Blob(interBuf)));
  const mono = new HB.Font(new HB.Face(new HB.Blob(monoBuf)));
  // The measurement canvas needs the same webfonts the preview uses.
  await fontsReady();
  const ctx = document.createElement("canvas").getContext("2d")!;

  const canvasMiddleBaseline = (text: string, font: string, size: number) => {
    const previous = ctx.textBaseline;
    const sample = text.trim() || (isBangla(text[0] ?? "") ? "ক" : "Ag");
    type Metrics = TextMetrics & {
      emHeightAscent?: number;
      emHeightDescent?: number;
      alphabeticBaseline?: number;
    };
    try {
      ctx.font = font;
      ctx.textBaseline = "alphabetic";
      const metrics = ctx.measureText(sample) as Metrics;
      if (
        typeof metrics.emHeightAscent === "number" &&
        typeof metrics.emHeightDescent === "number"
      )
        return (metrics.emHeightAscent - metrics.emHeightDescent) / 2;

      // Some engines expose the alphabetic baseline relative to the current
      // baseline instead of the em-height metrics.
      ctx.textBaseline = "middle";
      const middle = ctx.measureText(sample) as Metrics;
      if (typeof middle.alphabeticBaseline === "number")
        return -middle.alphabeticBaseline;
      if (
        typeof middle.actualBoundingBoxDescent === "number" &&
        typeof metrics.actualBoundingBoxDescent === "number"
      )
        return middle.actualBoundingBoxDescent - metrics.actualBoundingBoxDescent;
      return size * 0.35;
    } finally {
      ctx.textBaseline = previous;
    }
  };

  const shapeWith = (
    font: HbFont,
    text: string,
    size: number,
    weight: number,
    variable: boolean,
    middleBaseline: number,
  ): Shaped => {
    font.setScale(size, size);
    if (variable) font.setVariations([new HB.Variation("wght", weight)]);
    const buf = new HB.Buffer();
    buf.addText(text);
    buf.guessSegmentProperties();
    HB.shape(font, buf);
    const infos = buf.getGlyphInfos();
    const pos = buf.getGlyphPositions();
    let pen = 0;
    const glyphs: GlyphBox[] = [];
    for (let i = 0; i < infos.length; i++) {
      const gid = infos[i].codepoint;
      glyphs.push({
        path: font.glyphToPath(gid),
        x: pen + pos[i].xOffset,
        // HarfBuzz y offsets point up; SVG screen coordinates point down.
        y: -pos[i].yOffset,
        baseline: middleBaseline,
      });
      pen += pos[i].xAdvance;
    }
    return { glyphs, width: pen };
  };

  return {
    measure: (text, font) => {
      ctx.font = font;
      return ctx.measureText(text).width;
    },
    shape: (text, size, bold, code) => {
      const glyphs: GlyphBox[] = [];
      let width = 0;
      const font = `${bold} ${size}px ${code ? MONO : SANS}`;
      for (const run of splitRuns(text)) {
        const shaped = shapeWith(
          run.bangla ? kal : code ? mono : inter,
          run.text,
          size,
          bold,
          !code && !run.bangla,
          canvasMiddleBaseline(run.text, font, size),
        );
        // Kalpurush has a single weight; the browser fakes bold for the
        // heavy sizes, so the outline is stroked to match.
        for (const g of shaped.glyphs)
          glyphs.push({
            ...g,
            x: g.x + width,
            fake: !code && run.bangla && bold >= 600,
          });
        width += shaped.width;
      }
      return { glyphs, width };
    },
  };
}

const getEngine = () => (engine ??= makeEngine());

/**
 * Exports one page per slide as pure vector PDF: every shape, gradient and
 * glyph outline is stored as PDF drawing operations, so zooming never loses
 * resolution. Text is converted to glyph paths because jsPDF cannot shape
 * Bangla.
 */
export async function exportPdf(slides: Quiz[], theme: number) {
  const eng = await getEngine();
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: PAGE,
    compress: true,
    putOnlyUsedFonts: true,
  });
  pdf.setProperties({ title: "Python Quiz", subject: "Quiz slides" });
  for (let i = 0; i < slides.length; i++) {
    // Let the browser repaint between pages.
    await new Promise((done) => setTimeout(done));
    if (i) pdf.addPage(PAGE, "landscape");
    const svg = slideSvg(slides[i], i, theme, eng);
    const el = new DOMParser().parseFromString(
      svg,
      "image/svg+xml",
    ).documentElement;
    await pdf.svg(el, { x: 0, y: 0, width: PAGE[0], height: PAGE[1] });
  }
  pdf.save("Python Quiz.pdf");
}
