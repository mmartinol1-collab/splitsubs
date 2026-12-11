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
  bg: "#FBFAF7", white: "#FFFFFF", navy: "#0C416A", navy2: "#173C4A",
  text: "#203943", muted: "#61717A", light: "#819099", border: "#D8E3E8",
  purple: "#6558E8", purpleDark: "#4F43C9", purplePale: "#F0EEFF", purpleMid: "#DDD8FF",
  orange: "#F96B42", orangePale: "#FFF0EA", blue: "#2E8EB6", bluePale: "#EAF4F9",
  teal: "#008E78", tealPale: "#E7F6F2", gold: "#C98600", goldPale: "#FFF3D6",
  red: "#C64C4C", redPale: "#FFF0F0", green: "#2E8B61", greenPale: "#EAF7F0",
};

const FOOTER_Y = 680;
const iconPath = "C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX\\SplitSubs\\Entregables\\CD04\\assets\\splitsubs-icon.png";
const iconSource = await fs.readFile(iconPath);
const iconBytes = iconSource.buffer.slice(iconSource.byteOffset, iconSource.byteOffset + iconSource.byteLength);

function shape(slide, geometry, x, y, w, h, fill = "none", lineFill = "none", lineWidth = 0, radius = 0, name) {
  return slide.shapes.add({
    geometry, ...(name ? { name } : {}), position: { left: x, top: y, width: w, height: h },
    fill, line: { style: "solid", fill: lineFill, width: lineWidth }, ...(radius ? { borderRadius: radius } : {}),
  });
}
function rect(slide, x, y, w, h, fill, lineFill = C.border, lineWidth = 1, radius = 16, name) {
  return shape(slide, "roundRect", x, y, w, h, fill, lineFill, lineWidth, radius, name);
}
function text(slide, value, x, y, w, h, opts = {}) {
  const s = shape(slide, "textbox", x, y, w, h, opts.fill ?? "none", opts.lineFill ?? "none", opts.lineWidth ?? 0, opts.radius ?? 0, opts.name);
  s.text = value;
  s.text.style = {
    typeface: family, fontSize: opts.fontSize ?? 18, bold: opts.bold ?? false, italic: opts.italic ?? false,
    color: opts.color ?? C.text, alignment: opts.align ?? "left", verticalAlignment: opts.valign ?? "top",
    autoFit: opts.autoFit ?? "shrinkText", wrap: "square", lineSpacing: opts.lineSpacing ?? 1.06,
    insets: opts.insets ?? { top: 2, right: 2, bottom: 2, left: 2 },
  };
  return s;
}
function line(slide, x, y, w, h = 0, color = C.border, width = 1) {
  return shape(slide, "line", x, y, w, h, "none", color, width, 0);
}
function badge(slide, label, x, y, size, fill, color = C.white, fontSize = 17) {
  shape(slide, "ellipse", x, y, size, size, fill, fill, 0);
  text(slide, label, x, y + 1, size, size - 2, { fontSize, bold: true, color, align: "center", valign: "middle", insets: { top: 0, right: 0, bottom: 0, left: 0 } });
}
function pill(slide, label, x, y, w, fill, color, border = fill, fontSize = 11) {
  rect(slide, x, y, w, 30, fill, border, 1, 15);
  text(slide, label, x + 7, y + 4, w - 14, 22, { fontSize, bold: true, color, align: "center", valign: "middle", insets: { top: 0, right: 0, bottom: 0, left: 0 } });
}
function addBrand(slide) {
  text(slide, "SplitSubs", 1062, 38, 118, 28, { fontSize: 18, bold: true, color: C.purple, align: "right", valign: "middle" });
  slide.images.add({ blob: iconBytes, contentType: "image/png", alt: "Ícono de SplitSubs", fit: "contain", position: { left: 1190, top: 31, width: 39, height: 39 }, geometry: "roundRect", borderRadius: 9 });
}
function addFooter(slide, n) {
  line(slide, 64, FOOTER_Y - 8, 1152, 0, C.border, 1);
  text(slide, "SplitSubs · CD06 · Dossier de decisión", 64, FOOTER_Y, 420, 18, { fontSize: 10, color: C.light, valign: "middle" });
  text(slide, String(n).padStart(2, "0"), 1174, FOOTER_Y, 42, 18, { fontSize: 10, bold: true, color: C.light, align: "right", valign: "middle" });
}
function addHeader(slide, n, titleValue, subtitleValue = "") {
  slide.background.fill = C.bg;
  text(slide, titleValue, 64, 38, 940, 48, { fontSize: 33, bold: true, color: C.navy, valign: "middle", autoFit: "none" });
  if (subtitleValue) text(slide, subtitleValue, 66, 87, 1000, 27, { fontSize: 15, color: C.muted, valign: "middle" });
  addBrand(slide); addFooter(slide, n);
}
function setNotes(slide, noteText) {
  slide.speakerNotes.textFrame.setText(noteText);
  slide.speakerNotes.setVisible(true);
}
function card(slide, x, y, w, h, label, body, accent = C.purple, fill = C.white, bodySize = 15) {
  rect(slide, x, y, w, h, fill, C.border, 1, 18);
  shape(slide, "rect", x, y, 7, h, accent, accent, 0, 0);
  text(slide, label, x + 22, y + 17, w - 42, 24, { fontSize: 14, bold: true, color: accent, valign: "middle" });
  text(slide, body, x + 22, y + 51, w - 42, h - 66, { fontSize: bodySize, color: C.text, lineSpacing: 1.08 });
}
function tableStyle(table, headerColor = C.navy, bodyA = C.white, bodyB = "#F5F8F9", fontSize = 12.5) {
  table.borders.assign({ style: "solid", fill: C.border, width: 1 });
  for (let c = 0; c < table.columns.length; c++) {
    const cell = table.getCell(0, c);
    cell.fill = headerColor;
    cell.text.style = { typeface: family, fontSize: 12.5, bold: true, color: C.white, alignment: "center", verticalAlignment: "middle", autoFit: "shrinkText" };
  }
  for (let r = 1; r < table.rows.length; r++) {
    for (let c = 0; c < table.columns.length; c++) {
      const cell = table.getCell(r, c);
      cell.fill = r % 2 ? bodyA : bodyB;
      cell.text.style = { typeface: family, fontSize, bold: c === 0, color: C.text, alignment: "left", verticalAlignment: "middle", autoFit: "shrinkText" };
    }
  }
}

