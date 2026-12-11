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
  bg: "#FBFAF7", white: "#FFFFFF", navy: "#0C416A", text: "#203943", muted: "#61717A",
  light: "#819099", border: "#D8E3E8", purple: "#6558E8", purpleDark: "#4F43C9",
  purplePale: "#F0EEFF", purpleMid: "#DDD8FF", orange: "#F96B42", orangePale: "#FFF0EA",
  blue: "#2E8EB6", bluePale: "#EAF4F9", teal: "#008E78", tealPale: "#E7F6F2",
  gold: "#C98600", goldPale: "#FFF3D6", red: "#C64C4C", redPale: "#FFF0F0",
  green: "#2E8B61", greenPale: "#EAF7F0",
};
const iconPath = "C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX\\SplitSubs\\Entregables\\CD04\\assets\\splitsubs-icon.png";
const iconSource = await fs.readFile(iconPath);
const iconBytes = iconSource.buffer.slice(iconSource.byteOffset, iconSource.byteOffset + iconSource.byteLength);

function shape(slide, geometry, x, y, w, h, fill = "none", lineFill = "none", lineWidth = 0, radius = 0) {
  return slide.shapes.add({ geometry, position: { left: x, top: y, width: w, height: h }, fill,
    line: { style: "solid", fill: lineFill, width: lineWidth }, ...(radius ? { borderRadius: radius } : {}) });
}
function rect(slide, x, y, w, h, fill, lineFill = C.border, lineWidth = 1, radius = 16) {
  return shape(slide, "roundRect", x, y, w, h, fill, lineFill, lineWidth, radius);
}
function text(slide, value, x, y, w, h, o = {}) {
  const s = shape(slide, "textbox", x, y, w, h, o.fill ?? "none", o.lineFill ?? "none", o.lineWidth ?? 0, o.radius ?? 0);
  s.text = value;
  s.text.style = { typeface: family, fontSize: o.fontSize ?? 18, bold: o.bold ?? false, italic: o.italic ?? false,
    color: o.color ?? C.text, alignment: o.align ?? "left", verticalAlignment: o.valign ?? "top",
    autoFit: o.autoFit ?? "shrinkText", wrap: "square", lineSpacing: o.lineSpacing ?? 1.06,
    insets: o.insets ?? { top: 2, right: 2, bottom: 2, left: 2 } };
  return s;
}
function line(slide, x, y, w, h = 0, color = C.border, width = 1) { return shape(slide, "line", x, y, w, h, "none", color, width); }
function badge(slide, label, x, y, size, fill, color = C.white, fontSize = 15) {
  shape(slide, "ellipse", x, y, size, size, fill, fill, 0);
  text(slide, label, x, y + 1, size, size - 2, { fontSize, bold: true, color, align: "center", valign: "middle", insets: { top: 0, right: 0, bottom: 0, left: 0 } });
}
function pill(slide, label, x, y, w, fill, color, border = fill, fontSize = 11) {
  rect(slide, x, y, w, 30, fill, border, 1, 15);
  text(slide, label, x + 7, y + 4, w - 14, 22, { fontSize, bold: true, color, align: "center", valign: "middle", insets: { top: 0, right: 0, bottom: 0, left: 0 } });
}
function addBrand(slide) {
  text(slide, "SplitSubs", 1060, 38, 120, 28, { fontSize: 18, bold: true, color: C.purple, align: "right", valign: "middle" });
  slide.images.add({ blob: iconBytes, contentType: "image/png", alt: "Ícono de SplitSubs", fit: "contain", position: { left: 1190, top: 31, width: 39, height: 39 }, geometry: "roundRect", borderRadius: 9 });
}
function addFooter(slide, n) {
  line(slide, 64, 672, 1152, 0, C.border, 1);
  text(slide, "SplitSubs · Práctica 06 · Customer Development", 64, 680, 460, 18, { fontSize: 10, color: C.light, valign: "middle" });
  text(slide, String(n).padStart(2, "0"), 1172, 680, 44, 18, { fontSize: 10, bold: true, color: C.light, align: "right", valign: "middle" });
}
function addHeader(slide, n, titleValue, subtitle = "") {
  slide.background.fill = C.bg;
  text(slide, titleValue, 64, 38, 940, 48, { fontSize: 33, bold: true, color: C.navy, valign: "middle", autoFit: "none" });
  if (subtitle) text(slide, subtitle, 66, 88, 1000, 26, { fontSize: 15, color: C.muted, valign: "middle" });
  addBrand(slide); addFooter(slide, n);
}
function setNotes(slide, note) { slide.speakerNotes.textFrame.setText(note); slide.speakerNotes.setVisible(true); }
function panel(slide, x, y, w, h, titleValue, body, accent = C.purple, fill = C.white, bodySize = 16) {
  rect(slide, x, y, w, h, fill, C.border, 1, 18); shape(slide, "rect", x, y, 7, h, accent, accent, 0);
  text(slide, titleValue, x + 22, y + 16, w - 44, 24, { fontSize: 14, bold: true, color: accent, valign: "middle" });
  text(slide, body, x + 22, y + 50, w - 44, h - 64, { fontSize: bodySize, color: C.text, lineSpacing: 1.09 });
}
function styleTable(table, headerColor = C.navy, fontSize = 12.5) {
  table.borders.assign({ style: "solid", fill: C.border, width: 1 });
  for (let c = 0; c < table.columns.length; c++) {
    const cell = table.getCell(0, c); cell.fill = headerColor;
    cell.text.style = { typeface: family, fontSize: 12.5, bold: true, color: C.white, alignment: "center", verticalAlignment: "middle", autoFit: "shrinkText" };
  }
  for (let r = 1; r < table.rows.length; r++) for (let c = 0; c < table.columns.length; c++) {
    const cell = table.getCell(r, c); cell.fill = r % 2 ? C.white : "#F4F7F8";
    cell.text.style = { typeface: family, fontSize, bold: c === 0, color: C.text, alignment: "left", verticalAlignment: "middle", autoFit: "shrinkText" };
  }
}

