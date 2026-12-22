import { jsPDF } from "jspdf";
import "svg2pdf.js";
import { faPython } from "@fortawesome/free-brands-svg-icons";
import { themes, type Quiz } from "./quiz";
import { draw, fontsReady } from "./render";

const svgNS = "http://www.w3.org/2000/svg";
function backgroundSvg(theme: number) {
  const [, dark, mid, accent] = themes[theme];
  const paths = String(faPython.icon[4]).split("M").slice(1);
  const stars = Array.from({ length: 180 }, (_, i) => {
    const x = (i * 823.4) % 1610;
    const y = 450 + 445 * Math.sin(i * i);
    const r = (i % 3) * 0.75 + 0.5;
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${i % 4 ? 0.27 : 0.53}"/>`;
  }).join("");
  const waves = Array.from({ length: 84 }, (_, i) => {
    const alpha = i < 38 ? 0.51 : 0.29;
    return `<path d="M360 ${1010 + i * 3} C940 ${540 + i * 6} 1260 ${1310 - i * 5} 1690 ${-40 + i * 9}" fill="none" stroke="${accent}" stroke-opacity="${alpha}" stroke-width="1.7"/><path d="M-100 ${720 + i * 4} C550 ${1200 - i * 2} 1230 ${590 + i * 7} 1700 ${310 + i * 4}" fill="none" stroke="${accent}" stroke-opacity="0.28" stroke-width="1.7"/>`;
  }).join("");
  const python = paths.length >= 4
    ? `<g transform="translate(88 50) scale(.148)"><path d="M${paths[0]}M${paths[1]}" fill="#ffda4b" fill-rule="evenodd"/><path d="M${paths[2]}M${paths[3]}" fill="#60aff0" fill-rule="evenodd"/></g>`
    : "";
  return `<defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${dark}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
    <radialGradient id="glowA"><stop stop-color="${accent}" stop-opacity="0.46"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
    <radialGradient id="glowB"><stop stop-color="${accent}" stop-opacity="0.25"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#bg)"/>
  <ellipse cx="1540" cy="480" rx="680" ry="680" fill="url(#glowA)"/><ellipse cx="170" cy="1010" rx="480" ry="480" fill="url(#glowB)"/>
  ${stars}${waves}
  <ellipse cx="1550" cy="460" rx="200" ry="200" fill="url(#glowA)"/><ellipse cx="1200" cy="814" rx="180" ry="180" fill="url(#glowA)"/>
  ${python}`;
}

function vectorSlide(q: Quiz, theme: number, textPng: string) {
  const rows = q.options.length;
  const gap = rows > 5 ? 12 : 21;
  const h = Math.min(164, (523 - gap * (rows - 1)) / rows);
  const cards = q.options.map((_, i) => {
    const y = 307 + i * (h + gap);
    const b = Math.min(68, h * 0.72);
    return `<rect x="964" y="${y}" width="546" height="${h}" rx="24" fill="#ffffff" fill-opacity="0.094" stroke="#ffffff" stroke-opacity="0.32" stroke-width="2"/>
      <rect x="${964 + 30}" y="${y + (h - b) / 2}" width="${b}" height="${b}" rx="17" fill="${themes[theme][3]}" fill-opacity="0.61" stroke="#ffffff" stroke-opacity="0.08" stroke-width="2"/>`;
  }).join("");
  const codeHeight = Math.min(523, 116 + 55 * (q.code.split("\n").length - 1));
  const codeBox = q.code
    ? `<rect x="90" y="307" width="826" height="${codeHeight}" rx="21" fill="#080b22" fill-opacity="0.93" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2"/>`
    : "";
  return `<svg xmlns="${svgNS}" width="1600" height="900" viewBox="0 0 1600 900">
    ${backgroundSvg(theme)}
    <rect x="1228" y="48" width="282" height="76" rx="38" fill="#ffffff" fill-opacity="0.09" stroke="#ffffff" stroke-opacity="0.26" stroke-width="2"/>
    ${codeBox}${cards}
    <image x="0" y="0" width="1600" height="900" preserveAspectRatio="none" href="${textPng}"/>
    </svg>`;
}

/**
 * Exports each slide as a vector PDF page. Decorative artwork and cards remain
 * vector paths; the text layer is rendered at 360 dpi so the bundled Bangla
 * font and complex-script shaping are preserved in viewers without that font.
 */
export async function exportPdf(slides: Quiz[], theme: number) {
  await fontsReady();
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: [960, 540],
    compress: true,
    putOnlyUsedFonts: true,
  });
  pdf.setProperties({ title: "Python Quiz", subject: "High-quality quiz slides" });
  const canvas = document.createElement("canvas");
  for (let i = 0; i < slides.length; i++) {
    const q = slides[i];
    // Render text at 360 dpi while keeping the vector artwork resolution-free.
    draw(canvas, q, i, theme, false, false, 2.5, true);
    const svgText = vectorSlide(q, theme, canvas.toDataURL("image/png"));
    const svg = new DOMParser().parseFromString(svgText, "image/svg+xml").documentElement;
    if (i) pdf.addPage([960, 540], "landscape");
    await pdf.svg(svg, { x: 0, y: 0, width: 960, height: 540 });
  }
  pdf.save("Python Quiz.pdf");
}