// 1 · Portada
{
  const slide = presentation.slides.add(); slide.background.fill = C.bg;
  pill(slide, "CD06 · CUSTOMER DEVELOPMENT", 72, 62, 248, C.purplePale, C.purpleDark, C.purpleMid, 11.5);
  text(slide, "Dossier de decisión\ndel Job Segment", 72, 128, 720, 142, { fontSize: 49, bold: true, color: C.navy, lineSpacing: 0.96, autoFit: "none" });
  text(slide, "SplitSubs · Evidencia de mercado, entrevista y próximo experimento", 74, 292, 690, 64, { fontSize: 22, color: C.muted, lineSpacing: 1.1 });
  pill(slide, "INTEGRANTES", 72, 372, 126, C.bluePale, C.blue, C.blue, 10.5);
  const team = ["Jhonny Angeles Perez", "Renato Ballesteros Reyes", "Jesus Lazaro Velasquez", "Marielsys Martino Lopez"];
  team.forEach((member, i) => {
    const x = 72 + (i % 2) * 340;
    const y = 412 + Math.floor(i / 2) * 36;
    badge(slide, "", x, y + 3, 12, C.purple, C.purple, 8);
    text(slide, member, x + 22, y, 308, 24, { fontSize: 13.5, bold: true, color: C.navy, valign: "middle" });
  });
  rect(slide, 72, 496, 690, 78, C.white, C.border, 1, 18);
  shape(slide, "rect", 72, 496, 10, 78, C.purple, C.purple, 0, 0);
  text(slide, "Cada persona, su monto y su fecha.", 104, 514, 620, 34, { fontSize: 23, bold: true, color: C.purpleDark, valign: "middle" });
  text(slide, "Evidencia · inferencia · validación pendiente", 74, 590, 690, 22, { fontSize: 12.5, color: C.muted, align: "center", valign: "middle" });
  rect(slide, 850, 48, 362, 608, C.purplePale, C.purpleMid, 1, 30);
  slide.images.add({ blob: iconBytes, contentType: "image/png", alt: "Ícono de SplitSubs", fit: "contain", position: { left: 932, top: 92, width: 198, height: 198 }, geometry: "roundRect", borderRadius: 34 });
  const blocks = [
    { code: "A", t: "SEGMENTO", c: C.blue, p: C.bluePale },
    { code: "B", t: "ENTREVISTA", c: C.orange, p: C.orangePale },
    { code: "C", t: "MERCADO", c: C.purple, p: C.white },
    { code: "D", t: "DECISIÓN", c: C.teal, p: C.tealPale },
  ];
  blocks.forEach((b, i) => { const y = 330 + i * 68; rect(slide, 900, y, 262, 52, b.p, b.c, 1, 14); badge(slide, b.code, 914, y + 8, 36, b.c, C.white, 15); text(slide, b.t, 969, y + 12, 170, 28, { fontSize: 16, bold: true, color: C.navy, valign: "middle" }); });
  addFooter(slide, 1);
  setNotes(slide, "Presentación final del CD06. Estructura solicitada: Segmento, Entrevista, Mercado y Decisión. Fuentes: MP_CD06_IS_2026_20-, p. 41; MT_CD06_IS_2026_20-, p. 30.");
}

// 2 · Criterio de trabajo
{
  const slide = presentation.slides.add();
  addHeader(slide, 2, "Qué podemos afirmar hoy", "Regla de honestidad: una simulación ayuda a practicar, pero no reemplaza evidencia de campo.");
  const items = [
    { x: 64, c: C.green, p: C.greenPale, tag: "EVIDENCIA", body: "Reseñas públicas fechadas, funciones oficiales de competidores y el prototipo existente de SplitSubs." },
    { x: 456, c: C.gold, p: C.goldPale, tag: "INFERENCIA", body: "Patrones que esas fuentes sugieren sobre rapidez, control, fricción y disposición a cambiar de herramienta." },
    { x: 848, c: C.orange, p: C.orangePale, tag: "PENDIENTE", body: "Entrevistas reales en Trujillo, importancia y satisfacción medidas, uso observado y disposición de pago." },
  ];
  items.forEach((d) => { rect(slide, d.x, 164, 368, 286, d.p, d.c, 1.2, 22); pill(slide, d.tag, d.x + 24, 190, 138, d.c, C.white, d.c, 11); text(slide, d.body, d.x + 30, 250, 308, 150, { fontSize: 19, color: C.text, lineSpacing: 1.13 }); });
  rect(slide, 64, 486, 1152, 134, C.navy, C.navy, 0, 20);
  text(slide, "DECISIÓN DEFENDIBLE", 92, 510, 280, 22, { fontSize: 12, bold: true, color: "#CFE0EA" });
  text(slide, "Se prioriza un Job Segment para aprender primero; no se declara validado todavía.", 92, 542, 1068, 42, { fontSize: 24, bold: true, color: C.white, valign: "middle" });
  setNotes(slide, "La teoría exige distinguir evidencia, inferencia y validación pendiente. La práctica advierte que una entrevista simulada no debe presentarse como evidencia del mercado. Fuentes: MT_CD06_IS_2026_20-, p. 30; MP_CD06_IS_2026_20-, pp. 24, 40–41.");
}

