import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Presentation, PresentationFile } from "@oai/artifact-tool";

const { SKILL_DIR, TMP_DIR, OUTPUT_DIR, RUNTIME_PYTHON } = process.env;
for (const [key, value] of Object.entries({ SKILL_DIR, TMP_DIR, OUTPUT_DIR, RUNTIME_PYTHON })) {
  if (!path.isAbsolute(value ?? "")) throw new Error(`${key} debe ser una ruta absoluta`);
}

const { resolvePresentationFont, finalizePresentation } = await import(
  pathToFileURL(path.join(SKILL_DIR, "container_tools/artifact_tool_utils.mjs")).href,
);

await fs.mkdir(TMP_DIR, { recursive: true });
await fs.mkdir(OUTPUT_DIR, { recursive: true });

const family = resolvePresentationFont();
const presentation = Presentation.create({ slideSize: { width: 1280, height: 720 } });

const C = {
  bg: "#FBFAF7",
  white: "#FFFFFF",
  navy: "#0C416A",
  navy2: "#173C4A",
  text: "#203943",
  muted: "#61717A",
  lightText: "#819099",
  border: "#D8E3E8",
  purple: "#6558E8",
  purpleDark: "#4F43C9",
  purplePale: "#F0EEFF",
  purpleMid: "#DDD8FF",
  // Convención visual usada en clase: D = azul, F = verde, V = dorado.
  orange: "#2C66B8",
  orangePale: "#EAF2FB",
  blue: "#009B82",
  bluePale: "#E8F6F2",
  green: "#C98600",
  greenPale: "#FFF2CF",
  yellowPale: "#FFF7DE",
  success: "#2F9E66",
  successPale: "#EAF8F0",
  warning: "#E27B2D",
  warningPale: "#FFF1E6",
  redPale: "#FFF0F0",
  red: "#C54C4C",
};

const SLIDE_W = 1280;
const SLIDE_H = 720;
const FOOTER_Y = 680;

async function bytes(filePath) {
  const source = await fs.readFile(filePath);
  return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
}

const assetDir = path.join(OUTPUT_DIR, "assets");
const leanCanvasBytes = await bytes(path.join(assetDir, "lean-canvas-final.png"));
const iconBytes = await bytes(path.join(assetDir, "splitsubs-icon.png"));

function shape(slide, geometry, x, y, w, h, fill = "none", lineFill = "none", lineWidth = 0, radius = 0, name) {
  return slide.shapes.add({
    geometry,
    ...(name ? { name } : {}),
    position: { left: x, top: y, width: w, height: h },
    fill,
    line: { style: "solid", fill: lineFill, width: lineWidth },
    ...(radius ? { borderRadius: radius } : {}),
  });
}

function rect(slide, x, y, w, h, fill, lineFill = C.border, lineWidth = 1, radius = 16, name) {
  return shape(slide, "roundRect", x, y, w, h, fill, lineFill, lineWidth, radius, name);
}

function text(slide, value, x, y, w, h, opts = {}) {
  const s = shape(slide, "textbox", x, y, w, h, opts.fill ?? "none", opts.lineFill ?? "none", opts.lineWidth ?? 0, opts.radius ?? 0, opts.name);
  s.text = value;
  s.text.style = {
    typeface: family,
    fontSize: opts.fontSize ?? 18,
    bold: opts.bold ?? false,
    italic: opts.italic ?? false,
    color: opts.color ?? C.text,
    alignment: opts.align ?? "left",
    verticalAlignment: opts.valign ?? "top",
    autoFit: opts.autoFit ?? "shrinkText",
    wrap: "square",
    lineSpacing: opts.lineSpacing ?? 1.05,
    insets: opts.insets ?? { top: 2, right: 2, bottom: 2, left: 2 },
  };
  return s;
}

function line(slide, x, y, w, h = 0, color = C.border, width = 1) {
  return shape(slide, "line", x, y, w, h, "none", color, width, 0);
}

function pill(slide, label, x, y, w, fill, color, border = fill, fontSize = 12) {
  rect(slide, x, y, w, 30, fill, border, 1, 15);
  text(slide, label, x + 8, y + 4, w - 16, 22, { fontSize, bold: true, color, align: "center", valign: "middle", insets: { top: 0, right: 0, bottom: 0, left: 0 } });
}

function badge(slide, label, x, y, size, fill, color = C.white, fontSize = 18) {
  shape(slide, "ellipse", x, y, size, size, fill, fill, 0);
  text(slide, label, x, y + 1, size, size - 2, { fontSize, bold: true, color, align: "center", valign: "middle", insets: { top: 0, right: 0, bottom: 0, left: 0 } });
}

function addBrand(slide) {
  text(slide, "SplitSubs", 1070, 39, 112, 26, { fontSize: 18, bold: true, color: C.purple, align: "right", valign: "middle" });
  slide.images.add({ blob: iconBytes, contentType: "image/png", alt: "Ícono de SplitSubs", fit: "contain", position: { left: 1190, top: 32, width: 38, height: 38 }, geometry: "roundRect", borderRadius: 9 });
}

function addFooter(slide, n) {
  line(slide, 64, FOOTER_Y - 8, 1152, 0, C.border, 1);
  text(slide, "SplitSubs · CD04 · Diseño de experimentos", 64, FOOTER_Y, 420, 18, { fontSize: 10, color: C.lightText, valign: "middle" });
  text(slide, String(n).padStart(2, "0"), 1175, FOOTER_Y, 40, 18, { fontSize: 10, bold: true, color: C.lightText, align: "right", valign: "middle" });
}

function addHeader(slide, n, titleValue, subtitleValue = "") {
  slide.background.fill = C.bg;
  text(slide, titleValue, 64, 38, 920, 50, { fontSize: 34, bold: true, color: C.navy, valign: "middle", autoFit: "none" });
  if (subtitleValue) text(slide, subtitleValue, 66, 88, 980, 28, { fontSize: 15, color: C.muted, valign: "middle" });
  addBrand(slide);
  addFooter(slide, n);
}

function setNotes(slide, noteText) {
  slide.speakerNotes.textFrame.setText(noteText);
  slide.speakerNotes.setVisible(true);
}

function smallLabel(slide, label, value, x, y, w, fill = C.white, accent = C.purple) {
  rect(slide, x, y, w, 46, fill, C.border, 1, 10);
  shape(slide, "rect", x, y, 5, 46, accent, accent, 0, 0);
  text(slide, label.toUpperCase(), x + 14, y + 6, w - 22, 12, { fontSize: 8.5, bold: true, color: C.lightText, valign: "middle" });
  text(slide, value, x + 14, y + 20, w - 22, 19, { fontSize: 12.5, bold: true, color: C.text, valign: "middle" });
}

function contentCard(slide, x, y, w, h, opts = {}) {
  rect(slide, x, y, w, h, opts.fill ?? C.white, opts.border ?? C.border, opts.lineWidth ?? 1, opts.radius ?? 18, opts.name);
  if (opts.accent) shape(slide, "rect", x, y, 7, h, opts.accent, opts.accent, 0, 0);
  if (opts.label) text(slide, opts.label, x + 22, y + 18, w - 44, 24, { fontSize: opts.labelSize ?? 14, bold: true, color: opts.labelColor ?? opts.accent ?? C.navy, valign: "middle" });
  if (opts.body) text(slide, opts.body, x + 22, y + (opts.label ? 52 : 22), w - 44, h - (opts.label ? 68 : 44), { fontSize: opts.bodySize ?? 16, color: opts.bodyColor ?? C.text, bold: opts.bodyBold ?? false, lineSpacing: opts.lineSpacing ?? 1.08 });
}