// 1. Carátula
{
  const slide = presentation.slides.add(); slide.background.fill = C.bg;
  pill(slide, "PRÁCTICA 06 · CUSTOMER DEVELOPMENT", 72, 62, 286, C.purplePale, C.purpleDark, C.purpleMid, 11);
  text(slide, "De Job Segment a\nevidencia de decisión", 72, 132, 720, 138, { fontSize: 48, bold: true, color: C.navy, lineSpacing: 0.96, autoFit: "none" });
  text(slide, "Dossier de decisión de SplitSubs", 74, 292, 650, 38, { fontSize: 22, color: C.muted });
  pill(slide, "INTEGRANTES", 72, 376, 126, C.bluePale, C.blue, C.blue, 10.5);
  const team = ["Jhonny Angeles Perez", "Renato Ballesteros Reyes", "Jesus Lazaro Velasquez", "Marielsys Martino Lopez"];
  team.forEach((member, i) => { const x = 72 + (i % 2) * 340; const y = 416 + Math.floor(i / 2) * 38; badge(slide, "", x, y + 4, 12, C.purple, C.purple, 8); text(slide, member, x + 22, y, 306, 25, { fontSize: 13.5, bold: true, color: C.navy, valign: "middle" }); });
  rect(slide, 72, 510, 690, 76, C.white, C.border, 1, 18); shape(slide, "rect", 72, 510, 10, 76, C.purple, C.purple, 0);
  text(slide, "Cada persona, su monto y su fecha.", 104, 528, 620, 34, { fontSize: 23, bold: true, color: C.purpleDark, valign: "middle" });
  rect(slide, 850, 48, 362, 608, C.purplePale, C.purpleMid, 1, 30);
  slide.images.add({ blob: iconBytes, contentType: "image/png", alt: "Ícono de SplitSubs", fit: "contain", position: { left: 928, top: 108, width: 206, height: 206 }, geometry: "roundRect", borderRadius: 34 });
  text(slide, "DOSSIER FINAL", 900, 350, 262, 24, { fontSize: 12, bold: true, color: C.purpleDark, align: "center" });
  const blocks = [{c:C.blue,t:"SEGMENTO"},{c:C.orange,t:"ENTREVISTA"},{c:C.purple,t:"MERCADO"},{c:C.teal,t:"DECISIÓN"}];
  blocks.forEach((b,i)=>{ const y=390+i*56; badge(slide,String.fromCharCode(65+i),914,y,34,b.c,C.white,13); text(slide,b.t,966,y+3,170,26,{fontSize:15,bold:true,color:C.navy,valign:"middle"}); });
  addFooter(slide, 1);
  setNotes(slide, "Estructura del dossier solicitada en MP_CD06_IS_2026_20-, p. 41.");
}