// 3 · Job Segment
{
  const slide = presentation.slides.add();
  addHeader(slide, 3, "Job Segment revisado", "El segmento se define por situación, conducta y progreso buscado; no solo por edad.");
  rect(slide, 64, 150, 734, 226, C.white, C.border, 1, 20);
  pill(slide, "SEGMENTO PRIORITARIO", 88, 174, 190, C.bluePale, C.blue, C.blue, 11);
  text(slide, "Estudiantes y jóvenes trabajadores de Trujillo que, después de una salida grupal, pagan primero y necesitan repartir consumos y cobrar a cada persona en fechas distintas.", 88, 226, 666, 112, { fontSize: 24, bold: true, color: C.navy, lineSpacing: 1.08 });
  rect(slide, 830, 150, 386, 226, C.purplePale, C.purpleMid, 1, 20);
  text(slide, "EARLY ADOPTER", 858, 175, 330, 22, { fontSize: 12, bold: true, color: C.purpleDark });
  text(slide, "Organiza ≥2 gastos grupales al mes, adelanta dinero y hoy combina WhatsApp, calculadora y Yape/Plin para cobrar.", 858, 218, 322, 118, { fontSize: 18.5, bold: true, color: C.text, lineSpacing: 1.12 });
  rect(slide, 64, 408, 1152, 202, C.orangePale, C.orange, 1.2, 20);
  text(slide, "JOB STATEMENT", 92, 432, 190, 22, { fontSize: 12, bold: true, color: C.orange });
  text(slide, "Cuando pago una salida grupal y cada persona consumió algo distinto, quiero calcular y registrar lo que corresponde a cada integrante, para poder recuperar mi dinero sin perseguir pagos ni perder el control.", 92, 472, 1066, 98, { fontSize: 26, bold: true, color: C.navy, lineSpacing: 1.05, valign: "middle" });
  setNotes(slide, "El Job Statement usa la estructura Cuando [situación], quiero [progreso], para poder [resultado]. Fuente: MT_CD06_IS_2026_20-, p. 9. El early adopter es una hipótesis del proyecto y debe confirmarse mediante entrevistas reales.");
}

// 4 · Señales iniciales
{
  const slide = presentation.slides.add();
  addHeader(slide, 4, "Patrón inicial y trazabilidad", "Punto de partida del modelo; los tres primeros son hipótesis aún no confirmadas en campo.");
  const signals = [
    { n: "01", t: "FRAGMENTACIÓN", b: "El cálculo, el chat, el pago y el seguimiento ocurren en herramientas separadas.", c: C.blue, p: C.bluePale },
    { n: "02", t: "ASIMETRÍA", b: "Quien paga primero concentra el trabajo de registrar, recordar y verificar.", c: C.orange, p: C.orangePale },
    { n: "03", t: "FECHAS DISTINTAS", b: "La deuda no siempre se liquida el mismo día; se pierde contexto con el tiempo.", c: C.purple, p: C.purplePale },
  ];
  signals.forEach((s, i) => { const x = 64 + i * 392; rect(slide, x, 158, 368, 244, s.p, s.c, 1.2, 20); badge(slide, s.n, x + 24, 182, 54, s.c, C.white, 14); text(slide, s.t, x + 98, 190, 238, 28, { fontSize: 18, bold: true, color: C.navy, valign: "middle" }); text(slide, s.b, x + 30, 260, 308, 100, { fontSize: 17, color: C.text, lineSpacing: 1.12 }); });
  rect(slide, 64, 438, 1152, 172, C.white, C.border, 1, 18);
  text(slide, "TRAZABILIDAD", 90, 462, 176, 22, { fontSize: 12, bold: true, color: C.teal });
  text(slide, "Modelo previo → guion neutral → reseñas y comparación → criterio de avance", 90, 498, 1044, 36, { fontSize: 22, bold: true, color: C.navy, align: "center", valign: "middle" });
  text(slide, "Las entrevistas reales decidirán si el patrón es recurrente, importante y mal resuelto.", 90, 550, 1044, 26, { fontSize: 15, italic: true, color: C.muted, align: "center", valign: "middle" });
  setNotes(slide, "La práctica solicita ajustar el Job Segment a partir de patrones trazables. En ausencia de entrevistas reales registradas, estas señales se declaran como hipótesis del modelo previo. Fuentes: MP_CD06_IS_2026_20-, pp. 14, 41; Lean Canvas final de SplitSubs.");
}

// 5 · Priorización
{
  const slide = presentation.slides.add();
  addHeader(slide, 5, "Priorización preliminar del Job Segment", "I = importancia · S = insatisfacción. Escala interna para planificar; no son resultados medidos.");
  const table = slide.tables.add({
    rows: 4, columns: 5, left: 64, top: 150, width: 1152, height: 330,
    columnTracks: [{ mode: "fr", value: 2.8 }, { mode: "fr", value: 1 }, { mode: "fr", value: 1 }, { mode: "fr", value: 1 }, { mode: "fr", value: 2.4 }],
    values: [
      ["JOB SEGMENT CANDIDATO", "I", "S", "I×S", "LECTURA PARA EL DISEÑO"],
      ["A · Organizador de salidas que paga primero", "9", "8", "72", "Mayor brecha; acceso rápido en entorno universitario"],
      ["B · Organizador de suscripciones recurrentes", "8", "6", "48", "Alta recurrencia; situación menos urgente por evento"],
      ["C · Compañeros de vivienda con gastos comunes", "7", "5", "35", "Alternativas maduras; diferenciación menos clara"],
    ],
  });
  tableStyle(table, C.navy, C.white, "#F5F8F9", 13.2);
  table.rows[0].height = 52; table.rows[1].height = 92; table.rows[2].height = 92; table.rows[3].height = 92;
  for (let c = 0; c < 5; c++) table.getCell(1, c).fill = C.purplePale;
  rect(slide, 64, 510, 1152, 112, C.goldPale, C.gold, 1, 16);
  text(slide, "DECISIÓN DE APRENDIZAJE", 90, 530, 240, 22, { fontSize: 12, bold: true, color: C.gold });
  text(slide, "Empezar por A: combina dolor inmediato, acceso al segmento y el flujo más distintivo de SplitSubs.", 90, 562, 1052, 34, { fontSize: 21, bold: true, color: C.navy, valign: "middle" });
  setNotes(slide, "I = importancia; S = insatisfacción con la solución actual. Los valores son supuestos internos para priorizar la investigación, no datos observados. La teoría recomienda combinar I×S con tamaño/acceso y comportamiento observado. Fuente: MT_CD06_IS_2026_20-, sección de priorización; MP_CD06_IS_2026_20-, p. 14.");
}

