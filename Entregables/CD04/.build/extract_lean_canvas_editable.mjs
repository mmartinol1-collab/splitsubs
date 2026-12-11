import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Presentation, PresentationFile } from "@oai/artifact-tool";

const SKILL_DIR = String.raw`C:\Users\Marielsys Martino\.codex\plugins\cache\openai-primary-runtime\presentations\26.909.12148\skills\presentations`;
const RUNTIME_PYTHON = String.raw`C:\Users\Marielsys Martino\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe`;
const workspaceDir = String.raw`C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\SplitSubs\Entregables\CD04`;
const stagingDir = path.join(workspaceDir, ".build", "lean-canvas-editable");
const outputDir = path.join(workspaceDir, "Lean Canvas");
const candidatePath = path.join(stagingDir, "candidate.pptx");
const finalPath = path.join(outputDir, "SplitSubs - Lean Canvas editable v3.pptx");
const receiptPath = path.join(stagingDir, "SplitSubs - Lean Canvas editable v3.validation.json");
const iconPath = path.join(workspaceDir, "assets", "splitsubs-icon.png");

await fs.mkdir(stagingDir, { recursive: true });
await fs.mkdir(outputDir, { recursive: true });

const family = "Arial";
const presentation = Presentation.create({ slideSize: { width: 1280, height: 720 } });
const slide = presentation.slides.add();

const C = {
  bg: "#FFFFFF",
  navy: "#0B4F82",
  text: "#27373F",
  muted: "#687981",
  purple: "#6754E8",
  orange: "#FF6842",
  d: "#2C66B8",
  f: "#009B82",
  v: "#C98600",
  blueBorder: "#A9D5F4",
  greenBorder: "#9DDDCB",
  orangeBorder: "#FFB283",
  paleBlue: "#F4F9FF",
  paleMint: "#F1FBF7",
  palePeach: "#FFF6F1",
  white: "#FFFFFF",
};

function shape(geometry, x, y, w, h, fill = "none", lineFill = "none", lineWidth = 0, radius = 0, name) {
  return slide.shapes.add({
    geometry,
    ...(name ? { name } : {}),
    position: { left: x, top: y, width: w, height: h },
    fill,
    line: { style: "solid", fill: lineFill, width: lineWidth },
    ...(radius ? { borderRadius: radius } : {}),
  });
}

function text(value, x, y, w, h, opts = {}) {
  const box = shape("textbox", x, y, w, h, opts.fill ?? "none", opts.lineFill ?? "none", opts.lineWidth ?? 0, opts.radius ?? 0, opts.name);
  box.text = value;
  box.text.style = {
    typeface: family,
    fontSize: opts.fontSize ?? 14,
    bold: opts.bold ?? false,
    italic: opts.italic ?? false,
    color: opts.color ?? C.text,
    alignment: opts.align ?? "left",
    verticalAlignment: opts.valign ?? "top",
    autoFit: opts.autoFit ?? "shrinkText",
    wrap: "square",
    lineSpacing: opts.lineSpacing ?? 1.04,
    insets: opts.insets ?? { top: 1, right: 1, bottom: 1, left: 1 },
  };
  return box;
}

function card(x, y, w, h, { fill, border, risk, title, titleColor = C.navy, body, bodySize = 14, titleSize = 17, badge = false }) {
  shape("roundRect", x, y, w, h, fill, border, 1.1, 13);
  shape("roundRect", x, y, w, 5, risk, risk, 0, 3);
  text(title, x + 18, y + 17, w - 36, 26, { fontSize: titleSize, bold: true, color: titleColor, valign: "middle", autoFit: "none" });
  text(body, x + 18, y + 53, w - 36, h - 65, { fontSize: bodySize, color: C.text, lineSpacing: 1.05 });
  if (badge) {
    shape("ellipse", x + w - 31, y + 11, 20, 20, risk, risk, 0);
    text(badge, x + w - 31, y + 12, 20, 18, { fontSize: 10.5, bold: true, color: C.white, align: "center", valign: "middle", insets: { top: 0, right: 0, bottom: 0, left: 0 }, autoFit: "none" });
  }
}

slide.background.fill = C.bg;

