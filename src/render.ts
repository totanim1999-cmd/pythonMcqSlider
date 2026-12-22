import { faPython } from "@fortawesome/free-brands-svg-icons";
import { themes, type Quiz } from "./quiz";
// Kalpurush only covers Bangla (see its unicode-range), so Latin text falls
// through to the second font.
const sans = 'Kalpurush, "Inter Variable", sans-serif';
const mono = 'Kalpurush, "JetBrains Mono", monospace';
export const fontsReady = () =>
  Promise.all([
    document.fonts.load("16px Kalpurush", "ক"),
    document.fonts.ready,
  ]);
const cache = new Map<number, HTMLCanvasElement>();
function background(t: number) {
  const saved = cache.get(t);
  if (saved) return saved;
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1080;
  const g = canvas.getContext("2d")!;
  g.scale(1.2, 1.2);
  const [, dark, mid, accent] = themes[t];
  const grad = g.createLinearGradient(0, 0, 1490, 540);
  grad.addColorStop(0, dark);
  grad.addColorStop(1, mid);
  g.fillStyle = grad;
  g.fillRect(0, 0, 1600, 900);
  function glow(x: number, y: number, r: number, color: string) {
    const a = g.createRadialGradient(x, y, 0, x, y, r);
    a.addColorStop(0, color);
    a.addColorStop(1, color.slice(0, 7) + "00");
    g.fillStyle = a;
    g.fillRect(0, 0, 1600, 900);
  }
  glow(1540, 480, 680, accent + "75");
  glow(170, 1010, 480, accent + "40");
  for (let i = 0; i < 180; i++) {
    g.fillStyle = i % 4 ? "#ffffff45" : "#ffffff88";
    g.beginPath();
    g.arc(
      (i * 823.4) % 1610,
      450 + 445 * Math.sin(i * i),
      (i % 3) * 0.75 + 0.5,
      0,
      7,
    );
    g.fill();
  }
  g.globalCompositeOperation = "screen";
  for (let i = 0; i < 84; i++) {
    g.beginPath();
    g.moveTo(360, 1010 + i * 3);
    g.bezierCurveTo(940, 540 + i * 6, 1260, 1310 - i * 5, 1690, -40 + i * 9);
    g.lineWidth = 1.7;
    g.strokeStyle = accent + (i < 38 ? "83" : "49");
    g.stroke();
    g.beginPath();
    g.moveTo(-100, 720 + i * 4);
    g.bezierCurveTo(550, 1200 - i * 2, 1230, 590 + i * 7, 1700, 310 + i * 4);
    g.strokeStyle = accent + "48";
    g.stroke();
  }
  glow(1550, 460, 200, accent + "78");
  glow(1200, 814, 180, accent + "59");
  g.globalCompositeOperation = "source-over";
  g.save();
  g.translate(88, 50);
  g.scale(0.148, 0.148);
  const paths = String(faPython.icon[4]).split("M").slice(1);
  [0, 2].forEach((i) => {
    g.fillStyle = i ? "#60aff0" : "#ffda4b";
    g.fill(new Path2D("M" + paths[i] + "M" + paths[i + 1]), "evenodd");
  });
  g.restore();
  g.fillStyle = "white";
  g.font = `650 39px ${sans}`;
  g.fillText("Python Quiz", 176, 103);
  cache.set(t, canvas);
  return canvas;
}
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