// 1 · Portada
{
  const slide = presentation.slides.add();
  slide.background.fill = C.bg;
  pill(slide, "CD04 · PRÁCTICA 04", 72, 64, 190, C.purplePale, C.purpleDark, C.purpleMid, 12);
  text(slide, "SplitSubs:\nde la idea a la evidencia", 72, 126, 720, 174, { fontSize: 50, bold: true, color: C.navy, lineSpacing: 0.95, autoFit: "none" });
  text(slide, "Mapa de supuestos, priorización y diseño de experimentos de negocio", 74, 318, 650, 68, { fontSize: 22, color: C.muted, lineSpacing: 1.1 });
  rect(slide, 72, 468, 650, 92, C.white, C.border, 1, 18);
  shape(slide, "rect", 72, 468, 10, 92, C.purple, C.purple, 0, 0);
  text(slide, "Cada persona, su monto y su fecha.", 104, 492, 585, 40, { fontSize: 25, bold: true, color: C.purpleDark, valign: "middle" });
  text(slide, "Plan de validación · Sin resultados inventados", 74, 586, 650, 24, { fontSize: 13, color: C.lightText });

  rect(slide, 858, 48, 354, 608, C.purplePale, C.purpleMid, 1, 28);
  slide.images.add({ blob: iconBytes, contentType: "image/png", alt: "Ícono de SplitSubs", fit: "contain", position: { left: 936, top: 104, width: 198, height: 198 }, geometry: "roundRect", borderRadius: 32 });
  text(slide, "VALIDAR ANTES DE ESCALAR", 902, 324, 268, 28, { fontSize: 12, bold: true, color: C.purpleDark, align: "center", valign: "middle" });
  const lenses = [
    { code: "D", label: "Deseabilidad", color: C.orange, pale: C.orangePale },
    { code: "F", label: "Factibilidad", color: C.blue, pale: C.bluePale },
    { code: "V", label: "Viabilidad", color: C.green, pale: C.greenPale },
  ];
  lenses.forEach((item, i) => {
    const y = 378 + i * 72;
    rect(slide, 902, y, 266, 56, item.pale, item.color, 1, 14);
    badge(slide, item.code, 916, y + 10, 36, item.color, C.white, 16);
    text(slide, item.label, 968, y + 12, 180, 30, { fontSize: 18, bold: true, color: C.navy, valign: "middle" });
  });
  addFooter(slide, 1);
  setNotes(slide, "Portada de la Práctica 04. Esta presentación convierte el Lean Canvas final de SplitSubs en hipótesis y planes de prueba; no presenta resultados como si ya hubieran sido obtenidos. Fuentes marco: MT_CD04_IS_2026_20-1, pp. 3–8; MT_CD04_IS_2026_20-2, p. 2.");
}

// 2 · Lean Canvas mejorado y editable
{
  const slide = presentation.slides.add();
  addHeader(slide, 2, "Lean Canvas de SplitSubs");
  text(slide, "Lectura visual por tipo de riesgo", 66, 91, 420, 24, { fontSize: 15, color: C.muted, valign: "middle" });
  const legend = [
    { label: "Deseabilidad", color: C.orange, pale: C.orangePale },
    { label: "Factibilidad", color: C.blue, pale: C.bluePale },
    { label: "Viabilidad", color: C.green, pale: C.greenPale },
  ];
  legend.forEach((item, i) => {
    const x = 610 + i * 190;
    badge(slide, "", x, 91, 18, item.color, item.color, 8);
    text(slide, item.label, x + 28, 88, 150, 26, { fontSize: 13, bold: true, color: C.muted, valign: "middle" });
  });

  const leanCard = (x, y, w, h, titleValue, bodyValue, color, pale, bodySize = 13.2) => {
    rect(slide, x, y, w, h, pale, color, 1.1, 13);
    text(slide, titleValue, x + 13, y + 10, w - 26, 24, { fontSize: 14, bold: true, color, valign: "middle" });
    text(slide, bodyValue, x + 13, y + 42, w - 26, h - 53, { fontSize: bodySize, color: C.text, lineSpacing: 1.04 });
  };

  const topY = 130;
  leanCard(64, topY, 206, 386, "1. PROBLEMA",
    "• Fechas distintas: quién debe, cuánto y cuándo.\n• Dividir boletas por plato o consumo compartido genera errores.\n• WhatsApp, Yape/Plin y Excel fragmentan el cobro.\n\nALTERNATIVAS\nCalculadora, notas, Excel y apps genéricas.",
    C.orange, C.orangePale, 12.6);
  leanCard(278, topY, 202, 188, "4. SOLUCIÓN",
    "• Grupos para cuentas y salidas.\n• Foto de boleta y lectura de productos.\n• Reparto igual o por consumo.\n• Calendario y recordatorios.",
    C.blue, C.bluePale, 12.4);
  leanCard(278, 326, 202, 190, "8. MÉTRICAS CLAVE",
    "• Primer reparto completado.\n• Organizadores activos/mes.\n• Pagos a tiempo.\n• Conversión y retención Premium.",
    C.green, C.greenPale, 12.5);

  rect(slide, 488, topY, 222, 386, C.orangePale, C.orange, 1.1, 13);
  text(slide, "3. PROPUESTA ÚNICA DE VALOR", 502, 140, 194, 40, { fontSize: 14, bold: true, color: C.orange, valign: "middle" });
  text(slide, "Cada persona,\nsu monto y su fecha.", 506, 198, 184, 88, { fontSize: 23, bold: true, color: C.navy, lineSpacing: 0.98, valign: "middle" });
  text(slide, "De la boleta al cobro, SplitSubs reúne suscripciones y salidas sin perseguir pagos.\n\nResultado\nCada integrante sabe qué debe y cuándo pagará.", 506, 306, 184, 174, { fontSize: 14, color: C.text, lineSpacing: 1.08 });

  leanCard(718, topY, 202, 188, "9. VENTAJA ESPECIAL",
    "• Nace del flujo de quien paga primero y cobra.\n• Un historial une cuentas y salidas.\n• Las fechas del grupo afinan recordatorios.",
    C.blue, C.bluePale, 12.6);
  leanCard(718, 326, 202, 190, "5. CANALES",
    "• Embajadores y grupos universitarios.\n• TikTok e Instagram.\n• Referidos por WhatsApp.\n• Web y tiendas de apps.",
    C.orange, C.orangePale, 12.8);
  leanCard(928, topY, 288, 386, "2. SEGMENTOS",
    "USUARIO\nIntegrantes que comparten gastos.\n\nCLIENTE\nOrganizador que paga primero y cobra.\n\nEARLY ADOPTERS\nTrujillanos que coordinan ≥2 gastos/mes con WhatsApp + Yape/Plin.\n\nMERCADO\nTAM 7.87 M · SAM ≈285 mil\nSOM meta 2,000 / 12 meses.",
    C.orange, C.orangePale, 12.4);

  leanCard(64, 526, 570, 118, "7. ESTRUCTURA DE COSTOS",
    "Desarrollo y mantenimiento · OCR · almacenamiento · notificaciones · adquisición, soporte y comisiones.",
    C.green, C.greenPale, 13.4);
  leanCard(646, 526, 570, 118, "6. FLUJOS DE INGRESOS",
    "Gratis: 3 cuentas compartidas + 1 escaneo/día.  Premium: S/ 5.90/mes, cuentas y escaneos ilimitados.",
    C.green, C.greenPale, 13.4);
  text(slide, "TAM/SAM = estimaciones demográficas · SOM = meta interna, no resultado observado", 66, 649, 1148, 17, { fontSize: 9.5, italic: true, color: C.lightText, align: "center", valign: "middle" });
  setNotes(slide, "Lean Canvas mejorado a partir del modelo final de SplitSubs. Convención de color: Deseabilidad (azul) = Problema, Propuesta de valor, Canales y Segmentos; Factibilidad (verde) = Solución y Ventaja especial; Viabilidad (dorado) = Métricas, Estructura de costos y Flujos de ingresos. Fuentes del tamaño de mercado y metodología: INEI, población joven 2023, https://m.inei.gob.pe/prensa/noticias/poblacion-peruana-alcanzo-los-33-millones-726-mil-personas-en-el-ano-2023-14470/ ; INEI, Compendio Estadístico La Libertad 2025, https://www.inei.gob.pe/media/MenuRecursivo/publicaciones_digitales/Est/CompDptal2025/LaLibertad2025.pdf . El SOM es una meta interna de validación, no un dato oficial.");
}