text("Lean Canvas de SplitSubs", 56, 27, 550, 46, { fontSize: 31, bold: true, color: C.navy, valign: "middle", autoFit: "none" });
shape("rect", 56, 88, 86, 6, C.orange, C.orange, 0);
text("Suscripciones y salidas, con una fecha de pago para cada persona", 164, 78, 510, 26, { fontSize: 12.5, color: C.muted, valign: "middle", autoFit: "none" });

const legend = [
  { x: 699, label: "Deseabilidad", color: C.d },
  { x: 821, label: "Factibilidad", color: C.f },
  { x: 931, label: "Viabilidad", color: C.v },
];
for (const item of legend) {
  shape("ellipse", item.x, 82, 13, 13, item.color, item.color, 0);
  text(item.label, item.x + 18, 77, 96, 24, { fontSize: 10.5, color: C.text, valign: "middle", autoFit: "none" });
}

text("SplitSubs", 1000, 26, 127, 34, { fontSize: 26, bold: true, color: C.purple, align: "right", valign: "middle", autoFit: "none" });
text("GASTOS COMPARTIDOS", 1003, 62, 126, 15, { fontSize: 7.5, color: C.muted, align: "right", valign: "middle", autoFit: "none" });
const iconSource = await fs.readFile(iconPath);
const iconBytes = iconSource.buffer.slice(iconSource.byteOffset, iconSource.byteOffset + iconSource.byteLength);
slide.images.add({
  blob: iconBytes,
  contentType: "image/png",
  alt: "Ícono de SplitSubs",
  fit: "contain",
  position: { left: 1142, top: 13, width: 67, height: 67 },
  geometry: "roundRect",
  borderRadius: 10,
});

const topY = 126;
shape("roundRect", 52, topY, 220, 346, C.paleBlue, C.blueBorder, 1.1, 13);
shape("roundRect", 52, topY, 220, 5, C.d, C.d, 0, 3);
text("1. Problema", 70, 143, 184, 26, { fontSize: 17, bold: true, color: C.navy, valign: "middle", autoFit: "none" });
text("• Fechas de pago distintas hacen difícil saber quién debe pagar, cuánto y cuándo.\n• Al dividir consumos de restaurantes o servicios, calcular montos individuales genera errores, demoras y confusión.\n• Los cobros se dispersan entre WhatsApp, transferencias, Excel y notas, dificultando el seguimiento.\n• Los organizadores pierden tiempo recordando y verificando pagos.", 70, 179, 184, 224, { fontSize: 11.2, color: C.text, lineSpacing: 1.05 });
text("Alternativas existentes", 70, 405, 184, 20, { fontSize: 11.8, bold: true, color: C.navy, autoFit: "none" });
text("WhatsApp, calculadora, recordatorios,\nExcel y notas personales.", 70, 429, 184, 39, { fontSize: 11.4, color: C.text, lineSpacing: 1.05 });

card(280, topY, 208, 182, {
  fill: C.white, border: C.blueBorder, risk: C.f,
  title: "4. Solución",
  body: "Calendario individual.\nLectura de boletas.\nReparto igual o por plato.\nPagos y recordatorios.",
  bodySize: 14.6, badge: "F",
});

card(280, 316, 208, 156, {
  fill: C.white, border: C.blueBorder, risk: C.v,
  title: "8. Métricas",
  body: "Grupos activos.\nPagos a tiempo.\nRetención mensual.\nConversión a Premium.",
  bodySize: 14.2, badge: "V",
});

shape("roundRect", 496, topY, 260, 346, C.palePeach, C.orangeBorder, 1.1, 13);
shape("roundRect", 496, topY, 260, 5, C.d, C.d, 0, 3);
text("3. Propuesta única de valor", 516, 143, 220, 28, { fontSize: 16.2, bold: true, color: C.orange, valign: "middle", autoFit: "none" });
text("Cada persona,\nsu monto\ny su fecha.", 516, 192, 210, 104, { fontSize: 26, bold: true, color: C.navy, lineSpacing: 0.98, autoFit: "none" });
text("SplitSubs organiza tus\nsuscripciones y salidas\nen un solo lugar.\n\nSabes cuánto te deben,\ncuándo te pagarán y qué\npagos ya recibiste.", 516, 305, 210, 140, { fontSize: 14.2, color: C.text, lineSpacing: 1.05 });

card(764, topY, 208, 182, {
  fill: C.white, border: C.blueBorder, risk: C.f,
  title: "9. Ventaja especial",
  body: "Experiencia directa de\nquien organiza y paga.\n\nHistorial de cada grupo\npara organizar cobros\nrecurrentes.",
  bodySize: 13.8, badge: "F",
});