// 6 · Objetivo entrevista
{
  const slide = presentation.slides.add();
  addHeader(slide, 6, "Entrevista: objetivo y reglas", "Buscamos episodios y decisiones pasadas, no aprobación de la idea.");
  rect(slide, 64, 152, 1152, 118, C.navy, C.navy, 0, 20);
  text(slide, "OBJETIVO", 92, 174, 160, 20, { fontSize: 11, bold: true, color: "#CFE0EA" });
  text(slide, "Reconstruir la última salida en la que el participante pagó primero y entender cómo dividió, cobró y cerró la deuda.", 92, 204, 1068, 40, { fontSize: 22, bold: true, color: C.white, valign: "middle" });
  const rules = [
    { t: "PASADO CONCRETO", b: "“Cuéntame la última vez…”", c: C.blue, p: C.bluePale },
    { t: "CONDUCTA", b: "Qué hizo, en qué orden y con qué herramienta.", c: C.teal, p: C.tealPale },
    { t: "CRITERIO", b: "Qué consideró rápido, justo, confiable o incómodo.", c: C.orange, p: C.orangePale },
    { t: "SIN VENDER", b: "No describir SplitSubs antes de entender el proceso actual.", c: C.purple, p: C.purplePale },
  ];
  rules.forEach((r, i) => { const x = 64 + (i % 2) * 584; const y = 306 + Math.floor(i / 2) * 150; card(slide, x, y, 568, 126, r.t, r.b, r.c, r.p, 16.5); });
  setNotes(slide, "Criterios de entrevista neutral: episodio concreto, secuencia de hechos, herramientas y criterios de selección. Fuentes: MP_CD06_IS_2026_20-, pp. 18, 23–28; MT_CD06_IS_2026_20-, p. 26.");
}

// 7 · Guion
{
  const slide = presentation.slides.add();
  addHeader(slide, 7, "Guion neutral: seis preguntas", "Todas pueden responderse sin conocer SplitSubs.");
  const qs = [
    "Cuéntame la última salida en la que pagaste por varias personas.",
    "¿Qué ocurrió justo después de recibir la boleta?",
    "¿Cómo calculaste cuánto debía cada persona?",
    "¿Qué herramientas o alternativas usaste o consideraste?",
    "¿Qué hiciste cuando alguien no podía pagar ese día?",
    "¿Cómo decidiste que el cobro estaba cerrado?",
  ];
  qs.forEach((q, i) => { const col = i % 2, row = Math.floor(i / 2); const x = 64 + col * 584, y = 146 + row * 162; rect(slide, x, y, 568, 136, C.white, C.border, 1, 18); badge(slide, String(i + 1).padStart(2, "0"), x + 22, y + 22, 48, i < 2 ? C.blue : i < 4 ? C.orange : C.purple, C.white, 13); text(slide, q, x + 92, y + 26, 444, 80, { fontSize: 19, bold: true, color: C.navy, lineSpacing: 1.08, valign: "middle" }); });
  setNotes(slide, "Guion basado en la exigencia de seis preguntas avanzadas y sin sesgo. Fuentes: MP_CD06_IS_2026_20-, pp. 18, 23; MT_CD06_IS_2026_20-, p. 26.");
}

// 8 · Probes y criterio
{
  const slide = presentation.slides.add();
  addHeader(slide, 8, "Probes y evidencia que cambia la decisión", "Las repreguntas buscan detalle; los criterios se fijan antes de entrevistar.");
  card(slide, 64, 150, 544, 278, "REPREGUNTAS", "• ¿Qué hiciste después?\n• ¿Quién tomó esa decisión?\n• ¿Qué pasó con el último pago?\n• ¿Qué fue lo más lento o confuso?\n• ¿Puedes mostrarme cómo lo registraste?", C.blue, C.bluePale, 18);
  card(slide, 632, 150, 584, 278, "CONFIRMA LA HIPÓTESIS SI…", "En 6 entrevistas reales:\n• ≥4 narran un episodio reciente.\n• ≥3 combinaron 2 o más herramientas.\n• ≥3 gestionaron pagos en fechas distintas.\n• ≥3 hicieron seguimiento manual.", C.teal, C.tealPale, 17.5);
  rect(slide, 64, 458, 1152, 152, C.redPale, C.red, 1, 18);
  text(slide, "LA DEBILITA SI…", 90, 480, 210, 22, { fontSize: 12, bold: true, color: C.red });
  text(slide, "La mayoría resolvió el caso en una sola herramienta, sin recordatorios y sin pérdida de tiempo o dinero.", 90, 518, 1060, 44, { fontSize: 22, bold: true, color: C.navy, valign: "middle" });
  text(slide, "Criterios propuestos para el siguiente trabajo de campo; todavía no ejecutados.", 90, 574, 1060, 20, { fontSize: 12, italic: true, color: C.muted, align: "center" });
  setNotes(slide, "La práctica exige al menos tres probes y definir evidencia que confirma o niega la hipótesis. Fuente: MP_CD06_IS_2026_20-, p. 23. Los umbrales son criterios de avance propuestos, no resultados.");
}