// 3 · Tamaño de mercado y adoptantes tempranos
{
  const slide = presentation.slides.add();
  addHeader(slide, 3, "Tamaño de mercado y adoptantes tempranos", "Empezamos por quien ya organiza y cobra; las cifras son una estimación inicial.");

  const levels = [
    { x: 64, y: 154, w: 650, fill: C.purplePale, line: C.purpleMid, label: "TAM DEMOGRÁFICO", value: "7.87 M", body: "jóvenes de 15–29 años en Perú\nUniverso potencial · INEI 2023", color: C.purpleDark },
    { x: 110, y: 278, w: 604, fill: C.purpleMid, line: C.purple, label: "SAM GEOGRÁFICO", value: "≈285 mil", body: "jóvenes de 15–29 en la provincia de Trujillo\nEstimación: 1,223,977 × 23.3%", color: C.purpleDark },
    { x: 156, y: 402, w: 558, fill: C.purple, line: C.purple, label: "SOM · META 12 MESES", value: "2,000", body: "organizadores activos alcanzables\nMeta interna: 300 Premium (15%)", color: C.white },
  ];
  levels.forEach((l) => {
    rect(slide, l.x, l.y, l.w, 104, l.fill, l.line, 1.2, 18);
    text(slide, l.label, l.x + 22, l.y + 16, 210, 18, { fontSize: 11, bold: true, color: l.color, valign: "middle" });
    text(slide, l.value, l.x + 22, l.y + 38, 200, 44, { fontSize: 30, bold: true, color: l.color, valign: "middle" });
    text(slide, l.body, l.x + 250, l.y + 26, l.w - 274, 56, { fontSize: 14, bold: l.y === 402, color: l.color, lineSpacing: 1.08, valign: "middle" });
  });
  text(slide, "SAM top-down: población 2025 de la provincia de Trujillo × participación nacional de jóvenes 2023.", 82, 526, 614, 40, { fontSize: 11, italic: true, color: C.muted, align: "center", valign: "middle" });
  rect(slide, 82, 574, 614, 54, C.yellowPale, C.green, 1, 14);
  text(slide, "Potencial anual del SOM: 300 × S/ 5.90 × 12 = S/ 21,240", 104, 588, 570, 26, { fontSize: 15, bold: true, color: C.navy, align: "center", valign: "middle" });

  rect(slide, 758, 154, 458, 474, C.white, C.border, 1.2, 20);
  shape(slide, "rect", 758, 154, 458, 66, C.orange, C.orange, 0, 0);
  text(slide, "EARLY ADOPTER", 782, 170, 168, 20, { fontSize: 11, bold: true, color: C.white, valign: "middle" });
  text(slide, "El organizador recurrente", 782, 190, 390, 22, { fontSize: 20, bold: true, color: C.white, valign: "middle" });
  const adopterItems = [
    "Estudia o trabaja en Trujillo.",
    "Paga primero o centraliza la cuenta.",
    "Coordina ≥2 gastos al mes con 3–8 personas.",
    "Usa WhatsApp + Yape/Plin + notas o Excel.",
    "Ya sufrió retrasos, fechas distintas o reclamos.",
  ];
  adopterItems.forEach((item, i) => {
    badge(slide, "✓", 788, 244 + i * 46, 28, C.orangePale, C.orange, 12);
    text(slide, item, 830, 242 + i * 46, 350, 32, { fontSize: 14, color: C.text, valign: "middle" });
  });
  rect(slide, 782, 478, 410, 60, C.orangePale, C.orange, 1, 14);
  text(slide, "MOMENTO DETONANTE", 798, 488, 160, 14, { fontSize: 9.5, bold: true, color: C.orange });
  text(slide, "Vence una suscripción o termina una salida.", 798, 508, 374, 20, { fontSize: 13, bold: true, color: C.navy, valign: "middle" });
  rect(slide, 782, 550, 410, 56, C.bluePale, C.blue, 1, 14);
  text(slide, "TRABAJO QUE QUIERE RESOLVER", 798, 559, 220, 14, { fontSize: 9.5, bold: true, color: C.blue });
  text(slide, "Cobrar lo correcto, a tiempo y sin perseguir.", 798, 578, 374, 18, { fontSize: 13, bold: true, color: C.navy, valign: "middle" });

  text(slide, "Fuentes: INEI 2023 y Compendio La Libertad 2025 · 95.6% de jóvenes de 19–24 usó Internet en el 1.er trimestre de 2025.", 64, 648, 1152, 18, { fontSize: 9.5, color: C.lightText, align: "center", valign: "middle" });
  setNotes(slide, "TAM: 7 millones 867 mil personas de 15 a 29 años en Perú en 2023 (23.3% de la población), fuente oficial INEI: https://m.inei.gob.pe/prensa/noticias/poblacion-peruana-alcanzo-los-33-millones-726-mil-personas-en-el-ano-2023-14470/ . SAM: estimación top-down de 285,187 jóvenes, calculada como la población proyectada 2025 de la provincia de Trujillo (1,223,977) multiplicada por la participación nacional de jóvenes 2023 (23.3%). Fuente de población provincial: INEI, Compendio Estadístico La Libertad 2025, tabla 3.17: https://www.inei.gob.pe/media/MenuRecursivo/publicaciones_digitales/Est/CompDptal2025/LaLibertad2025.pdf . SOM: meta interna de 2,000 organizadores activos en 12 meses, con 300 Premium (15%); no es un dato observado. Potencial anual: 300 × S/ 5.90 × 12 = S/ 21,240. Madurez digital: 95.6% de la población de 19 a 24 años usó Internet en el primer trimestre de 2025, INEI: https://www1.inei.gob.pe/media/MenuRecursivo/boletines/informe-tecnico_tecnologiasdelainformacion_ene_feb_mar2025.pdf . Las cifras de mercado deben validarse con investigación primaria del segmento.");
}

