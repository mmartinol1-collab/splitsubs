import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import JSZip from "jszip";
import { Presentation } from "@oai/artifact-tool";

const {
  SKILL_DIR,
  SRC_PNG,
  SRC_PPTX,
  OUTPUT_PNG,
  OUTPUT_PPTX,
} = process.env;

for (const [key, value] of Object.entries({ SKILL_DIR, SRC_PNG, SRC_PPTX, OUTPUT_PNG, OUTPUT_PPTX })) {
  if (!path.isAbsolute(value ?? "")) throw new Error(`${key} debe ser una ruta absoluta`);
}

const { resolvePresentationFont } = await import(
  pathToFileURL(path.join(SKILL_DIR, "container_tools/artifact_tool_utils.mjs")).href,
);

const family = resolvePresentationFont();
const sourcePng = await fs.readFile(SRC_PNG);
const sourceBlob = sourcePng.buffer.slice(sourcePng.byteOffset, sourcePng.byteOffset + sourcePng.byteLength);

const presentation = Presentation.create({ slideSize: { width: 1210, height: 608 } });
const slide = presentation.slides.add();
slide.images.add({
  blob: sourceBlob,
  contentType: "image/png",
  alt: "Lean Canvas original de SplitSubs",
  fit: "contain",
  position: { left: 0, top: 0, width: 1210, height: 608 },
});

const C = {
  segmentFill: "#F0FAF7",
  text: "#26363B",
  blue: "#2C66B8",
  teal: "#009B82",
  gold: "#C98600",
  white: "#FFFFFF",
};

function shape(geometry, x, y, w, h, fill, lineFill = fill, lineWidth = 0, radius = 0) {
  return slide.shapes.add({
    geometry,
    position: { left: x, top: y, width: w, height: h },
    fill,
    line: { style: "solid", fill: lineFill, width: lineWidth },
    ...(radius ? { borderRadius: radius } : {}),
  });
}

function text(value, x, y, w, h, opts = {}) {
  const box = shape("textbox", x, y, w, h, "none", "none", 0, 0);
  box.text = value;
  box.text.style = {
    typeface: family,
    fontSize: opts.fontSize ?? 11,
    bold: opts.bold ?? false,
    italic: opts.italic ?? false,
    color: opts.color ?? C.text,
    alignment: opts.align ?? "left",
    verticalAlignment: opts.valign ?? "top",
    autoFit: opts.autoFit ?? "shrinkText",
    wrap: "square",
    lineSpacing: opts.lineSpacing ?? 1,
    insets: opts.insets ?? { top: 0, right: 0, bottom: 0, left: 0 },
  };
  return box;
}

function legendDot(x, color, label, width) {
  shape("ellipse", x, 88, 12, 12, color, color, 0);
  text(label, x + 18, 82, width, 24, { fontSize: 11.5, color: C.text, valign: "middle" });
}

function lensBar(x, y, w, color, code = null) {
  shape("roundRect", x, y, w, 5, color, color, 0, 2.5);
  if (!code) return;
  shape("ellipse", x + w - 28, y + 10, 18, 18, color, color, 0);
  text(code, x + w - 28, y + 10, 18, 18, {
    fontSize: 9.5,
    bold: true,
    color: C.white,
    align: "center",
    valign: "middle",
  });
}

// Solo se añaden las tres lentes solicitadas y sus indicadores de color.
legendDot(630, C.blue, "Deseabilidad", 90);
legendDot(748, C.teal, "Factibilidad", 88);
legendDot(868, C.gold, "Viabilidad", 80);

lensBar(51, 136, 221, C.blue);
lensBar(493, 136, 262, C.blue);
lensBar(763, 326, 206, C.blue);
lensBar(976, 136, 222, C.blue);
lensBar(280, 136, 207, C.teal, "F");
lensBar(763, 136, 206, C.teal, "F");
lensBar(280, 326, 207, C.gold, "V");
lensBar(51, 490, 555, C.gold, "V");
lensBar(622, 490, 576, C.gold, "V");

// Se conserva el bloque Segmentos y se refluye únicamente su contenido para sumar
// Early adopters y Tamaño de mercado sin alterar los demás bloques.
shape("rect", 988, 191, 201, 275, C.segmentFill, C.segmentFill, 0);

const sx = 998;
const sw = 184;
text("Usuario", sx, 197, sw, 15, { fontSize: 11.5, bold: true, color: C.teal });
text("Estudiantes y jóvenes\ntrabajadores en Trujillo, Perú\nque comparten gastos.", sx, 215, sw, 40, {
  fontSize: 11.2,
  lineSpacing: 0.98,
});

text("Cliente", sx, 264, sw, 15, { fontSize: 11.5, bold: true, color: C.teal });
text("Organizadores que pagan por\nPremium o usan la versión gratis.", sx, 282, sw, 30, {
  fontSize: 11.2,
  lineSpacing: 0.98,
});

text("Early adopters", sx, 324, sw, 15, { fontSize: 11.5, bold: true, color: C.teal });
text("Quienes pagan primero\ny cobran a sus amigos.", sx, 342, sw, 30, {
  fontSize: 11.2,
  lineSpacing: 0.98,
});

text("Tamaño de mercado", sx, 385, sw, 15, { fontSize: 11.5, bold: true, color: C.teal });
text("Perú: 7,87 M jóvenes\nTrujillo: ≈285 mil jóvenes", sx, 404, sw, 34, {
  fontSize: 11.2,
  lineSpacing: 0.98,
});

const rendered = await presentation.export({ slide, format: "png", scale: 1 });
const renderedBytes = new Uint8Array(await rendered.arrayBuffer());
await fs.writeFile(OUTPUT_PNG, renderedBytes);

// Sustitución quirúrgica del único recurso usado por el Lean Canvas en la diapositiva 2.
// Las otras 13 diapositivas, sus relaciones y sus objetos permanecen sin cambios.
const sourcePptx = await fs.readFile(SRC_PPTX);
const zip = await JSZip.loadAsync(sourcePptx);
zip.file("ppt/media/image3.png", renderedBytes);

const notesPath = "ppt/notesSlides/notesSlide2.xml";
const notesFile = zip.file(notesPath);
if (notesFile) {
  let notesXml = await notesFile.async("string");
  const needle = "Premium a S/ 5.90 con suscripciones y escaneos ilimitados.";
  const addition = " Se añadieron únicamente: Early adopters, tamaño de mercado y la lectura visual de Deseabilidad, Factibilidad y Viabilidad. Tamaño de mercado: Perú, 7,87 millones de jóvenes de 15 a 29 años (INEI, 2023); Trujillo, estimación de 285 mil jóvenes calculada como 1.223.977 habitantes por 23,3 %. Fuentes: https://m.inei.gob.pe/prensa/noticias/poblacion-peruana-alcanzo-los-33-millones-726-mil-personas-en-el-ano-2023-14470/ ; https://www.inei.gob.pe/media/MenuRecursivo/publicaciones_digitales/Est/CompDptal2025/LaLibertad2025.pdf";
  if (!notesXml.includes(needle)) throw new Error("No se encontró el texto esperado en las notas de la diapositiva 2");
  notesXml = notesXml.replace(needle, needle + addition);
  zip.file(notesPath, notesXml);
}

const outputBytes = await zip.generateAsync({
  type: "uint8array",
  compression: "DEFLATE",
  compressionOptions: { level: 6 },
});
await fs.writeFile(OUTPUT_PPTX, outputBytes);

console.log(JSON.stringify({ family, outputPng: OUTPUT_PNG, outputPptx: OUTPUT_PPTX }, null, 2));