// 9 · Simulación
{
  const slide = presentation.slides.add();
  addHeader(slide, 9, "Registro de simulación didáctica", "Ejercicio de práctica: no se considera entrevista real ni evidencia del mercado.");
  pill(slide, "SIMULACIÓN", 64, 132, 134, C.orange, C.white, C.orange, 11);
  rect(slide, 64, 178, 482, 420, C.orangePale, C.orange, 1.2, 20);
  text(slide, "ESCENARIO FICTICIO", 90, 202, 250, 22, { fontSize: 12, bold: true, color: C.orange });
  text(slide, "Una estudiante pagó S/ 180 por una cena de cinco personas. Hubo cuatro platos y una jarra compartida. Dos pagaron al instante, dos después y una persona olvidó.", 90, 242, 410, 140, { fontSize: 20, bold: true, color: C.navy, lineSpacing: 1.12 });
  text(slide, "Herramientas representadas", 90, 414, 260, 22, { fontSize: 12, bold: true, color: C.muted });
  text(slide, "WhatsApp · calculadora · Yape · captura de boleta", 90, 446, 410, 52, { fontSize: 17, color: C.text });
  text(slide, "Objetivo: practicar neutralidad y repreguntas.", 90, 530, 410, 28, { fontSize: 14, italic: true, color: C.muted });
  rect(slide, 578, 178, 638, 420, C.white, C.border, 1, 20);
  text(slide, "OBSERVACIÓN DEL ENSAYO", 604, 202, 560, 22, { fontSize: 12, bold: true, color: C.blue });
  const obs = ["El entrevistador reconstruyó la secuencia antes de preguntar por soluciones.", "La frase más reveladora fue el criterio: “quiero saber quién falta sin volver al chat”.", "Mejora necesaria: profundizar en qué provoca confianza en el cálculo final."];
  obs.forEach((o, i) => { const y = 244 + i * 90; badge(slide, String(i + 1), 606, y, 34, i === 2 ? C.orange : C.blue, C.white, 12); text(slide, o, 654, y - 2, 514, 62, { fontSize: 17, color: C.text, lineSpacing: 1.1, valign: "middle" }); });
  rect(slide, 606, 514, 562, 58, C.purplePale, C.purpleMid, 1, 14);
  text(slide, "Valor del ejercicio: mejorar el guion, no validar el problema.", 624, 527, 526, 30, { fontSize: 16, bold: true, color: C.purpleDark, align: "center", valign: "middle" });
  setNotes(slide, "La simulación es deliberadamente ficticia y sirve solo para practicar. La práctica indica que no debe presentarse como entrevista de campo. Fuentes: MP_CD06_IS_2026_20-, pp. 24–28, 40.");
}

// 10 · Rúbrica
{
  const slide = presentation.slides.add();
  addHeader(slide, 10, "Rúbrica editable de observación", "Cada criterio se puntúa 0, 1 o 2 durante el ensayo.");
  const table = slide.tables.add({
    rows: 6, columns: 4, left: 64, top: 146, width: 1152, height: 420,
    columnTracks: [{ mode: "fr", value: 2.2 }, { mode: "fr", value: 3.2 }, { mode: "fr", value: 0.8 }, { mode: "fr", value: 2.6 }],
    values: [
      ["CRITERIO", "QUÉ SE OBSERVA", "PUNTAJE", "RETROALIMENTACIÓN"],
      ["Neutralidad", "Evita sugerir respuestas o vender la solución", "__/2", "____________________________"],
      ["Profundidad", "Usa probes para llegar a episodios y decisiones", "__/2", "____________________________"],
      ["Secuencia", "Reconstruye antes, durante y después", "__/2", "____________________________"],
      ["Criterios", "Identifica qué hizo elegir o descartar alternativas", "__/2", "____________________________"],
      ["Cierre", "Resume y verifica comprensión sin interpretar de más", "__/2", "____________________________"],
    ],
  });
  tableStyle(table, C.navy, C.white, "#F5F8F9", 13.2);
  table.rows[0].height = 52; for (let r = 1; r < 6; r++) table.rows[r].height = 73;
  rect(slide, 64, 590, 1152, 44, C.bluePale, C.blue, 1, 12);
  text(slide, "TOTAL: ____ / 10    ·    Una puntuación alta mejora la técnica; no aumenta la evidencia del mercado.", 88, 599, 1104, 25, { fontSize: 15, bold: true, color: C.navy, align: "center", valign: "middle" });
  setNotes(slide, "Plantilla editable para la observación del rol play. Fuente: MP_CD06_IS_2026_20-, pp. 24–28.");
}

// 11 · Fuerzas
{
  const slide = presentation.slides.add();
  addHeader(slide, 11, "Customer Forces: hipótesis de cambio", "La adopción ocurre cuando Push + Pull superan Anxiety + Inertia.");
  const forces = [
    { x: 64, y: 150, c: C.orange, p: C.orangePale, t: "PUSH · EMPUJE", b: "Cálculo manual, recordatorios, registros fragmentados y dinero pendiente." },
    { x: 650, y: 150, c: C.teal, p: C.tealPale, t: "PULL · ATRACCIÓN", b: "Foto de boleta, reparto por plato, fecha por persona y estado visible." },
    { x: 64, y: 370, c: C.red, p: C.redPale, t: "ANXIETY · ANSIEDAD", b: "Errores del escaneo, reparto percibido como injusto y exposición del monto." },
    { x: 650, y: 370, c: C.blue, p: C.bluePale, t: "INERTIA · HÁBITO", b: "WhatsApp y Yape ya están instalados; para una salida aislada parecen suficientes." },
  ];
  forces.forEach((f) => card(slide, f.x, f.y, 566, 188, f.t, f.b, f.c, f.p, 19));
  text(slide, "Estado: hipótesis derivada del modelo y del análisis secundario; debe contrastarse en entrevistas reales.", 64, 590, 1152, 28, { fontSize: 13, italic: true, color: C.muted, align: "center", valign: "middle" });
  setNotes(slide, "Customer Forces Canvas: Push, Pull, Anxiety e Inertia. Fuente: MT_CD06_IS_2026_20-, sección Customer Forces y entregable p. 30. Estas fuerzas son hipótesis, no hallazgos de entrevista.");
}

