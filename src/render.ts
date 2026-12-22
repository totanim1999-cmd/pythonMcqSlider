import { type Quiz } from "./quiz";
import { badge, panel, resetScenes, sans, scene, tick } from "./skins";
import { inkOf, textOn, themes } from "./themes";
// Kalpurush only covers Bangla (see its unicode-range), so Latin text falls
// through to the second font.
const mono = 'Kalpurush, "JetBrains Mono", monospace';
let loading: Promise<void> | undefined;
// Scenes include the "Python Quiz" title, so any drawn before the fonts
// arrived are thrown away once.
export const fontsReady = () =>
  (loading ??= Promise.all([
    document.fonts.load("16px Kalpurush", "ক"),
    document.fonts.load('650 39px "Inter Variable"'),
    document.fonts.load('16px "JetBrains Mono"'),
    document.fonts.ready,
  ]).then(resetScenes));
const darkSyntax = {
  call: "#70cfff",
  number: "#ffbc79",
  string: "#8cf3c4",
  operator: "#ef8dff",
  plain: "#f7f6ff",
};
const lightSyntax = {
  call: "#1a56b8",
  number: "#a3460b",
  string: "#0e6a4b",
  operator: "#93259f",
  plain: "#1b1e30",
};
export function draw(
  canvas: HTMLCanvasElement,
  q: Quiz,
  n: number,
  t: number,
  reveal = false,
  small = false,
  pixelScale = 1,
  textOnly = false,
) {
  const w = (small ? 400 : 1920) * pixelScale;
  canvas.width = w;
  canvas.height = (w * 9) / 16;
  const c = canvas.getContext("2d")!;
  c.scale(w / 1600, w / 1600);
  if (!textOnly) c.drawImage(background(t), 0, 0, 1600, 900);
  else {
    c.fillStyle = "white";
    c.font = `650 39px ${sans}`;
    c.fillText("Python Quiz", 176, 103);
  }
  function box(
    x: number,
    y: number,
    width: number,
    height: number,
    r: number,
    fill: string,
    line: string,
  ) {
    if (textOnly) return;
    c.beginPath();
    c.roundRect(x, y, width, height, r);
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = line;
    c.lineWidth = 2;
    c.stroke();
  }
  box(1228, 48, 282, 76, 38, "#ffffff16", "#ffffff42");
  c.fillStyle = "white";
  c.textAlign = "center";
  c.font = `600 33px ${sans}`;
  c.fillText("Question " + String(n + 1).padStart(2, "0"), 1369, 98);
  c.textAlign = "left";
  function text(
    value: string,
    x: number,
    y: number,
    width: number,
    height: number,
    size: number,
    bold: number,
    code = false,
  ) {
    let lines: string[] = [];
    do {
      c.font = `${bold} ${size}px ${code ? mono : sans}`;
      lines = [];
      for (const row of value.split("\n")) {
        let line = "";
        for (const word of row.split(/(\s+)/)) {
          if (c.measureText(line + word).width > width && line.trim()) {
            lines.push(line.trimEnd());
            line = "";
          }
          line += word;
        }
        lines.push(line);
      }
      if (lines.length * size * 1.25 <= height) break;
      size -= 2;
    } while (size > 6);
    c.fillStyle = "white";
    c.textBaseline = "middle";
    lines.forEach((line, i) => {
      const cy = y + height / 2 + (i - (lines.length - 1) / 2) * size * 1.25;
      if (code && c.measureText(line).width <= width) {
        let dx = x;
        for (const token of line.split(
          /(\bprint\b|\b\d+\b|".*?"|'.*?'|\*\*|\/\/|[+\-*%=])/g,
        )) {
          c.fillStyle =
            token === "print"
              ? "#70cfff"
              : /^\d/.test(token)
                ? "#ffbc79"
                : /^["']/.test(token)
                  ? "#8cf3c4"
                  : /^[+\-*%=/]/.test(token)
                    ? "#ef8dff"
                    : "#f7f6ff";
          c.fillText(token, dx, cy);
          dx += c.measureText(token).width;
        }
      } else c.fillText(line, x, cy, width);
    });
  }
  const rows = q.options.length;
  text(q.title, 90, 140, 1420, 140, 60, 720);
  const gap = rows > 5 ? 12 : 21;
  const h = Math.min(164, (523 - gap * (rows - 1)) / rows);
  // The rest of the left side is deliberately left as plain theme background.
  if (q.code) {
    const height = Math.min(523, 116 + 55 * (q.code.split("\n").length - 1));
    box(90, 307, 826, height, 21, "#080b22ed", "#ffffff32");
    text(q.code, 126, 327, 754, height - 40, 44, 500, true);
  }
  q.options.forEach((o, i) => {
    const x = 964,
      y = 307 + i * (h + gap),
      correct = reveal && i === q.answer;
    box(
      x,
      y,
      546,
      h,
      24,
      correct ? "#08795c" : "#ffffff18",
      correct ? "#5effc6" : "#ffffff52",
    );
    const b = Math.min(68, h * 0.72);
    box(
      x + 30,
      y + (h - b) / 2,
      b,
      b,
      17,
      correct ? "#19af80" : themes[t][3] + "9c",
      "#ffffff14",
    );
    c.textAlign = "center";
    text(q.labels[i], x + 30 + b / 2, y, b, h, 41, 700);
    c.textAlign = "left";
    text(o, x + 58 + b, y + 6, 456 - b, h - 12, 43, 550);
  });
}
export async function exportDeck(slides: Quiz[], theme: number) {
  await fontsReady();
  const { default: PowerPoint } = await import("pptxgenjs");
  const deck = new PowerPoint();
  deck.layout = "LAYOUT_WIDE";
  deck.title = "Python Quiz";
  const canvas = document.createElement("canvas");
  slides.forEach((q, i) => {
    draw(canvas, q, i, theme);
    const page = deck.addSlide();
    page.addImage({
      data: canvas.toDataURL("image/jpeg", 0.95),
      x: 0,
      y: 0,
      w: 13.3333,
      h: 7.5,
    });
    if (q.answer >= 0)
      page.addNotes(`Answer: ${q.labels[q.answer]}) ${q.options[q.answer]}`);
  });
  await deck.writeFile({ fileName: "Python Quiz.pptx" });
}