// 2. Patrones
{
  const slide = presentation.slides.add(); addHeader(slide, 2, "Patrones que orientan el Job Segment", "Señales iniciales trazables; las entrevistas locales siguen pendientes.");
  const table = slide.tables.add({ rows: 5, columns: 3, left: 64, top: 146, width: 1152, height: 380,
    columnTracks: [{mode:"fr",value:2.2},{mode:"fr",value:3.4},{mode:"fr",value:3.4}], values: [
      ["PATRÓN", "RASTRO DE CONDUCTA", "ESTADO"],
      ["Trabajo fragmentado", "Se combinan chat, calculadora y una app de pago para una sola salida.", "Hipótesis del modelo; validar en campo"],
      ["Responsabilidad concentrada", "Quien adelanta el dinero también calcula, recuerda y confirma pagos.", "Hipótesis del Job Segment"],
      ["Pagos en fechas distintas", "Algunos integrantes pagan después y el contexto queda disperso en el chat.", "Hipótesis central de SplitSubs"],
      ["Rapidez y flexibilidad", "Reseñas públicas valoran registro veloz y cuestionan límites o ajustes repetitivos.", "Evidencia secundaria"],
    ] });
  styleTable(table, C.navy, 13); table.rows[0].height=50; for(let r=1;r<5;r++) table.rows[r].height=82;
  rect(slide, 64, 554, 1152, 78, C.goldPale, C.gold, 1, 15);
  text(slide, "Lectura: investigaremos primero a quien paga la salida y luego cobra a personas que no liquidan el mismo día.", 90, 572, 1100, 40, { fontSize: 18, bold: true, color: C.navy, align: "center", valign: "middle" });
  setNotes(slide, "La práctica exige definición revisada y patrón trazable. Fuente metodológica: MP_CD06_IS_2026_20-, pp. 14 y 41. Evidencia secundaria: reseñas públicas de Splitwise, Tricount y Settle Up consultadas el 15/10/2026.");
}

// 3. Segmentos candidatos
{
  const slide = presentation.slides.add(); addHeader(slide, 3, "Cuatro Job Segments candidatos", "I = importancia. S = satisfacción actual. Puntajes internos para priorizar entrevistas.");
  const table = slide.tables.add({ rows:5, columns:4, left:64, top:148, width:1152, height:370,
    columnTracks:[{mode:"fr",value:4.4},{mode:"fr",value:1},{mode:"fr",value:1},{mode:"fr",value:1.2}], values:[
      ["JOB SEGMENT", "I", "S", "BRECHA I − S"],
      ["A · Organiza salidas, paga primero y cobra después", "9", "3", "+6"],
      ["B · Administra suscripciones compartidas recurrentes", "8", "4", "+4"],
      ["C · Comparte gastos del hogar con compañeros", "7", "5", "+2"],
      ["D · Registra gastos durante viajes grupales", "6", "6", "0"],
    ] });
  styleTable(table,C.navy,14); table.rows[0].height=54; for(let r=1;r<5;r++) table.rows[r].height=79;
  for(let c=0;c<4;c++) table.getCell(1,c).fill=C.purplePale;
  rect(slide,64,548,1152,84,C.purplePale,C.purpleMid,1,16);
  text(slide,"Segmento A: mayor brecha preliminar y acceso inmediato en el entorno universitario.",90,570,1100,38,{fontSize:21,bold:true,color:C.purpleDark,align:"center",valign:"middle"});
  setNotes(slide, "Los puntajes son supuestos internos de planificación, no resultados medidos. La teoría pide priorizar por importancia, satisfacción, acceso y conducta. Fuente: MT_CD06_IS_2026_20-.");
}