// 12 · Protocolo reseñas
{
  const slide = presentation.slides.add();
  addHeader(slide, 12, "Experimento de mercado: protocolo", "User Review Analysis + Competitive Analysis con fuentes públicas y criterio explícito.");
  const steps = [
    { n: "01", t: "DEFINIR", b: "Job: dividir y cobrar gastos grupales.", c: C.blue },
    { n: "02", t: "SELECCIONAR", b: "Reseñas sobre reparto, límites, rapidez y control.", c: C.orange },
    { n: "03", t: "EXTRAER", b: "Fecha, fuente, episodio y resultado buscado.", c: C.purple },
    { n: "04", t: "CODIFICAR", b: "Rapidez · control · flexibilidad · fricción.", c: C.teal },
    { n: "05", t: "CONTRASTAR", b: "3 alternativas + no consumo.", c: C.gold },
  ];
  steps.forEach((s, i) => { const x = 64 + i * 230; rect(slide, x, 156, 210, 304, C.white, s.c, 1.1, 18); badge(slide, s.n, x + 22, 180, 48, s.c, C.white, 13); text(slide, s.t, x + 22, 248, 166, 24, { fontSize: 15, bold: true, color: s.c }); text(slide, s.b, x + 22, 292, 166, 116, { fontSize: 16, color: C.text, lineSpacing: 1.12 }); });
  rect(slide, 64, 496, 1152, 116, C.navy, C.navy, 0, 18);
  text(slide, "REGLA DE SELECCIÓN", 90, 518, 230, 22, { fontSize: 12, bold: true, color: "#CFE0EA" });
  text(slide, "Solo evidencia pública vinculada al Job; no se asume que una reseña representa al cliente promedio.", 90, 552, 1062, 34, { fontSize: 21, bold: true, color: C.white, valign: "middle" });
  setNotes(slide, "Protocolo solicitado: definir, seleccionar, extraer, codificar y sintetizar; registrar cita, fuente y fecha. Fuentes: MP_CD06_IS_2026_20-, pp. 29–34, 39–40.");
}

// 13 · Reseñas codificadas
{
  const slide = presentation.slides.add();
  addHeader(slide, 13, "Reseñas públicas codificadas", "Muestra intencional pequeña: sirve para explorar patrones, no para estimar prevalencia.");
  const table = slide.tables.add({
    rows: 5, columns: 5, left: 64, top: 140, width: 1152, height: 430,
    columnTracks: [{ mode: "fr", value: 1.2 }, { mode: "fr", value: 1.35 }, { mode: "fr", value: 3.25 }, { mode: "fr", value: 1.3 }, { mode: "fr", value: 2.1 }],
    values: [
      ["FUENTE", "FECHA", "EVIDENCIA RESUMIDA", "CÓDIGO", "LECTURA"],
      ["Splitwise · App Store", "consulta 15/10/2026", "Usuarios cuestionan el límite diario del plan gratuito.", "FRICCIÓN", "El límite puede empujar el cambio de app."],
      ["Splitwise · oficial", "consulta 15/10/2026", "OCR e itemización de boletas existen, pero dentro del plan Pro.", "AUTOMATIZACIÓN", "Escanear por sí solo no diferencia."],
      ["Tricount · App Store", "consulta 15/10/2026", "Se valora no tener límite, pero se piden múltiples pagadores y menos ajustes repetitivos.", "FLEXIBILIDAD", "La edición del reparto debe ser rápida."],
      ["Settle Up · App Store", "14/02/2025", "Se destaca el registro veloz, cuotas ponderadas y transacciones ilimitadas.", "RAPIDEZ", "El estándar competitivo ya es alto."],
    ],
  });
  tableStyle(table, C.navy, C.white, "#F5F8F9", 11.8);
  table.rows[0].height = 50; for (let r = 1; r < 5; r++) table.rows[r].height = 95;
  rect(slide, 64, 590, 1152, 42, C.goldPale, C.gold, 1, 12);
  text(slide, "Limitación: reseñas en inglés y mercados internacionales; falta validar el contexto local de Trujillo.", 84, 599, 1112, 24, { fontSize: 13.2, bold: true, color: C.navy, align: "center", valign: "middle" });
  setNotes(slide, "Fuentes públicas consultadas el 15/10/2026: Splitwise Pro, https://www.splitwise.com/pro ; Splitwise Help, https://kb.splitwise.com/pro/what-is-splitwise-pro ; reseñas Splitwise, https://apps.apple.com/in/app/splitwise/id458023433?platform=iphone&see-all=reviews ; reseñas Tricount, https://apps.apple.com/us/app/tricount-split-settle-bills/id349866256?platform=iphone&see-all=reviews ; reseñas Settle Up, https://apps.apple.com/us/app/settle-up-group-expenses/id737534985?platform=iphone&see-all=reviews . La muestra es intencional y no representativa.");
}

// 14 · Patrones
{
  const slide = presentation.slides.add();
  addHeader(slide, 14, "Síntesis: dos patrones y un contraejemplo", "La evidencia secundaria acota la propuesta; todavía no valida el segmento local.");
  card(slide, 64, 150, 368, 288, "PATRÓN 01 · MENOS TRABAJO", "Los usuarios valoran reducir cálculos y registrar gastos rápido. La velocidad es un criterio de contratación, no un beneficio accesorio.", C.blue, C.bluePale, 18);
  card(slide, 456, 150, 368, 288, "PATRÓN 02 · CONTROL FLEXIBLE", "Cuando cambian pagadores, participantes o proporciones, la repetición y la edición manual generan fricción.", C.orange, C.orangePale, 18);
  card(slide, 848, 150, 368, 288, "CONTRAEJEMPLO", "Settle Up ya resuelve cuotas ponderadas, multimoneda y registro rápido. Dividir gastos de forma genérica no basta para diferenciarse.", C.purple, C.purplePale, 18);
  rect(slide, 64, 474, 1152, 136, C.tealPale, C.teal, 1.2, 18);
  text(slide, "HIPÓTESIS DE SEGUIMIENTO", 90, 498, 250, 22, { fontSize: 12, bold: true, color: C.teal });
  text(slide, "La ventaja potencial está en unir consumo individual + fecha prometida + seguimiento del pago, no solo en hacer la división.", 90, 534, 1060, 42, { fontSize: 22, bold: true, color: C.navy, valign: "middle" });
  setNotes(slide, "Síntesis exigida por la práctica: 2 patrones, 1 contraejemplo y 1 hipótesis de seguimiento. Fuentes: MP_CD06_IS_2026_20-, p. 39; fuentes públicas detalladas en la diapositiva anterior.");
}