// 4 · Proceso
{
  const slide = presentation.slides.add();
  addHeader(slide, 4, "Del modelo al experimento", "La validación reduce incertidumbre en una secuencia simple y repetible.");
  const steps = [
    { n: "01", t: "Identificar", b: "Extraer supuestos del Lean Canvas.", c: C.orange, p: C.orangePale },
    { n: "02", t: "Mapear", b: "Clasificar riesgos D / F / V.", c: C.blue, p: C.bluePale },
    { n: "03", t: "Priorizar", b: "Importancia alta + poca evidencia.", c: C.purple, p: C.purplePale },
    { n: "04", t: "Diseñar", b: "Prueba, métrica y criterio previo.", c: C.green, p: C.greenPale },
  ];
  steps.forEach((s, i) => {
    const x = 64 + i * 288;
    rect(slide, x, 162, 244, 240, C.white, C.border, 1, 20);
    shape(slide, "rect", x, 162, 244, 10, s.c, s.c, 0, 0);
    badge(slide, s.n, x + 20, 194, 48, s.c, C.white, 13);
    text(slide, s.t, x + 22, 258, 200, 34, { fontSize: 24, bold: true, color: C.navy, valign: "middle" });
    text(slide, s.b, x + 22, 310, 200, 70, { fontSize: 16, color: C.muted, lineSpacing: 1.08 });
    if (i < steps.length - 1) {
      shape(slide, "rightArrow", x + 249, 260, 30, 30, C.purpleMid, C.purpleMid, 0);
    }
  });
  rect(slide, 64, 444, 1152, 148, C.navy, C.navy, 0, 20);
  text(slide, "UNA PRUEBA CONECTA UN SUPUESTO CON UNA DECISIÓN", 92, 466, 1096, 26, { fontSize: 15, bold: true, color: C.white, align: "center", valign: "middle" });
  const decisions = [
    { label: "CONTINUAR", body: "El criterio se alcanza", color: C.success },
    { label: "AJUSTAR", body: "La señal es parcial", color: C.warning },
    { label: "DESCARTAR / PIVOTAR", body: "El supuesto falla", color: C.purple },
  ];
  decisions.forEach((d, i) => {
    const x = 110 + i * 356;
    rect(slide, x, 508, 326, 60, C.white, C.white, 0, 14);
    badge(slide, String(i + 1), x + 14, 520, 34, d.color, C.white, 14);
    text(slide, d.label, x + 60, 516, 238, 20, { fontSize: 13, bold: true, color: d.color, valign: "middle" });
    text(slide, d.body, x + 60, 537, 238, 18, { fontSize: 12, color: C.muted, valign: "middle" });
  });
  pill(slide, "1 hipótesis · 1 prueba · 1 criterio definido antes de medir", 360, 618, 560, C.purplePale, C.purpleDark, C.purpleMid, 12);
  setNotes(slide, "Fuentes: MP_CD04_IS_2026_20-1, pp. 4–8; MT_CD04_IS_2026_20-1, pp. 16–22; MT_CD04_IS_2026_20-2, pp. 6–11. El umbral se fija antes de observar resultados para evitar sesgo de confirmación.");
}

// 5 · Inventario D/F/V
{
  const slide = presentation.slides.add();
  addHeader(slide, 5, "Inventario de supuestos", "Una nota = una hipótesis. Ninguna afirmación se presenta todavía como validada.");
  const cols = [
    {
      x: 64, color: C.orange, pale: C.orangePale, title: "DESEABILIDAD", q: "¿Lo quieren?", items: [
        ["D1", "Existe confusión recurrente para saber quién debe, cuánto y cuándo."],
        ["D2", "Fechas individuales y recordatorios reducen el seguimiento manual."],
        ["D3", "Escanear la boleta y asignar platos aporta más valor que dividir a mano."],
      ],
    },
    {
      x: 456, color: C.blue, pale: C.bluePale, title: "FACTIBILIDAD", q: "¿Podemos hacerlo?", items: [
        ["F1", "OCR y edición manual convierten boletas reales en repartos correctos."],
        ["F2", "Calendario y avisos gestionan fechas individuales de forma confiable."],
        ["F3", "El flujo principal puede completarse desde el celular sin asistencia."],
      ],
    },
    {
      x: 848, color: C.green, pale: C.greenPale, title: "VIABILIDAD", q: "¿Puede sostenerse?", items: [
        ["V1", "Organizadores muestran compromiso real de pago por S/ 5.90 al mes."],
        ["V2", "Los límites del plan Gratis impulsan la conversión a Premium."],
        ["V3", "El precio cubre OCR, almacenamiento, avisos y operación."],
      ],
    },
  ];
  cols.forEach((col) => {
    rect(slide, col.x, 136, 368, 500, C.white, col.color, 1.2, 20);
    shape(slide, "rect", col.x, 136, 368, 66, col.color, col.color, 0, 0);
    text(slide, col.title, col.x + 20, 149, 220, 22, { fontSize: 16, bold: true, color: C.white, valign: "middle" });
    text(slide, col.q, col.x + 238, 149, 110, 22, { fontSize: 12, bold: true, color: C.white, align: "right", valign: "middle" });
    col.items.forEach(([code, body], idx) => {
      const y = 222 + idx * 132;
      rect(slide, col.x + 18, y, 332, 112, col.pale, col.color, 1, 14);
      badge(slide, code, col.x + 32, y + 18, 48, col.color, C.white, 15);
      text(slide, body, col.x + 94, y + 17, 238, 78, { fontSize: 15.5, color: C.text, valign: "middle", lineSpacing: 1.04 });
    });
  });
  setNotes(slide, "Fuente metodológica: MP_CD04_IS_2026_20-2, p. 14; MT_CD04_IS_2026_20-2, p. 3. Supuestos construidos a partir del Lean Canvas final de SplitSubs. D = clientes, problemas y valor; F = capacidades y operación; V = ingresos, costes y sostenibilidad.");
}