// 4. Gráfico de oportunidad
{
  const slide = presentation.slides.add(); addHeader(slide, 4, "Mapa de oportunidad del Job Segment", "Gráfico editable. Los puntajes son hipótesis de planificación.");
  const x0=100,y0=566,w=650,h=390;
  rect(slide,78,136,720,474,C.white,C.border,1,18);
  line(slide,x0,y0,w,0,C.navy,2); line(slide,x0,y0-h,0,h,C.navy,2);
  for(let i=1;i<=5;i++){ const xx=x0+i*w/5; line(slide,xx,y0-h,0,h,"#E7ECEF",1); text(slide,String(i*2),xx-12,y0+10,24,18,{fontSize:10,color:C.muted,align:"center"}); }
  for(let i=1;i<=5;i++){ const yy=y0-i*h/5; line(slide,x0,yy,w,0,"#E7ECEF",1); text(slide,String(i*2),72,yy-9,24,18,{fontSize:10,color:C.muted,align:"right"}); }
  text(slide,"SATISFACCIÓN ACTUAL",305,594,250,20,{fontSize:12,bold:true,color:C.muted,align:"center"});
  text(slide,"IMPORTANCIA",104,146,132,20,{fontSize:12,bold:true,color:C.muted});
  rect(slide,x0,176,w/2,h/2,C.orangePale,C.orange,0.6,0);
  text(slide,"EXPLORAR · MAYOR OPORTUNIDAD",118,188,230,20,{fontSize:11,bold:true,color:C.orange});
  text(slide,"MANTENER",590,188,130,20,{fontSize:11,bold:true,color:C.teal,align:"center"});
  text(slide,"MONITOREAR",118,492,150,20,{fontSize:11,bold:true,color:C.blue});
  text(slide,"BAJA PRIORIDAD",560,492,160,20,{fontSize:11,bold:true,color:C.muted,align:"center"});
  const pts=[{l:"A",i:9,s:3,c:C.orange},{l:"B",i:8,s:4,c:C.gold},{l:"C",i:7,s:5,c:C.blue},{l:"D",i:6,s:6,c:C.teal}];
  pts.forEach(p=>{ const px=x0+(p.s/10)*w; const py=y0-(p.i/10)*h; badge(slide,p.l,px-22,py-22,44,p.c,C.white,16); });
  rect(slide,830,136,386,474,C.white,C.border,1,18);
  pill(slide,"SEGMENTO A",856,162,140,C.orangePale,C.orange,C.orange,11);
  text(slide,"Organizadores de salidas que pagan primero y cobran después",856,212,332,68,{fontSize:22,bold:true,color:C.navy,lineSpacing:1.06});
  text(slide,"JOB STATEMENT",856,310,200,20,{fontSize:11,bold:true,color:C.purpleDark});
  text(slide,"Cuando pago una salida y cada persona consumió algo distinto, quiero calcular y registrar lo que corresponde a cada integrante, para recuperar mi dinero sin perseguir pagos.",856,340,330,156,{fontSize:17,color:C.text,lineSpacing:1.1});
  text(slide,"Falta validar: frecuencia, costo del problema y satisfacción real.",856,528,330,48,{fontSize:13,italic:true,color:C.muted,align:"center",valign:"middle"});
  setNotes(slide, "Mapa de importancia frente a satisfacción actual. Posiciones basadas en supuestos internos y mostradas para decidir qué segmento entrevistar primero. Formato del Job Statement: MT_CD06_IS_2026_20-, p. 9.");
}

// 5. Hiring y Firing
{
  const slide = presentation.slides.add(); addHeader(slide,5,"Hiring y Firing de las alternativas","Razones de contratación y abandono que deberán confirmarse mediante episodios reales.");
  const table=slide.tables.add({rows:5,columns:3,left:64,top:146,width:1152,height:414,columnTracks:[{mode:"fr",value:1.8},{mode:"fr",value:3.8},{mode:"fr",value:3.8}],values:[
    ["ALTERNATIVA","HIRING · POR QUÉ SE ELIGE","FIRING · POR QUÉ SE ABANDONA"],
    ["WhatsApp + calculadora","Ya está disponible y todos lo conocen.","El cálculo y el seguimiento quedan dispersos."],
    ["Splitwise","Ofrece reparto flexible, historial y grupos.","El plan gratuito limita gastos; OCR e itemización son Pro."],
    ["Tricount / Settle Up","Registro rápido y alternativas sin límite diario.","Ajustes repetitivos, funciones avanzadas o flujo poco local."],
    ["No usar herramienta","Evita instalar otra aplicación para una sola salida.","Quien pagó pierde control y debe recordar manualmente."],
  ]}); styleTable(table,C.navy,13.2); table.rows[0].height=56; for(let r=1;r<5;r++)table.rows[r].height=89;
  rect(slide,64,586,1152,46,C.bluePale,C.blue,1,12); text(slide,"Estado: reseñas públicas + hipótesis. Falta contrastar qué criterio decide el cambio en Trujillo.",84,596,1112,25,{fontSize:14,bold:true,color:C.navy,align:"center",valign:"middle"});
  setNotes(slide,"Fuentes: https://www.splitwise.com/pro ; https://kb.splitwise.com/pro/what-is-splitwise-pro ; https://www.tricount.com/en-us/features ; reseñas App Store de Splitwise, Tricount y Settle Up, consulta 15/10/2026.");
}