// 15 · Competidores
{
  const slide = presentation.slides.add();
  addHeader(slide, 15, "Competitive Analysis", "Comparación por resultados buscados, no por una lista extensa de funciones.");
  const table = slide.tables.add({
    rows: 5, columns: 6, left: 64, top: 138, width: 1152, height: 438,
    columnTracks: [{ mode: "fr", value: 1.3 }, { mode: "fr", value: 1.2 }, { mode: "fr", value: 1.35 }, { mode: "fr", value: 1.25 }, { mode: "fr", value: 1.4 }, { mode: "fr", value: 2.1 }],
    values: [
      ["ALTERNATIVA", "DIVISIÓN", "BOLETA/OCR", "SEGUIMIENTO", "FECHA POR PERSONA", "LECTURA"],
      ["Splitwise", "Alta", "Sí · Pro", "Saldo y pagos", "No visible como eje", "Competidor directo y maduro"],
      ["Tricount", "Alta", "Foto adjunta", "Solicitudes de pago", "No visible como eje", "Gratis, sin límite diario"],
      ["Settle Up", "Alta", "Almacenamiento premium", "Saldo y liquidación", "No visible como eje", "Rápido y flexible"],
      ["WhatsApp + calculadora + Yape/Plin", "Manual", "Foto en chat", "Mensajes y capturas", "Mensaje informal", "Alternativa indirecta y no consumo"],
    ],
  });
  tableStyle(table, C.navy, C.white, "#F5F8F9", 11.7);
  table.rows[0].height = 52; for (let r = 1; r < 5; r++) table.rows[r].height = 96;
  rect(slide, 64, 594, 1152, 40, C.purplePale, C.purpleMid, 1, 12);
  text(slide, "Espacio a contrastar: calendarizar la deuda individual y cerrar el ciclo sin volver al chat.", 84, 602, 1112, 23, { fontSize: 14, bold: true, color: C.purpleDark, align: "center", valign: "middle" });
  setNotes(slide, "Competencia directa, indirecta y no consumo. Fuentes: Splitwise Pro y Help; Tricount Features, https://www.tricount.com/en-us/features ; App Store Settle Up. La comparación se limita a información pública consultada el 15/10/2026. Fuente metodológica: MP_CD06_IS_2026_20-, pp. 34, 38–40.");
}

// 16 · Hiring/Firing
{
  const slide = presentation.slides.add();
  addHeader(slide, 16, "Criterios de contratación y descarte", "Deben observarse en conducta; por ahora funcionan como preguntas de contraste.");
  rect(slide, 64, 150, 552, 430, C.greenPale, C.green, 1.2, 22);
  text(slide, "HIRING · CONTRATA", 92, 178, 472, 28, { fontSize: 20, bold: true, color: C.green });
  const hire = ["Reduce el tiempo hasta conocer el monto final.", "Permite corregir la boleta sin rehacer todo.", "Muestra quién debe, cuánto y para cuándo.", "Funciona aunque no todos instalen la app.", "Hace visible el cierre y el comprobante de pago."];
  hire.forEach((v, i) => { badge(slide, "✓", 92, 232 + i * 58, 30, C.green, C.white, 12); text(slide, v, 136, 229 + i * 58, 420, 36, { fontSize: 16.5, color: C.text, valign: "middle" }); });
  rect(slide, 664, 150, 552, 430, C.redPale, C.red, 1.2, 22);
  text(slide, "FIRING · DESCARTA", 692, 178, 472, 28, { fontSize: 20, bold: true, color: C.red });
  const fire = ["El OCR obliga a corregir demasiados ítems.", "El reparto parece injusto o poco transparente.", "Todos deben crear una cuenta para participar.", "El pago Premium llega antes de demostrar valor.", "El historial no explica cómo se obtuvo el saldo."];
  fire.forEach((v, i) => { badge(slide, "×", 692, 232 + i * 58, 30, C.red, C.white, 13); text(slide, v, 736, 229 + i * 58, 420, 36, { fontSize: 16.5, color: C.text, valign: "middle" }); });
  text(slide, "Estado: criterios propuestos; deben validarse con episodios reales.", 64, 602, 1152, 24, { fontSize: 13, italic: true, color: C.muted, align: "center" });
  setNotes(slide, "La teoría pide criterios Hiring y Firing basados en conducta. Fuente: MT_CD06_IS_2026_20-, entregable p. 30. En esta presentación se declaran como hipótesis para contrastar.");
}

// 17 · Decisión y experimento
{
  const slide = presentation.slides.add();
  addHeader(slide, 17, "Decisión y próximo experimento", "La evidencia secundaria justifica investigar; no justifica afirmar product–market fit.");
  const cols = [
    { x: 64, c: C.green, p: C.greenPale, t: "EVIDENCIA", b: "Las apps existentes prueban demanda por rapidez, reparto flexible y control de saldos. También muestran fricción por límites y ajustes repetitivos." },
    { x: 456, c: C.gold, p: C.goldPale, t: "INFERENCIA", b: "Un flujo centrado en quien adelanta dinero puede ganar relevancia si une boleta, monto individual, fecha prometida y cierre." },
    { x: 848, c: C.orange, p: C.orangePale, t: "PENDIENTE", b: "Confirmar frecuencia, gravedad, solución actual y disposición a cambiar en 6 entrevistas reales del segmento prioritario." },
  ];
  cols.forEach((d) => card(slide, d.x, 144, 368, 278, d.t, d.b, d.c, d.p, 17.2));
  rect(slide, 64, 456, 1152, 174, C.navy, C.navy, 0, 20);
  pill(slide, "MINI-EXPERIMENTO", 92, 480, 188, C.white, C.purpleDark, C.white, 11);
  text(slide, "6 entrevistas reales + prueba de una boleta", 306, 477, 822, 34, { fontSize: 24, bold: true, color: C.white, valign: "middle" });
  text(slide, "Avanzar si ≥4 relatan el problema, ≥3 usan varias herramientas y ≥3 gestionan fechas distintas. Si no, ajustar el Job Segment antes de construir más.", 92, 536, 1066, 60, { fontSize: 17, color: "#DCE8EE", lineSpacing: 1.12, valign: "middle" });
  setNotes(slide, "La práctica exige concluir con evidencia, hipótesis y próximo paso, además de un mini-experimento con hipótesis, muestra, señal, contraste y criterio de avance. Fuentes: MP_CD06_IS_2026_20-, pp. 38–41.");
}