// 6 · Matriz
{
  const slide = presentation.slides.add();
  addHeader(slide, 6, "Mapa de supuestos: ¿qué probamos primero?", "Eje Y: importancia. Eje X: evidencia disponible, de mayor a menor.");
  const mx = 92, my = 164, mw = 770, mh = 430, hx = mx + mw / 2, hy = my + mh / 2;
  shape(slide, "rect", mx, my, mw / 2, mh / 2, C.successPale, C.border, 0);
  shape(slide, "rect", hx, my, mw / 2, mh / 2, C.purplePale, C.border, 0);
  shape(slide, "rect", mx, hy, mw / 2, mh / 2, C.white, C.border, 0);
  shape(slide, "rect", hx, hy, mw / 2, mh / 2, C.warningPale, C.border, 0);
  rect(slide, mx, my, mw, mh, "none", C.navy, 2, 0);
  line(slide, hx, my, 0, mh, C.navy, 2);
  line(slide, mx, hy, mw, 0, C.navy, 2);
  text(slide, "COMPARTIR EVIDENCIA", mx + 18, my + 12, 220, 24, { fontSize: 12, bold: true, color: C.success, valign: "middle" });
  text(slide, "EXPERIMENTAR PRIMERO", hx + 18, my + 12, 240, 24, { fontSize: 12, bold: true, color: C.purpleDark, valign: "middle" });
  text(slide, "MENOR PRIORIDAD", mx + 18, hy + 12, 180, 24, { fontSize: 12, bold: true, color: C.lightText, valign: "middle" });
  text(slide, "PLANIFICAR DESPUÉS", hx + 18, hy + 12, 220, 24, { fontSize: 12, bold: true, color: C.warning, valign: "middle" });
  text(slide, "MÁS IMPORTANTE", mx + 280, my - 30, 210, 24, { fontSize: 11, bold: true, color: C.navy, align: "center", valign: "middle" });
  text(slide, "MENOS IMPORTANTE", mx + 280, my + mh + 5, 210, 24, { fontSize: 11, bold: true, color: C.muted, align: "center", valign: "middle" });
  text(slide, "MÁS EVIDENCIA", mx, my + mh + 28, 170, 20, { fontSize: 10, bold: true, color: C.muted });
  text(slide, "MENOS EVIDENCIA", mx + mw - 170, my + mh + 28, 170, 20, { fontSize: 10, bold: true, color: C.muted, align: "right" });
  const dots = [
    { code: "F2", x: 288, y: 250, c: C.blue },
    { code: "F3", x: 382, y: 320, c: C.blue },
    { code: "D1", x: 705, y: 230, c: C.orange },
    { code: "F1", x: 760, y: 300, c: C.blue },
    { code: "V1", x: 630, y: 280, c: C.green },
    { code: "D2", x: 596, y: 425, c: C.orange },
    { code: "D3", x: 715, y: 468, c: C.orange },
    { code: "V2", x: 788, y: 510, c: C.green },
    { code: "V3", x: 610, y: 538, c: C.green },
  ];
  dots.forEach((d) => {
    rect(slide, d.x, d.y, 54, 34, d.c, d.c, 0, 12);
    text(slide, d.code, d.x, d.y + 2, 54, 28, { fontSize: 13, bold: true, color: C.white, align: "center", valign: "middle", insets: { top: 0, right: 0, bottom: 0, left: 0 } });
  });
  rect(slide, 912, 164, 304, 430, C.white, C.border, 1, 18);
  text(slide, "LECTURA INICIAL", 934, 184, 260, 22, { fontSize: 13, bold: true, color: C.navy });
  contentCard(slide, 932, 222, 264, 104, { fill: C.purplePale, border: C.purpleMid, accent: C.purple, label: "PROBAR PRIMERO", body: "D1 · dolor recurrente\nF1 · OCR útil\nV1 · compromiso de pago", bodySize: 14.5 });
  contentCard(slide, 932, 342, 264, 92, { fill: C.bluePale, border: C.blue, accent: C.blue, label: "EVIDENCIA INTERNA", body: "F2 y F3: prototipo construido, aún sin prueba externa.", bodySize: 13.5 });
  contentCard(slide, 932, 450, 264, 96, { fill: C.orangePale, border: C.orange, accent: C.orange, label: "DESPUÉS", body: "D2, D3, V2 y V3 se revisan en el piloto.", bodySize: 13.5 });
  text(slide, "Ubicación inicial; no equivale a validación.", 932, 560, 264, 20, { fontSize: 10.5, italic: true, color: C.lightText, align: "center" });
  setNotes(slide, "Fuentes: MP_CD04_IS_2026_20-2, pp. 15–16; MT_CD04_IS_2026_20-1, pp. 9–15. Lectura correcta del eje X: izquierda = más evidencia; derecha = menos evidencia. El cuadrante superior derecho define los experimentos inmediatos. La ubicación es una priorización inicial del equipo, no un resultado.");
}

// 7 · Prioridades
{
  const slide = presentation.slides.add();
  addHeader(slide, 7, "Tres supuestos prioritarios", "Si alguno resulta falso, afecta directamente la demanda, la solución o el negocio.");
  pill(slide, "ORDEN PROPUESTO · AÚN SIN RESULTADOS", 866, 92, 330, C.purplePale, C.purpleDark, C.purpleMid, 10.5);
  const rows = [
    { num: "01", code: "D1", color: C.orange, pale: C.orangePale, title: "El problema es frecuente y relevante", risk: "Si falla: no existe un dolor suficiente para cambiar de hábito.", proof: "PRIMERA PRUEBA · ENTREVISTAS" },
    { num: "02", code: "F1", color: C.blue, pale: C.bluePale, title: "La lectura de boletas funciona en condiciones reales", risk: "Si falla: la función diferenciadora agrega retrabajo en vez de reducirlo.", proof: "SEGUNDA PRUEBA · BENCHMARK OCR" },
    { num: "03", code: "V1", color: C.green, pale: C.greenPale, title: "Existe compromiso real de pago por Premium", risk: "Si falla: el modelo de ingresos y el precio requieren revisión.", proof: "TERCERA PRUEBA · OFERTA REAL" },
  ];
  rows.forEach((r, i) => {
    const y = 150 + i * 158;
    rect(slide, 64, y, 1152, 134, C.white, C.border, 1, 18);
    shape(slide, "rect", 64, y, 10, 134, r.color, r.color, 0);
    text(slide, r.num, 92, y + 25, 72, 64, { fontSize: 38, bold: true, color: r.color, valign: "middle" });
    badge(slide, r.code, 180, y + 36, 56, r.color, C.white, 16);
    text(slide, r.title, 260, y + 22, 610, 34, { fontSize: 22, bold: true, color: C.navy, valign: "middle" });
    text(slide, r.risk, 260, y + 66, 650, 44, { fontSize: 14.5, color: C.muted, valign: "middle" });
    pill(slide, r.proof, 918, y + 48, 266, r.pale, r.color, r.color, 10.5);
  });
  setNotes(slide, "Selección propuesta para cubrir la Trinidad del Riesgo: D1 deseabilidad, F1 factibilidad y V1 viabilidad. El profesor no exige exactamente tres pruebas, pero la actividad habla de hipótesis críticas en plural y recomienda priorizar los ‘asesinos de negocio’.");
}

// 8 · Quién, dónde y qué
{
  const slide = presentation.slides.add();
  addHeader(slide, 8, "Diseño de las pruebas: quién, dónde y qué", "La precisión permite que otra persona repita el experimento y compare los datos.");
  const cards = [
    { code: "01", title: "QUIÉN", color: C.orange, pale: C.orangePale, body: "Estudiantes y jóvenes trabajadores de Trujillo que hayan organizado un gasto grupal en los últimos 60 días.\n\nUnidades técnicas: 20 boletas reales anonimizadas." },
    { code: "02", title: "DÓNDE", color: C.blue, pale: C.bluePale, body: "Entrevistas en UPAO o por videollamada.\n\nPrueba OCR en un celular y entorno controlado.\n\nOferta Premium en campus y canales digitales." },
    { code: "03", title: "QUÉ", color: C.green, pale: C.greenPale, body: "D1 · episodio y método actual.\n\nF1 · lectura, corrección y total.\n\nV1 · elección del plan y reserva reembolsable." },
  ];
  cards.forEach((c, i) => {
    const x = 64 + i * 392;
    rect(slide, x, 154, 360, 350, C.white, c.color, 1.2, 22);
    shape(slide, "rect", x, 154, 360, 72, c.color, c.color, 0);
    badge(slide, c.code, x + 22, 172, 42, C.white, c.color, 13);
    text(slide, c.title, x + 82, 174, 244, 38, { fontSize: 23, bold: true, color: C.white, valign: "middle" });
    text(slide, c.body, x + 28, 258, 304, 214, { fontSize: 16, color: C.text, lineSpacing: 1.14 });
  });
  rect(slide, 64, 536, 1152, 90, C.navy, C.navy, 0, 18);
  text(slide, "PREGUNTAR POR HECHOS RECIENTES", 90, 558, 330, 24, { fontSize: 15, bold: true, color: C.white, valign: "middle" });
  text(slide, "Medir conductas observables", 482, 558, 300, 24, { fontSize: 15, bold: true, color: C.white, align: "center", valign: "middle" });
  text(slide, "Fijar el umbral antes de medir", 846, 558, 320, 24, { fontSize: 15, bold: true, color: C.white, align: "right", valign: "middle" });
  text(slide, "No preguntar solo “¿usarías la app?”", 90, 587, 1076, 18, { fontSize: 12, color: "#CFE0EA", align: "center", valign: "middle" });
  setNotes(slide, "Fuente: MP_CD04_IS_2026_20-2, pp. 2–3 y 13; MT_CD04_IS_2026_20-2, pp. 11–17. El sujeto, contexto y elemento probado se definen antes de ejecutar. Para problema, se pregunta por episodios reales; para viabilidad, una opinión favorable no reemplaza una conducta de pago.");
}