// 6. Customer Forces
{
  const slide=presentation.slides.add(); addHeader(slide,6,"Customer Forces del segmento A","Hipótesis sobre las fuerzas que impulsan o frenan el cambio.");
  panel(slide,64,150,552,190,"PUSH · QUÉ EMPUJA","Cálculo manual, recordatorios repetidos, registros fragmentados y dinero pendiente.",C.orange,C.orangePale,19);
  panel(slide,664,150,552,190,"PULL · QUÉ ATRAE","Foto de boleta, reparto por plato, fecha por persona y estado visible del pago.",C.teal,C.tealPale,19);
  panel(slide,64,374,552,190,"INERTIA · QUÉ RETIENE","WhatsApp y Yape/Plin ya están instalados y parecen suficientes para una salida aislada.",C.blue,C.bluePale,19);
  panel(slide,664,374,552,190,"ANXIETY · QUÉ PREOCUPA","Errores del escaneo, reparto percibido como injusto y obligación de que todos se registren.",C.red,C.redPale,19);
  text(slide,"Hipótesis principal: la comodidad actual puede pesar más que el deseo de automatizar.",64,596,1152,26,{fontSize:16,bold:true,color:C.navy,align:"center"});
  setNotes(slide,"Customer Forces Canvas: Push, Pull, Inertia y Anxiety. Fuente: MT_CD06_IS_2026_20-. Debe contrastarse mediante entrevistas reales.");
}

// 7. Guion avanzado
{
  const slide=presentation.slides.add(); addHeader(slide,7,"Guion de entrevista de 25 minutos","Anclado en una salida concreta, las alternativas utilizadas y el criterio de elección.");
  const phases=slide.tables.add({rows:6,columns:3,left:64,top:146,width:500,height:410,columnTracks:[{mode:"fr",value:2.2},{mode:"fr",value:0.8},{mode:"fr",value:3.2}],values:[
    ["FASE","MIN","QUÉ OBTENER"],["Contexto del job","3","Frecuencia y rol en el grupo"],["Último episodio","7","Salida, boleta y secuencia"],["Alternativas","6","Chat, calculadora y apps"],["Criterios y barreras","6","Qué eligió, dejó o evitó"],["Cierre y evidencia","3","Boleta, captura y permiso"]
  ]}); styleTable(phases,C.navy,12.6); phases.rows[0].height=48; for(let r=1;r<6;r++)phases.rows[r].height=72;
  rect(slide,594,146,622,410,C.white,C.border,1,18);
  text(slide,"6 PREGUNTAS",620,164,200,20,{fontSize:12,bold:true,color:C.orange});
  const qs=["Última salida en la que pagaste por varias personas.","Qué ocurrió al recibir la boleta.","Cómo calculaste cuánto debía cada persona.","Qué herramientas usaste o consideraste.","Qué hiciste si alguien pagaba después.","Cómo decidiste que el cobro estaba cerrado."];
  qs.forEach((q,i)=>{badge(slide,String(i+1),620,198+i*45,28,i<2?C.blue:i<4?C.orange:C.purple,C.white,11);text(slide,q,660,197+i*45,520,30,{fontSize:14.3,color:C.text,valign:"middle"});});
  text(slide,"PROBES",620,486,90,18,{fontSize:11,bold:true,color:C.teal});
  text(slide,"¿Qué hiciste después?  ·  ¿Qué pasó con el último pago?  ·  ¿Qué fue lo más lento?",708,482,470,38,{fontSize:12.6,bold:true,color:C.navy,valign:"middle"});
  rect(slide,64,584,1152,48,C.purplePale,C.purpleMid,1,12); text(slide,"Confirmación prevista: ≥4 de 6 narran el problema y ≥3 gestionan pagos en fechas distintas.",84,594,1112,27,{fontSize:14,bold:true,color:C.purpleDark,align:"center",valign:"middle"});
  setNotes(slide,"Guion neutral con seis preguntas y al menos tres probes. Fuente: MP_CD06_IS_2026_20-, pp. 18, 23–28; MT_CD06_IS_2026_20-, p. 26.");
}