card(764, 316, 208, 156, {
  fill: C.white, border: C.blueBorder, risk: C.d,
  title: "5. Canales",
  body: "Recomendaciones.\nTikTok e Instagram.\nGrupos universitarios.\nEnlace web y tiendas.",
  bodySize: 13.6,
});

shape("roundRect", 980, topY, 218, 346, C.paleMint, C.greenBorder, 1.1, 13);
shape("roundRect", 980, topY, 218, 5, C.d, C.d, 0, 3);
text("2. Segmentos", 1000, 143, 178, 28, { fontSize: 17, bold: true, color: C.f, valign: "middle", autoFit: "none" });
text("Usuario", 1000, 190, 178, 19, { fontSize: 12.2, bold: true, color: C.f, autoFit: "none" });
text("Estudiantes y jóvenes\ntrabajadores en Trujillo, Perú\nque comparten gastos.", 1000, 210, 178, 47, { fontSize: 10.7, color: C.text });
text("Cliente", 1000, 266, 178, 19, { fontSize: 12.2, bold: true, color: C.f, autoFit: "none" });
text("Organizadores que pagan por\nPremium o usan la versión gratis.", 1000, 286, 178, 38, { fontSize: 10.7, color: C.text });
text("Early adopters", 1000, 331, 178, 19, { fontSize: 12.2, bold: true, color: C.f, autoFit: "none" });
text("Quienes pagan primero\ny cobran a sus amigos.", 1000, 351, 178, 34, { fontSize: 10.7, color: C.text });
text("Tamaño de mercado", 1000, 391, 178, 19, { fontSize: 12.2, bold: true, color: C.f, autoFit: "none" });
text("Perú: 7,87 M jóvenes\nTrujillo: ≈285 mil jóvenes", 1000, 412, 178, 34, { fontSize: 10.7, color: C.text });

card(52, 490, 556, 112, {
  fill: C.paleBlue, border: C.blueBorder, risk: C.v,
  title: "7. Estructura de costos",
  body: "Desarrollo y mantenimiento. Alojamiento y almacenamiento.\nLectura de boletas y avisos. Soporte y captación de usuarios.",
  bodySize: 14.1, badge: "V",
});

card(622, 490, 576, 112, {
  fill: C.paleMint, border: C.greenBorder, risk: C.v,
  title: "6. Flujos de ingresos",
  titleColor: C.f,
  body: "Gratis: hasta 3 suscripciones compartidas y 1 escaneo diario.\nPremium: S/ 5.90 al mes con suscripciones y escaneos ilimitados.",
  bodySize: 14.1, badge: "V",
});

const inspection = await presentation.inspect({
  kind: "slide,textbox,shape,image,table,chart,notes,layout",
  maxChars: 50000,
});
for (const requiredText of ["Lean Canvas de SplitSubs", "Early adopters", "Tamaño de mercado", "S/ 5.90"]) {
  if (!inspection.ndjson.includes(requiredText)) throw new Error(`Falta contenido requerido: ${requiredText}`);
}

await (await PresentationFile.exportPptx(presentation)).save(candidatePath);

const { finalizePresentation } = await import(
  pathToFileURL(path.join(SKILL_DIR, "container_tools", "artifact_tool_utils.mjs")).href
);

await finalizePresentation({
  workspaceDir,
  candidatePath,
  finalPath,
  pythonExecutable: RUNTIME_PYTHON,
  integrityValidatorPath: path.join(SKILL_DIR, "container_tools", "inspect_presentation_package_integrity.py"),
  layoutValidatorPath: path.join(SKILL_DIR, "container_tools", "inspect_presentation_layout_geometry.py"),
  layoutArgs: [
    "--expected-slide-size-emu", "12192000,6858000",
    "--validate-bullet-geometry",
    "--validate-heading-fit",
  ],
  explicitTotalSlideCount: 1,
  requiredNativeTableOwnerSlides: [],
  requiredNativeChartOwnerSlides: [],
  fontPolicy: { basis: "design", families: [family] },
  verifyArtifactToolImport: true,
  receiptPath,
});

console.log(JSON.stringify({ finalPath, slideCount: presentation.slides.items.length, family }, null, 2));