function addTestCardSlide({ n, title: slideTitle, subtitle, color, pale, category, meta, hypothesis, test, metric, criterion, note }) {
  const slide = presentation.slides.add();
  addHeader(slide, n, slideTitle, subtitle);
  pill(slide, `${category} · PLAN DE PRUEBA`, 922, 88, 276, pale, color, color, 10.5);
  const gap = 10;
  const chipW = (1152 - gap * 5) / 6;
  meta.forEach((m, i) => smallLabel(slide, m[0], m[1], 64 + i * (chipW + gap), 126, chipW, C.white, color));
  const blocks = [
    { x: 64, y: 192, label: "1 · CREEMOS QUE…", body: hypothesis },
    { x: 654, y: 192, label: "2 · PARA VERIFICARLO…", body: test },
    { x: 64, y: 400, label: "3 · Y MEDIREMOS…", body: metric },
    { x: 654, y: 400, label: "4 · TENDREMOS RAZÓN SI…", body: criterion },
  ];
  blocks.forEach((b, i) => {
    rect(slide, b.x, b.y, 562, 188, i === 3 ? pale : C.white, i === 3 ? color : C.border, i === 3 ? 1.5 : 1, 18);
    shape(slide, "rect", b.x, b.y, 562, 40, color, color, 0);
    text(slide, b.label, b.x + 18, b.y + 8, 526, 22, { fontSize: 12.5, bold: true, color: C.white, valign: "middle" });
    text(slide, b.body, b.x + 20, b.y + 56, 522, 112, { fontSize: i === 3 ? 17 : 16.5, bold: i === 3, color: i === 3 ? C.navy : C.text, lineSpacing: 1.1 });
  });
  rect(slide, 64, 610, 1152, 40, C.navy, C.navy, 0, 12);
  text(slide, "Criterios definidos antes de ejecutar · No son resultados obtenidos", 84, 619, 1112, 22, { fontSize: 12, bold: true, color: C.white, align: "center", valign: "middle" });
  setNotes(slide, note);
}

// 9 · Test Card D1
addTestCardSlide({
  n: 9,
  title: "Test Card 01 · ¿De verdad duele?",
  subtitle: "Hipótesis crítica D1 · Deseabilidad",
  color: C.orange,
  pale: C.orangePale,
  category: "DESEABILIDAD",
  meta: [
    ["Responsable", "Investigación"], ["Fecha límite", "Fin semana 1"], ["Duración", "4 días"],
    ["Criticidad", "Alta"], ["Costo", "Bajo"], ["Fiabilidad", "Media-alta"],
  ],
  hypothesis: "Los organizadores de gastos compartidos enfrentan confusión o retrasos recurrentes porque cada persona paga en una fecha distinta.",
  test: "Entrevistaremos a 12 personas del segmento sobre su último gasto compartido de los últimos 30 días. Registraremos el episodio, los recordatorios enviados y la alternativa utilizada.",
  metric: "1. Número con un episodio concreto reciente.\n2. Número que envió 2 o más recordatorios.\n3. Método actual y tiempo invertido.",
  criterion: "La hipótesis se apoya si al menos 8 de 12 relatan un episodio concreto y 6 de 12 tuvieron que enviar 2 o más recordatorios.",
  note: "Fuente del formato: MP_CD04_IS_2026_20-2, pp. 4–13. Método de exploración: MT_CD04_IS_2026_20-2, p. 16. Los tamaños de muestra y umbrales son criterios propuestos por el equipo para esta primera prueba; deben definirse antes de entrevistar y no son resultados.",
});

// 10 · Test Card F1
addTestCardSlide({
  n: 10,
  title: "Test Card 02 · Boleta sin retrabajo",
  subtitle: "Hipótesis crítica F1 · Factibilidad",
  color: C.blue,
  pale: C.bluePale,
  category: "FACTIBILIDAD",
  meta: [
    ["Responsable", "Producto / Dev"], ["Fecha límite", "Fin semana 2"], ["Duración", "3 días"],
    ["Criticidad", "Alta"], ["Costo", "Bajo-medio"], ["Fiabilidad", "Alta"],
  ],
  hypothesis: "El OCR, acompañado de edición manual, convierte boletas locales en repartos correctos sin obligar al usuario a reescribir toda la cuenta.",
  test: "Procesaremos 20 boletas anonimizadas y compararemos la lectura con una transcripción verificada. Luego 5 usuarios corregirán y confirmarán el reparto desde un celular.",
  metric: "1. Porcentaje de líneas con producto y precio correctos.\n2. Exactitud del total después de corregir.\n3. Tiempo mediano de corrección.",
  criterion: "Se apoya si alcanza ≥85 % de líneas correctas, 20 de 20 totales exactos tras editar y una mediana de corrección ≤90 segundos.",
  note: "Fuentes: MP_CD04_IS_2026_20-2, pp. 4–13; MT_CD04_IS_2026_20-2, pp. 18 y 21–22. Las 20 boletas, 5 usuarios y umbrales son criterios previos propuestos, no resultados. Las boletas deben anonimizarse antes de la prueba.",
});

// 11 · Test Card V1
addTestCardSlide({
  n: 11,
  title: "Test Card 03 · ¿Pagarán S/ 5.90?",
  subtitle: "Hipótesis crítica V1 · Viabilidad",
  color: C.green,
  pale: C.greenPale,
  category: "VIABILIDAD",
  meta: [
    ["Responsable", "Negocio"], ["Fecha límite", "Fin semana 3"], ["Duración", "5 días"],
    ["Criticidad", "Alta"], ["Costo", "Bajo"], ["Fiabilidad", "Alta"],
  ],
  hypothesis: "Los organizadores mostrarán compromiso real de pago por Premium a S/ 5.90 al mes después de comprender el valor de SplitSubs.",
  test: "Mostraremos la demo y una oferta real a 20 organizadores: Gratis = 3 suscripciones + 1 escaneo diario; Premium = cuentas y escaneos ilimitados. CTA: reserva reembolsable de S/ 1.",
  metric: "1. Personas que activan “Quiero Premium”.\n2. Reservas efectivamente abonadas.\n3. Objeciones sobre precio y beneficios.",
  criterion: "Se apoya si 5 de 20 activan el CTA y al menos 3 de 20 realizan la reserva reembolsable. Interés declarado ≠ disposición real de pago.",
  note: "Fuentes: MP_CD04_IS_2026_20-2, p. 10 (llamada a la acción); MT_CD04_IS_2026_20-2, pp. 17–18 y 21. El precio S/ 5.90 y los límites Gratis provienen del Lean Canvas final. La reserva de S/ 1 es una propuesta de experimento reversible; se debe explicar y reembolsar según lo anunciado.",
});