// 8. Simulación
{
  const slide=presentation.slides.add(); addHeader(slide,8,"Simulación de entrevista con feedback","Ejercicio preparado para clase; no constituye evidencia del mercado.");
  rect(slide,64,146,480,418,C.orangePale,C.orange,1,18); text(slide,"TARJETA FICTICIA DEL CLIENTE",90,168,400,22,{fontSize:12,bold:true,color:C.orange});
  text(slide,"Pagó S/ 180 por una cena de cinco personas. Hubo cuatro platos y una jarra compartida. Dos pagaron al instante, dos después y una persona olvidó.",90,210,406,130,{fontSize:19,bold:true,color:C.navy,lineSpacing:1.12});
  text(slide,"Registro esperado",90,370,180,20,{fontSize:11,bold:true,color:C.muted});
  text(slide,"Cita: “Quiero saber quién falta sin volver al chat”.\nHecho: usó calculadora, WhatsApp y Yape.\nCriterio: reparto claro y seguimiento rápido.",90,402,406,112,{fontSize:15.5,color:C.text,lineSpacing:1.16});
  const rubric=slide.tables.add({rows:7,columns:3,left:576,top:146,width:640,height:418,columnTracks:[{mode:"fr",value:4},{mode:"fr",value:1},{mode:"fr",value:1}],values:[
    ["CRITERIO","R1","R2"],["Ancló un episodio específico","1","2"],["Pidió alternativas reales","1","2"],["Indagó sin sugerir","0","2"],["Repreguntó con pertinencia","1","1"],["Separó hechos e interpretación","1","2"],["PUNTAJE / 10","4","9"]
  ]}); styleTable(rubric,C.navy,12.8); rubric.rows[0].height=48; for(let r=1;r<7;r++)rubric.rows[r].height=60;
  rect(slide,64,590,1152,42,C.bluePale,C.blue,1,12); text(slide,"Mejora entre rondas: reemplazar preguntas sugerentes por “¿qué lo hizo decidir eso?”.",84,599,1112,24,{fontSize:14,bold:true,color:C.navy,align:"center",valign:"middle"});
  setNotes(slide,"Simulación didáctica para practicar el guion. Los puntajes y el escenario no deben citarse como evidencia del mercado. Fuente metodológica: MP_CD06_IS_2026_20-, pp. 24–28 y 40.");
}

// 9. User Review Analysis
{
  const slide=presentation.slides.add(); addHeader(slide,9,"User Review Analysis","Reseñas públicas codificadas; muestra intencional y no representativa.");
  const table=slide.tables.add({rows:5,columns:5,left:64,top:138,width:1152,height:430,columnTracks:[{mode:"fr",value:1.4},{mode:"fr",value:1.3},{mode:"fr",value:3.4},{mode:"fr",value:1.4},{mode:"fr",value:2.2}],values:[
    ["FUENTE","FECHA","EVIDENCIA RESUMIDA","SEÑAL","QUÉ FALTA VALIDAR"],
    ["Splitwise · reseñas","consulta 15/10/2026","Usuarios cuestionan el límite diario del plan gratuito.","FIRING","¿El límite provoca cambio local?"],
    ["Splitwise · oficial","consulta 15/10/2026","OCR e itemización existen dentro del plan Pro.","PULL","¿Pagarían por el escaneo?"],
    ["Tricount · reseñas","consulta 15/10/2026","Se pide soporte para varios pagadores y menos ajustes repetitivos.","ANXIETY","¿Qué edición resulta lenta?"],
    ["Settle Up · reseñas","14/02/2025","Se valora el registro veloz, cuotas ponderadas y gastos ilimitados.","CONTRAEJEMPLO","¿La solución actual ya basta?"],
  ]}); styleTable(table,C.navy,11.8); table.rows[0].height=50; for(let r=1;r<5;r++)table.rows[r].height=95;
  rect(slide,64,590,1152,42,C.goldPale,C.gold,1,12); text(slide,"Patrones: rapidez y flexibilidad. Contraejemplo: las apps maduras ya resuelven la división genérica.",84,599,1112,24,{fontSize:13.5,bold:true,color:C.navy,align:"center",valign:"middle"});
  setNotes(slide,"Fuentes: https://apps.apple.com/in/app/splitwise/id458023433?platform=iphone&see-all=reviews ; https://www.splitwise.com/pro ; https://apps.apple.com/us/app/tricount-split-settle-bills/id349866256?platform=iphone&see-all=reviews ; https://apps.apple.com/us/app/settle-up-group-expenses/id737534985?platform=iphone&see-all=reviews . Consulta: 15/10/2026.");
}