// 18 · Exit ticket y fuentes
{
  const slide = presentation.slides.add();
  addHeader(slide, 18, "Cierre: respuesta al exit ticket", "Lo aprendido hoy define qué debemos observar después.");
  const answers = [
    { q: "1 · ¿Qué patrón cambió o confirmó el segmento?", a: "La necesidad no es solo dividir: el trabajo recae en quien adelanta dinero y debe seguir pagos que llegan en fechas distintas." },
    { q: "2 · ¿Qué probe revela criterios?", a: "“¿Qué pasó con el último pago?” permite descubrir cómo se verifica, recuerda y cierra realmente la deuda." },
    { q: "3 · ¿Qué evidencia podría contradecirlo?", a: "Que la mayoría resuelva el proceso en una sola herramienta, sin seguimiento ni costo relevante." },
  ];
  answers.forEach((v, i) => { const y = 140 + i * 142; rect(slide, 64, y, 1152, 118, i === 0 ? C.bluePale : i === 1 ? C.purplePale : C.orangePale, i === 0 ? C.blue : i === 1 ? C.purple : C.orange, 1, 18); text(slide, v.q, 88, y + 18, 410, 24, { fontSize: 14, bold: true, color: i === 0 ? C.blue : i === 1 ? C.purpleDark : C.orange }); text(slide, v.a, 514, y + 16, 660, 78, { fontSize: 18, bold: true, color: C.navy, lineSpacing: 1.08, valign: "middle" }); });
  rect(slide, 64, 578, 1152, 54, C.white, C.border, 1, 12);
  text(slide, "Fuentes principales: MP_CD06_IS_2026_20- · MT_CD06_IS_2026_20- · Splitwise · Tricount · Settle Up (consulta: 15/10/2026)", 84, 590, 1112, 28, { fontSize: 12, color: C.muted, align: "center", valign: "middle" });
  setNotes(slide, "Exit ticket solicitado en MP_CD06_IS_2026_20-, p. 42. Fuentes web completas: https://www.splitwise.com/pro ; https://kb.splitwise.com/pro/what-is-splitwise-pro ; https://apps.apple.com/in/app/splitwise/id458023433?platform=iphone&see-all=reviews ; https://www.tricount.com/en-us/features ; https://apps.apple.com/us/app/tricount-split-settle-bills/id349866256?platform=iphone&see-all=reviews ; https://apps.apple.com/us/app/settle-up-group-expenses/id737534985?platform=iphone&see-all=reviews .");
}

const stagingDir = path.join(TMP_DIR, ".codex-finalizer");
await fs.mkdir(stagingDir, { recursive: true });
const candidatePath = path.join(stagingDir, "SplitSubs_CD06_candidato.pptx");
await (await PresentationFile.exportPptx(presentation)).save(candidatePath);

const finalPath = path.join(OUTPUT_DIR, "SplitSubs - CD06 Dossier de decision del Job Segment FINAL.pptx");
const requirements = {
  explicitTotalSlideCount: 18,
  requiredNativeTableOwnerSlides: [5, 10, 13, 15],
  requiredNativeChartOwnerSlides: [],
};
const result = await finalizePresentation({
  ...requirements,
  workspaceDir: path.resolve(OUTPUT_DIR, "..", "..", ".."),
  candidatePath, finalPath, pythonExecutable: RUNTIME_PYTHON,
  integrityValidatorPath: path.join(SKILL_DIR, "container_tools/inspect_presentation_package_integrity.py"),
  layoutValidatorPath: path.join(SKILL_DIR, "container_tools/inspect_presentation_layout_geometry.py"),
  layoutArgs: [
    "--expected-slide-size-emu", "12192000,6858000",
    "--validate-bullet-geometry", "--validate-heading-fit",
    "--require-native-table-slide", "5", "--require-native-table-slide", "10",
    "--require-native-table-slide", "13", "--require-native-table-slide", "15",
  ],
  requiredNativeTableOwnerSlides: [5, 10, 13, 15],
  fontPolicy: { basis: "design", families: [family, "Aptos"] }, verifyArtifactToolImport: true,
  receiptPath: path.join(stagingDir, "SplitSubs_CD06.validation.json"),
});

const montage = await presentation.export({ format: "webp", montage: true, scale: 0.55 });
await fs.writeFile(path.join(TMP_DIR, "montage.webp"), new Uint8Array(await montage.arrayBuffer()));
for (let i = 0; i < presentation.slides.length; i++) {
  const slide = presentation.slides.getItem(i);
  const preview = await presentation.export({ slide, format: "png", scale: 1.1 });
  await fs.writeFile(path.join(TMP_DIR, `slide-${String(i + 1).padStart(2, "0")}.png`), new Uint8Array(await preview.arrayBuffer()));
  const layout = await slide.export({ format: "layout" });
  await fs.writeFile(path.join(TMP_DIR, `slide-${String(i + 1).padStart(2, "0")}.layout.json`), await layout.text());
}

console.log(JSON.stringify({ finalPath, family, result }, null, 2));