// 12 · Escalera de evidencia
{
  const slide = presentation.slides.add();
  addHeader(slide, 12, "Escalera de evidencia", "Cada señal demuestra algo distinto; subir un peldaño no valida todo el negocio.");
  const steps = [
    { label: "OPINIÓN", yes: "Percepción inicial", no: "No prueba uso", fill: "#F0EEFF", color: C.purpleDark, tag: "D" },
    { label: "REGISTRO", yes: "Interés", no: "No prueba pago", fill: "#DDD8FF", color: C.purpleDark, tag: "D" },
    { label: "CTA", yes: "Elección observable", no: "No prueba cobro", fill: "#C6BFFF", color: C.purpleDark, tag: "F" },
    { label: "RESERVA / PILOTO", yes: "Compromiso inicial", no: "No prueba margen", fill: "#988EEB", color: C.white, tag: "V" },
    { label: "USO REPETIDO", yes: "Valor sostenido", no: "No prueba escala", fill: C.purple, color: C.white, tag: "D/V" },
  ];
  const heights = [210, 230, 250, 270, 290];
  steps.forEach((s, i) => {
    const x = 70 + i * 230;
    const h = heights[i];
    const y = 606 - h;
    rect(slide, x, y, 204, h, s.fill, i >= 3 ? s.fill : C.purpleMid, 1, 18);
    badge(slide, String(i + 1), x + 18, y + 16, 34, i >= 3 ? C.white : C.purple, i >= 3 ? C.purple : C.white, 13);
    pill(slide, s.tag, x + 142, y + 18, 44, i >= 3 ? C.white : C.white, i >= 3 ? C.purple : C.purpleDark, C.white, 10);
    text(slide, s.label, x + 18, y + 62, 168, 38, { fontSize: i === 3 ? 15 : 16, bold: true, color: s.color, align: "center", valign: "middle" });
    text(slide, `Sí: ${s.yes}`, x + 18, y + 112, 168, 34, { fontSize: 11.5, bold: true, color: s.color, align: "center", valign: "middle" });
    text(slide, `Aún no: ${s.no}`, x + 18, y + 154, 168, 38, { fontSize: 10.5, color: s.color, align: "center", valign: "middle" });
  });
  line(slide, 70, 606, 1124, 0, C.navy, 2);
  text(slide, "MÁS COMPROMISO Y CONFIANZA EN LA EVIDENCIA →", 70, 618, 1124, 20, { fontSize: 11, bold: true, color: C.navy, align: "center", valign: "middle" });
  setNotes(slide, "Fuente: MT_CD04_IS_2026_20-2, p. 17. Opinión favorable no implica compra; registro no implica disposición de pago; piloto pagado no implica rentabilidad; uso repetido no implica escalabilidad. La función de la evidencia es permitir la siguiente decisión.");
}

// 13 · Roadmap
{
  const slide = presentation.slides.add();
  addHeader(slide, 13, "Ruta de validación · 4 semanas", "Cada semana termina en una decisión, no solo en una actividad.");
  const weeks = [
    { w: "SEMANA 1", phase: "PROBLEMA", color: C.orange, pale: C.orangePale, test: "12 entrevistas sobre episodios recientes.", metric: "Frecuencia, recordatorios y alternativa actual.", decision: "Precisar segmento y dolor." },
    { w: "SEMANA 2", phase: "SOLUCIÓN / OCR", color: C.blue, pale: C.bluePale, test: "20 boletas + 5 usuarios en celular.", metric: "Precisión, total exacto y tiempo de corrección.", decision: "Mejorar captura y edición." },
    { w: "SEMANA 3", phase: "INGRESOS", color: C.green, pale: C.greenPale, test: "Oferta Premium real a 20 organizadores.", metric: "CTA, reserva y objeciones.", decision: "Mantener o ajustar precio." },
    { w: "SEMANA 4", phase: "USO SOSTENIDO", color: C.purple, pale: C.purplePale, test: "Piloto con 3 a 5 grupos.", metric: "Repetición de uso y pagos registrados.", decision: "Continuar, ajustar o detener." },
  ];
  weeks.forEach((s, i) => {
    const x = 64 + i * 292;
    rect(slide, x, 154, 268, 440, C.white, s.color, 1.2, 20);
    shape(slide, "rect", x, 154, 268, 74, s.color, s.color, 0);
    text(slide, s.w, x + 18, 168, 232, 18, { fontSize: 11, bold: true, color: C.white, valign: "middle" });
    text(slide, s.phase, x + 18, 188, 232, 28, { fontSize: 18, bold: true, color: C.white, valign: "middle" });
    text(slide, "PRUEBA", x + 20, 254, 100, 18, { fontSize: 10, bold: true, color: s.color });
    text(slide, s.test, x + 20, 276, 228, 72, { fontSize: 15, color: C.text, lineSpacing: 1.08 });
    text(slide, "MEDIR", x + 20, 362, 100, 18, { fontSize: 10, bold: true, color: s.color });
    text(slide, s.metric, x + 20, 384, 228, 66, { fontSize: 14, color: C.muted, lineSpacing: 1.08 });
    rect(slide, x + 18, 474, 232, 94, s.pale, s.color, 1, 14);
    text(slide, "DECISIÓN", x + 32, 488, 204, 16, { fontSize: 10, bold: true, color: s.color, align: "center" });
    text(slide, s.decision, x + 32, 512, 204, 40, { fontSize: 14, bold: true, color: C.navy, align: "center", valign: "middle" });
    if (i < weeks.length - 1) shape(slide, "rightArrow", x + 272, 350, 16, 28, C.purpleMid, C.purpleMid, 0);
  });
  pill(slide, "Primero baja fidelidad y bajo costo; aumentar inversión cuando baje el riesgo", 310, 618, 660, C.purplePale, C.purpleDark, C.purpleMid, 11.5);
  setNotes(slide, "Fuentes: MT_CD04_IS_2026_20-2, pp. 21–22; MT_CD04_IS_2026_20-1, p. 22. El roadmap recomendado avanza de problema a solución, ingresos y uso sostenido. Las cantidades son planes propuestos y cada semana debe cerrar con una decisión basada en evidencia.");
}