// 10. Competitive Analysis
{
  const slide=presentation.slides.add(); addHeader(slide,10,"Competitive Analysis","Alternativas directas, indirectas y no consumo frente al mismo job.");
  const table=slide.tables.add({rows:6,columns:6,left:64,top:136,width:1152,height:450,columnTracks:[{mode:"fr",value:1.8},{mode:"fr",value:1.25},{mode:"fr",value:1.4},{mode:"fr",value:1.45},{mode:"fr",value:1.5},{mode:"fr",value:2.3}],values:[
    ["ALTERNATIVA","DIVISIÓN","BOLETA","COBRO","FECHA INDIVIDUAL","LECTURA"],
    ["Splitwise","Alta","OCR · Pro","Saldo y pagos","No como eje","Directa y madura"],
    ["Tricount","Alta","Foto adjunta","Solicitud de pago","No como eje","Gratis y sin límite diario"],
    ["Settle Up","Alta","Almacenamiento","Liquidación","No como eje","Rápida y flexible"],
    ["WhatsApp + calculadora + Yape/Plin","Manual","Foto en chat","Mensajes","Informal","Alternativa indirecta"],
    ["No registrar","Nula","No","Memoria","No","No consumo"],
  ]}); styleTable(table,C.navy,11.5); table.rows[0].height=50; for(let r=1;r<6;r++)table.rows[r].height=80;
  rect(slide,64,606,1152,32,C.purplePale,C.purpleMid,1,10); text(slide,"Hipótesis diferencial: consumo individual + fecha prometida + cierre del pago.",84,611,1112,20,{fontSize:13.5,bold:true,color:C.purpleDark,align:"center",valign:"middle"});
  setNotes(slide,"Fuentes oficiales y reseñas públicas de Splitwise, Tricount y Settle Up consultadas el 15/10/2026. La práctica exige comparar al menos tres alternativas e incluir competencia indirecta y no consumo: MP_CD06_IS_2026_20-, pp. 34 y 39–40.");
}

// 11. Dossier y experimento
{
  const slide=presentation.slides.add(); addHeader(slide,11,"Dossier de decisión y mini experimento","Evidencia, hipótesis y próximo paso en una sola página.");
  const top=[{x:64,t:"SEGMENTO",b:"A: organiza salidas, paga primero y cobra después.",c:C.blue,p:C.bluePale},{x:352,t:"ENTREVISTA",b:"Guion de 25 min y simulación de práctica.",c:C.orange,p:C.orangePale},{x:640,t:"MERCADO",b:"Rapidez y flexibilidad; competencia madura.",c:C.purple,p:C.purplePale},{x:928,t:"DECISIÓN",b:"Validar si la fecha individual mejora el cobro.",c:C.teal,p:C.tealPale}];
  top.forEach(d=>panel(slide,d.x,140,264,134,d.t,d.b,d.c,d.p,14.8));
  const table=slide.tables.add({rows:6,columns:2,left:64,top:308,width:1152,height:310,columnTracks:[{mode:"fr",value:1.4},{mode:"fr",value:6}],values:[
    ["MINI EXPERIMENTO","DECISIÓN DEL EQUIPO"],
    ["Hipótesis","Registrar una fecha por persona reduce el seguimiento manual del organizador."],
    ["Muestra","6 organizadores del segmento A en Trujillo."],
    ["Señal","Episodios recientes, herramientas usadas y pagos en fechas distintas."],
    ["Contraste","Participantes que resolvieron sin seguimiento o con una sola herramienta."],
    ["Criterio de avance","≥4 narran el problema y ≥3 gestionan fechas distintas; si no, ajustar el segmento."],
  ]}); styleTable(table,C.navy,13); table.rows[0].height=48; for(let r=1;r<6;r++)table.rows[r].height=52;
  setNotes(slide,"Formato del dossier y mini experimento solicitado en MP_CD06_IS_2026_20-, pp. 38–41.");
}