// 14 · Registro de evidencia
{
  const slide = presentation.slides.add();
  addHeader(slide, 14, "Cómo registraremos la evidencia", "Separar el dato observado de la interpretación evita conclusiones prematuras.");
  const table = slide.tables.add({
    rows: 3,
    columns: 4,
    left: 64,
    top: 164,
    width: 824,
    height: 366,
    columnTracks: [{ mode: "fr", value: 1 }, { mode: "fr", value: 1 }, { mode: "fr", value: 1 }, { mode: "fr", value: 1 }],
    values: [
      ["OBSERVACIÓN", "INTERPRETACIÓN", "LIMITACIÓN", "DECISIÓN"],
      ["Qué ocurrió y con cuántos participantes.", "Qué apoya o contradice de la hipótesis.", "Sesgo, dato faltante o alcance real.", "Continuar, ajustar o descartar."],
      ["Completar después de ejecutar la prueba.", "No confundir opinión con conducta.", "Declarar lo que aún no puede afirmarse.", "Definir el siguiente experimento."],
    ],
  });
  table.borders.assign({ style: "solid", fill: C.border, width: 1 });
  for (let c = 0; c < 4; c++) {
    const header = table.getCell(0, c);
    header.fill = C.navy;
    header.text.style = { typeface: family, fontSize: 13, bold: true, color: C.white, alignment: "center", verticalAlignment: "middle", autoFit: "shrinkText" };
  }
  for (let r = 1; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const cell = table.getCell(r, c);
      cell.fill = r === 1 ? C.white : "#F4F7F8";
      cell.text.style = { typeface: family, fontSize: r === 1 ? 14 : 13, bold: r === 1, color: r === 1 ? C.text : C.muted, alignment: "left", verticalAlignment: "middle", autoFit: "shrinkText" };
    }
  }
  table.rows[0].height = 54;
  table.rows[1].height = 148;
  table.rows[2].height = 148;

  rect(slide, 920, 164, 296, 366, C.white, C.border, 1, 18);
  text(slide, "PAQUETE DE EVIDENCIA", 944, 186, 248, 24, { fontSize: 14, bold: true, color: C.navy, align: "center" });
  const checks = ["Datos brutos y conteos", "Capturas o boletas anonimizadas", "Versión exacta probada", "Fecha, lugar y contexto", "Perfil de participantes", "Criterio fijado previamente"];
  checks.forEach((item, i) => {
    const y = 232 + i * 44;
    rect(slide, 944, y, 28, 28, C.purplePale, C.purple, 1, 8);
    text(slide, "✓", 944, y + 1, 28, 24, { fontSize: 14, bold: true, color: C.purple, align: "center", valign: "middle", insets: { top: 0, right: 0, bottom: 0, left: 0 } });
    text(slide, item, 984, y + 2, 204, 24, { fontSize: 13.5, color: C.text, valign: "middle" });
  });
  rect(slide, 64, 556, 1152, 76, C.purplePale, C.purpleMid, 1, 16);
  text(slide, "REGISTRO CORRECTO", 90, 575, 210, 22, { fontSize: 12, bold: true, color: C.purpleDark, valign: "middle" });
  text(slide, "Observación ≠ interpretación · Una señal inicial ≠ certeza definitiva", 302, 569, 860, 34, { fontSize: 17, bold: true, color: C.navy, align: "center", valign: "middle" });
  setNotes(slide, "Fuente: MT_CD04_IS_2026_20-2, pp. 23–24. Cada resultado debe presentarse como observación, interpretación, limitación y decisión. El cuadro es una plantilla editable: no contiene resultados ficticios.");
}

// 15 · Cierre
{
  const slide = presentation.slides.add();
  addHeader(slide, 15, "De la prueba a la decisión", "Las reglas se acuerdan antes de ejecutar para proteger el aprendizaje.");
  const decisions = [
    { x: 64, color: C.success, pale: C.successPale, title: "CONTINUAR", condition: "El criterio se alcanza", action: "Avanzar al piloto integrado y elevar la fidelidad de la siguiente prueba." },
    { x: 456, color: C.warning, pale: C.warningPale, title: "AJUSTAR", condition: "La señal es parcial", action: "Modificar una sola variable, corregir la limitación y repetir el experimento." },
    { x: 848, color: C.purple, pale: C.purplePale, title: "DETENER / PIVOTAR", condition: "El supuesto crítico falla", action: "Revisar segmento, solución, beneficios, precio o modelo antes de invertir más." },
  ];
  decisions.forEach((d, i) => {
    rect(slide, d.x, 156, 368, 330, C.white, d.color, 1.2, 22);
    badge(slide, String(i + 1), d.x + 28, 182, 52, d.color, C.white, 18);
    text(slide, d.title, d.x + 98, 187, 238, 36, { fontSize: 21, bold: true, color: d.color, valign: "middle" });
    rect(slide, d.x + 24, 250, 320, 64, d.pale, d.color, 1, 14);
    text(slide, d.condition, d.x + 42, 267, 284, 30, { fontSize: 16, bold: true, color: C.navy, align: "center", valign: "middle" });
    text(slide, d.action, d.x + 34, 346, 300, 102, { fontSize: 16, color: C.text, align: "center", valign: "middle", lineSpacing: 1.1 });
  });
  rect(slide, 64, 516, 1152, 116, C.navy, C.navy, 0, 22);
  pill(slide, "SIGUIENTE PASO", 94, 544, 174, C.white, C.purpleDark, C.white, 11);
  text(slide, "Ejecutar primero D1 y documentar la evidencia.", 294, 538, 846, 36, { fontSize: 24, bold: true, color: C.white, valign: "middle" });
  text(slide, "SplitSubs se valida con conductas observables: cada persona, su monto y su fecha.", 294, 582, 846, 24, { fontSize: 14, color: "#CFE0EA", valign: "middle" });
  setNotes(slide, "Fuentes: MT_CD04_IS_2026_20-2, pp. 23–24; MT_CD04_IS_2026_20-1, p. 22. Reglas específicas: si falla D1, redefinir segmento/problema; si falla F1, mejorar OCR o reforzar edición manual; si falla V1, revisar beneficios, precio o modelo Premium.");
}

// Exportar borrador, finalizar y guardar previsualización.
const stagingDir = path.join(TMP_DIR, ".codex-finalizer");
await fs.mkdir(stagingDir, { recursive: true });
const candidatePath = path.join(stagingDir, "SplitSubs_Lean_Canvas_Mercado_candidato.pptx");
await (await PresentationFile.exportPptx(presentation)).save(candidatePath);

const finalPath = path.join(OUTPUT_DIR, "SplitSubs - Lean Canvas, mercado y validacion CD04 v1.pptx");
const requirements = {
  explicitTotalSlideCount: 15,
  requiredNativeTableOwnerSlides: [14],
  requiredNativeChartOwnerSlides: [],
};
const fontPolicy = { basis: "design", families: [family] };
const result = await finalizePresentation({
  ...requirements,
  workspaceDir: path.resolve(OUTPUT_DIR, "..", "..", ".."),
  candidatePath,
  finalPath,
  pythonExecutable: RUNTIME_PYTHON,
  integrityValidatorPath: path.join(SKILL_DIR, "container_tools/inspect_presentation_package_integrity.py"),
  layoutValidatorPath: path.join(SKILL_DIR, "container_tools/inspect_presentation_layout_geometry.py"),
  layoutArgs: [
    "--expected-slide-size-emu", "12192000,6858000",
    "--validate-bullet-geometry",
    "--validate-heading-fit",
    "--require-native-table-slide", "14",
  ],
  requiredNativeTableOwnerSlides: [14],
  fontPolicy,
  verifyArtifactToolImport: true,
  receiptPath: path.join(stagingDir, "SplitSubs_Lean_Canvas_Mercado_v1.pptx.validation.json"),
});

const montage = await presentation.export({ format: "webp", montage: true, scale: 0.6 });
await fs.writeFile(path.join(TMP_DIR, "montage.webp"), new Uint8Array(await montage.arrayBuffer()));
for (let i = 0; i < presentation.slides.length; i++) {
  const slide = presentation.slides.getItem(i);
  const preview = await presentation.export({ slide, format: "png", scale: 1.25 });
  await fs.writeFile(path.join(TMP_DIR, `slide-${String(i + 1).padStart(2, "0")}.png`), new Uint8Array(await preview.arrayBuffer()));
  const layout = await slide.export({ format: "layout" });
  await fs.writeFile(path.join(TMP_DIR, `slide-${String(i + 1).padStart(2, "0")}.layout.json`), await layout.text());
}

console.log(JSON.stringify({ finalPath, family, result }, null, 2));