// 12. Exit ticket
{
  const slide=presentation.slides.add(); addHeader(slide,12,"Tres decisiones que podemos defender","Cierre del dossier de decisión del Job Segment.");
  const rows=[
    {q:"¿Qué patrón cambió o confirmó el Job Segment?",a:"Quien adelanta dinero concentra el cálculo y el seguimiento, especialmente cuando los pagos llegan en fechas distintas.",c:C.blue,p:C.bluePale},
    {q:"¿Qué repregunta descubrió el criterio de elección?",a:"“¿Qué pasó con el último pago?” revela cómo se verifica, recuerda y cierra realmente la deuda.",c:C.orange,p:C.orangePale},
    {q:"¿Qué evidencia podría contradecir la hipótesis?",a:"Que la mayoría resuelva todo en una sola herramienta, sin recordatorios ni pérdida relevante de tiempo o dinero.",c:C.teal,p:C.tealPale},
  ];
  rows.forEach((r,i)=>{const y=148+i*150;rect(slide,64,y,1152,122,r.p,r.c,1.1,18);badge(slide,String(i+1).padStart(2,"0"),88,y+34,46,r.c,C.white,13);text(slide,r.q,154,y+17,420,34,{fontSize:15,bold:true,color:r.c,valign:"middle"});text(slide,r.a,590,y+14,590,82,{fontSize:17.5,bold:true,color:C.navy,lineSpacing:1.08,valign:"middle"});});
  rect(slide,64,606,1152,34,C.navy,C.navy,0,10);text(slide,"Próximo paso: ejecutar seis entrevistas reales antes de afirmar que el segmento está validado.",84,611,1112,22,{fontSize:14,bold:true,color:C.white,align:"center",valign:"middle"});
  setNotes(slide,"Exit ticket solicitado en MP_CD06_IS_2026_20-, p. 42.");
}

const staging=path.join(TMP_DIR,".codex-finalizer"); await fs.mkdir(staging,{recursive:true});
const candidate=path.join(staging,"SplitSubs_CD06_solo_pedido_candidato.pptx");
await (await PresentationFile.exportPptx(presentation)).save(candidate);
const finalPath=path.join(OUTPUT_DIR,"SplitSubs - CD06 solo lo solicitado CON GRAFICO FINAL.pptx");
const requirements={explicitTotalSlideCount:12,requiredNativeTableOwnerSlides:[2,3,5,7,8,9,10,11],requiredNativeChartOwnerSlides:[]};
const result=await finalizePresentation({
  ...requirements, workspaceDir:path.resolve(OUTPUT_DIR,"..","..",".."), candidatePath:candidate, finalPath,
  pythonExecutable:RUNTIME_PYTHON,
  integrityValidatorPath:path.join(SKILL_DIR,"container_tools/inspect_presentation_package_integrity.py"),
  layoutValidatorPath:path.join(SKILL_DIR,"container_tools/inspect_presentation_layout_geometry.py"),
  layoutArgs:["--expected-slide-size-emu","12192000,6858000","--validate-bullet-geometry","--validate-heading-fit",...requirements.requiredNativeTableOwnerSlides.flatMap(n=>["--require-native-table-slide",String(n)])],
  requiredNativeTableOwnerSlides:requirements.requiredNativeTableOwnerSlides,
  fontPolicy:{basis:"design",families:[family,"Aptos"]},verifyArtifactToolImport:true,
  receiptPath:path.join(staging,"SplitSubs_CD06_solo_pedido.validation.json"),
});
const montage=await presentation.export({format:"webp",montage:true,scale:0.6});
await fs.writeFile(path.join(TMP_DIR,"montage.webp"),new Uint8Array(await montage.arrayBuffer()));
console.log(JSON.stringify({finalPath,family,result},null,2));
