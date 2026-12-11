import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Presentation, PresentationFile } from "@oai/artifact-tool";

const { SKILL_DIR, TMP_DIR, OUTPUT_DIR, RUNTIME_PYTHON } = process.env;
for (const [k,v] of Object.entries({SKILL_DIR,TMP_DIR,OUTPUT_DIR,RUNTIME_PYTHON})) if (!path.isAbsolute(v??"")) throw new Error(`${k} debe ser absoluto`);
const { resolvePresentationFont, finalizePresentation } = await import(pathToFileURL(path.join(SKILL_DIR,"container_tools/artifact_tool_utils.mjs")).href);
await fs.mkdir(TMP_DIR,{recursive:true}); await fs.mkdir(OUTPUT_DIR,{recursive:true}); await fs.mkdir(path.join(TMP_DIR,"previews"),{recursive:true});
const family=resolvePresentationFont();
const p=Presentation.create({slideSize:{width:1280,height:720}});
const C={bg:"#FBFAF7",white:"#FFFFFF",navy:"#0C416A",text:"#203943",muted:"#61717A",light:"#819099",border:"#D8E3E8",purple:"#6558E8",purpleDark:"#4F43C9",purplePale:"#F0EEFF",purpleMid:"#DDD8FF",orange:"#F96B42",orangePale:"#FFF0EA",blue:"#2E8EB6",bluePale:"#EAF4F9",teal:"#008E78",tealPale:"#E7F6F2",gold:"#C98600",goldPale:"#FFF3D6",red:"#C64C4C",redPale:"#FFF0F0",green:"#2E8B61",greenPale:"#EAF7F0"};
const iconPath="C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX\\SplitSubs\\Entregables\\CD04\\assets\\splitsubs-icon.png";
const ib=await fs.readFile(iconPath); const icon=ib.buffer.slice(ib.byteOffset,ib.byteOffset+ib.byteLength);
function sh(s,g,x,y,w,h,fill="none",lineFill="none",lineWidth=0,r=0){return s.shapes.add({geometry:g,position:{left:x,top:y,width:w,height:h},fill,line:{style:"solid",fill:lineFill,width:lineWidth},...(r?{borderRadius:r}:{})});}
function rect(s,x,y,w,h,fill,lineFill=C.border,lineWidth=1,r=16){return sh(s,"roundRect",x,y,w,h,fill,lineFill,lineWidth,r);}
function tx(s,v,x,y,w,h,o={}){const z=sh(s,"textbox",x,y,w,h,o.fill??"none",o.lineFill??"none",o.lineWidth??0,o.radius??0);z.text=v;z.text.style={typeface:family,fontSize:o.fontSize??18,bold:o.bold??false,italic:o.italic??false,color:o.color??C.text,alignment:o.align??"left",verticalAlignment:o.valign??"top",autoFit:o.autoFit??"shrinkText",wrap:"square",lineSpacing:o.lineSpacing??1.06,insets:o.insets??{top:2,right:2,bottom:2,left:2}};return z;}
function ln(s,x,y,w,h=0,color=C.border,width=1){return sh(s,"line",x,y,w,h,"none",color,width);}
function badge(s,label,x,y,size,fill,color=C.white,fs=14){sh(s,"ellipse",x,y,size,size,fill,fill,0);tx(s,label,x,y+1,size,size-2,{fontSize:fs,bold:true,color,align:"center",valign:"middle",insets:{top:0,right:0,bottom:0,left:0}});}
function pill(s,label,x,y,w,fill,color,border=fill,fs=11){rect(s,x,y,w,30,fill,border,1,15);tx(s,label,x+7,y+4,w-14,22,{fontSize:fs,bold:true,color,align:"center",valign:"middle",insets:{top:0,right:0,bottom:0,left:0}});}
function brand(s){tx(s,"SplitSubs",1060,38,120,28,{fontSize:18,bold:true,color:C.purple,align:"right",valign:"middle"});s.images.add({blob:icon,contentType:"image/png",alt:"Ícono de SplitSubs",fit:"contain",position:{left:1190,top:31,width:39,height:39},geometry:"roundRect",borderRadius:9});}
function footer(s,n){ln(s,64,672,1152,0,C.border,1);tx(s,"SplitSubs · Práctica 05 · Customer Development",64,680,480,18,{fontSize:10,color:C.light,valign:"middle"});tx(s,String(n).padStart(2,"0"),1172,680,44,18,{fontSize:10,bold:true,color:C.light,align:"right",valign:"middle"});}
function header(s,n,title,subtitle=""){s.background.fill=C.bg;tx(s,title,64,38,940,48,{fontSize:33,bold:true,color:C.navy,valign:"middle",autoFit:"none"});if(subtitle)tx(s,subtitle,66,88,1000,26,{fontSize:15,color:C.muted,valign:"middle"});brand(s);footer(s,n);}
function notes(s,v){s.speakerNotes.textFrame.setText(v);s.speakerNotes.setVisible(true);}
function panel(s,x,y,w,h,title,body,accent=C.purple,fill=C.white,fs=16){rect(s,x,y,w,h,fill,C.border,1,18);sh(s,"rect",x,y,7,h,accent,accent,0);tx(s,title,x+22,y+16,w-44,24,{fontSize:14,bold:true,color:accent,valign:"middle"});tx(s,body,x+22,y+50,w-44,h-64,{fontSize:fs,color:C.text,lineSpacing:1.09});}
function styleTable(t,head=C.navy,fs=12.5){t.borders.assign({style:"solid",fill:C.border,width:1});for(let c=0;c<t.columns.length;c++){const x=t.getCell(0,c);x.fill=head;x.text.style={typeface:family,fontSize:12.5,bold:true,color:C.white,alignment:"center",verticalAlignment:"middle",autoFit:"shrinkText"};}for(let r=1;r<t.rows.length;r++)for(let c=0;c<t.columns.length;c++){const x=t.getCell(r,c);x.fill=r%2?C.white:"#F4F7F8";x.text.style={typeface:family,fontSize:fs,bold:c===0,color:C.text,alignment:"left",verticalAlignment:"middle",autoFit:"shrinkText"};}}

// 1 · Carátula
{
 const s=p.slides.add();s.background.fill=C.bg;pill(s,"PRÁCTICA 05 · CUSTOMER DEVELOPMENT",72,62,286,C.purplePale,C.purpleDark,C.purpleMid,11);
 tx(s,"De la hipótesis\na la evidencia",72,132,720,138,{fontSize:50,bold:true,color:C.navy,lineSpacing:.96,autoFit:"none"});tx(s,"Customer Forces · Madlib · Entrevista · Triangulación",74,292,720,38,{fontSize:21,color:C.muted});
 pill(s,"INTEGRANTES",72,376,126,C.bluePale,C.blue,C.blue,10.5);["Jhonny Angeles Perez","Renato Ballesteros Reyes","Jesus Lazaro Velasquez","Marielsys Martino Lopez"].forEach((m,i)=>{const x=72+(i%2)*340,y=416+Math.floor(i/2)*38;badge(s,"",x,y+4,12,C.purple,C.purple,8);tx(s,m,x+22,y,306,25,{fontSize:13.5,bold:true,color:C.navy,valign:"middle"});});
 rect(s,72,510,690,76,C.white,C.border,1,18);sh(s,"rect",72,510,10,76,C.purple,C.purple,0);tx(s,"Cada persona, su monto y su fecha.",104,528,620,34,{fontSize:23,bold:true,color:C.purpleDark,valign:"middle"});
 rect(s,850,48,362,608,C.purplePale,C.purpleMid,1,30);s.images.add({blob:icon,contentType:"image/png",alt:"Ícono de SplitSubs",fit:"contain",position:{left:928,top:108,width:206,height:206},geometry:"roundRect",borderRadius:34});
 const a=[{l:"1",t:"CANVAS",c:C.orange},{l:"2",t:"MADLIB",c:C.blue},{l:"3",t:"SIMULACIÓN",c:C.purple},{l:"4",t:"TRIANGULACIÓN",c:C.teal}];a.forEach((d,i)=>{const y=382+i*56;badge(s,d.l,914,y,34,d.c,C.white,13);tx(s,d.t,966,y+3,180,26,{fontSize:14.5,bold:true,color:C.navy,valign:"middle"});});footer(s,1);notes(s,"Entregable solicitado: 1 Canvas + 1 guion + 1 ficha de entrevista + 1 matriz de triangulación. Fuente: MP_CD05_IS_2026_20-, p. 3.");
}

// 2 · Ruta y honestidad
{
 const s=p.slides.add();header(s,2,"Los cuatro artefactos están conectados","La trazabilidad va de hipótesis a pregunta, observación y siguiente decisión.");
 const cards=[{x:64,n:"01",t:"CUSTOMER FORCES",b:"Situación, alternativa actual y cuatro fuerzas.",c:C.orange,p:C.orangePale},{x:352,n:"02",t:"MADLIB + GUIÓN",b:"Historia hipotética y preguntas retrospectivas.",c:C.blue,p:C.bluePale},{x:640,n:"03",t:"SIMULACIÓN",b:"Observación, feedback y ajuste del guion.",c:C.purple,p:C.purplePale},{x:928,n:"04",t:"TRIANGULACIÓN",b:"Foros, Trends, límites y decisión.",c:C.teal,p:C.tealPale}];
 cards.forEach(d=>{rect(s,d.x,152,264,246,d.p,d.c,1,20);badge(s,d.n,d.x+24,176,44,d.c,C.white,13);tx(s,d.t,d.x+24,240,216,42,{fontSize:16,bold:true,color:d.c});tx(s,d.b,d.x+24,298,216,72,{fontSize:15,color:C.text,lineSpacing:1.12});});
 ln(s,196,430,884,0,C.border,2);cards.forEach(d=>badge(s,"",d.x+126,420,20,d.c,d.c,8));
 rect(s,64,472,1152,128,C.white,C.border,1,18);pill(s,"CRITERIO TRANSVERSAL",88,494,190,C.goldPale,C.gold,C.gold,10.5);tx(s,"En este documento, H = hipótesis; S = simulación; E = evidencia secundaria. Nada se presenta como entrevista real.",88,540,1080,34,{fontSize:20,bold:true,color:C.navy,align:"center",valign:"middle"});notes(s,"Los cuatro productos y el criterio transversal corresponden a MP_CD05_IS_2026_20-, p. 45.");
}

// 3 · Canvas
{
 const s=p.slides.add();header(s,3,"Customer Forces Canvas de SplitSubs","H = hipótesis por validar con organizadores de salidas en Trujillo.");
 rect(s,64,130,1152,62,C.white,C.border,1,14);tx(s,"SITUACIÓN / JOB",88,146,150,18,{fontSize:11,bold:true,color:C.orange});tx(s,"Después de pagar una salida grupal, calcular y cobrar lo justo cuando cada persona consume y paga en fechas distintas.",246,141,610,32,{fontSize:15.5,bold:true,color:C.navy,valign:"middle"});tx(s,"ALTERNATIVA ACTUAL",884,146,150,18,{fontSize:11,bold:true,color:C.blue});tx(s,"WhatsApp + calculadora + Yape/Plin",1032,141,160,32,{fontSize:13.5,bold:true,color:C.navy,valign:"middle",align:"right"});
 panel(s,64,218,552,170,"PUSH · Qué no funciona","H: El organizador pierde tiempo calculando, persiguiendo pagos y revisando el chat para saber quién falta.",C.orange,C.orangePale,18);
 panel(s,664,218,552,170,"PULL · Qué atrae","H: Quiere fotografiar la boleta, asignar consumos y ver monto, fecha y estado por persona.",C.teal,C.tealPale,18);
 panel(s,64,414,552,170,"HABIT · Qué retiene","H: Todos ya usan WhatsApp y Yape/Plin; para una salida ocasional parecen suficientes.",C.blue,C.bluePale,18);
 panel(s,664,414,552,170,"ANXIETY · Qué preocupa","H: Teme errores del escaneo, reparto injusto, otra app por aprender o que sus amigos no la usen.",C.red,C.redPale,18);
 tx(s,"Preguntas críticas: “¿Qué pasó con el último pago?” · “¿Qué te haría no cambiar de WhatsApp y calculadora?”",64,610,1152,30,{fontSize:15,bold:true,color:C.navy,align:"center"});notes(s,"Plantilla y reglas del Customer Forces Canvas: MP_CD05_IS_2026_20-, pp. 8–18; MT_CD05_IS_2026_20-. Contenido de SplitSubs: hipótesis internas, aún no validación.");
}

// 4 · Madlib
{
 const s=p.slides.add();header(s,4,"Madlib de Job History","Reconstrucción hipotética para descubrir vacíos; no se lee como formulario.");
 const vals=[["01 · CONTEXTO","Al finalizar una cena con cinco amigos…"],["02 · TRIGGER","…pagué toda la cuenta y dos personas dijeron que pagarían después."],["03 · ALTERNATIVAS","Antes lo resolvía con calculadora, foto de la boleta y mensajes."],["04 · BÚSQUEDA","Comparé dividir por igual, calcular por plato y usar una app."],["05 · DECISIÓN","Elegí calcular manualmente porque todos ya estaban en el chat."],["06 · RESULTADO","Recibí cuatro pagos; uno quedó pendiente y tuve que recordarlo."]];
 const t=s.tables.add({rows:7,columns:2,left:64,top:142,width:1152,height:442,columnTracks:[{mode:"fr",value:1.7},{mode:"fr",value:6}],values:[["CAMPO","HISTORIA HIPOTÉTICA"],...vals]});styleTable(t,C.navy,15);t.rows[0].height=48;for(let r=1;r<7;r++)t.rows[r].height=65;
 rect(s,64,606,1152,34,C.goldPale,C.gold,1,10);tx(s,"Uso correcto: entrevistar sobre un episodio real y sustituir esta historia por hechos del participante.",84,611,1112,20,{fontSize:13.5,bold:true,color:C.navy,align:"center",valign:"middle"});notes(s,"Estructura de seis campos: contexto, trigger, alternativas, búsqueda, decisión y resultado. Fuente: MP_CD05_IS_2026_20-, p. 21.");
}

// 5 · Guion
{
 const s=p.slides.add();header(s,5,"Guion neutral de entrevista exploratoria","Diez preguntas abiertas, ordenadas desde el episodio hasta el resultado.");
 const qs=["¿Cuándo fue la última vez que pagaste por varias personas?","¿Qué querías resolver al recibir la boleta?","¿Cómo dividieron la cuenta y quién decidió el criterio?","¿Qué herramienta usaste primero y por qué?","¿Cuándo notaste que algo no estaba funcionando?","¿Qué otras opciones intentaste o consideraste?","¿Qué te hizo buscar una alternativa en serio?","¿Qué te atraía y qué te preocupaba de cambiar?","¿Qué ocurrió para que decidieras cómo cobrar?","¿Cómo cerraste el último pago y qué conservaste de antes?"];
 const rows=[["#","PREGUNTA ABIERTA"],...qs.map((q,i)=>[String(i+1),q])];const t=s.tables.add({rows:11,columns:2,left:64,top:136,width:760,height:476,columnTracks:[{mode:"fr",value:.65},{mode:"fr",value:7}],values:rows});styleTable(t,C.navy,12.8);t.rows[0].height=40;for(let r=1;r<11;r++)t.rows[r].height=43;
 rect(s,854,136,362,476,C.white,C.border,1,18);tx(s,"3 REPREGUNTAS",880,162,210,20,{fontSize:12,bold:true,color:C.purple});const ps=["¿Qué pasó después?","¿Puedes mostrarme cómo lo registraste?","¿Qué te hizo dudar?"];ps.forEach((q,i)=>{badge(s,String(i+1),882,210+i*88,36,[C.blue,C.orange,C.teal][i],C.white,12);tx(s,q,932,207+i*88,246,48,{fontSize:16.5,bold:true,color:C.navy,valign:"middle"});});tx(s,"Protocolo de 20 min",880,490,280,22,{fontSize:12,bold:true,color:C.orange});tx(s,"2 apertura · 4 episodio · 6 cronología · 5 fuerzas · 3 cierre",880,524,280,62,{fontSize:15,color:C.text,lineSpacing:1.12});notes(s,"Preguntas inspiradas en MP_CD05_IS_2026_20-, pp. 23–25 y protocolo de p. 29. Se evita vender SplitSubs o preguntar por intención futura.");
}

// 6 · Simulación
{
 const s=p.slides.add();header(s,6,"Ficha de entrevista simulada","S = ejercicio de técnica. No valida el problema ni representa a un cliente real.");
 rect(s,64,140,488,448,C.orangePale,C.orange,1,18);pill(s,"PERFIL FICTICIO",88,164,144,C.white,C.orange,C.orange,10.5);tx(s,"Organizadora de una cena universitaria. Pagó S/ 180 por cinco personas; hubo cuatro platos y una jarra compartida. Dos pagaron al instante, dos después y una persona olvidó.",88,214,416,128,{fontSize:19,bold:true,color:C.navy,lineSpacing:1.11});tx(s,"Registro simulado",88,372,180,20,{fontSize:11,bold:true,color:C.muted});tx(s,"“Quiero saber quién falta sin volver al chat”.\n\nHecho simulado: usó calculadora, WhatsApp y Yape.\n\nCriterio: reparto claro y seguimiento rápido.",88,406,416,152,{fontSize:15.5,color:C.text,lineSpacing:1.12});
 const t=s.tables.add({rows:7,columns:3,left:584,top:140,width:632,height:448,columnTracks:[{mode:"fr",value:4},{mode:"fr",value:1},{mode:"fr",value:1}],values:[["CRITERIO","R1","R2"],["Episodio concreto","1","2"],["Preguntas abiertas","1","2"],["Línea de decisión","1","2"],["Cuatro fuerzas","0","1"],["Hechos, no interpretación","1","2"],["PUNTAJE / 10","4","9"]]});styleTable(t,C.navy,13);t.rows[0].height=48;for(let r=1;r<7;r++)t.rows[r].height=64;
 rect(s,64,610,1152,32,C.bluePale,C.blue,1,10);tx(s,"Ajuste: preguntar primero por el último episodio y explorar Anxiety/Habit antes de mencionar funciones.",84,615,1112,20,{fontSize:13.2,bold:true,color:C.navy,align:"center",valign:"middle"});notes(s,"Simulación y feedback según MP_CD05_IS_2026_20-, pp. 30–34. Escenario y puntuaciones son simulados.");
}

// 7 · Observación y debrief
{
 const s=p.slides.add();header(s,7,"Observación, feedback y ajuste registrado","La ficha evalúa la conversación, no la simpatía ni la idea de negocio.");
 const t=s.tables.add({rows:6,columns:3,left:64,top:142,width:700,height:410,columnTracks:[{mode:"fr",value:2.5},{mode:"fr",value:4.2},{mode:"fr",value:1}],values:[["CRITERIO","OBSERVABLE","0–2"],["Episodio concreto","Momento, personas y situación","2"],["Preguntas abiertas","Sin sugerir funciones ni futuro","2"],["Línea de decisión","Detonante, alternativas y elección","2"],["Cuatro fuerzas","Push, Pull, Habit y Anxiety","1"],["Evidencia","Frases/acciones, no interpretación","2"]]});styleTable(t,C.navy,13.2);t.rows[0].height=48;for(let r=1;r<6;r++)t.rows[r].height=72;
 panel(s,798,142,418,118,"HECHO","Se mencionó SplitSubs antes de entender por qué la persona siguió usando el chat.",C.orange,C.orangePale,15);
 panel(s,798,278,418,118,"EFECTO","La respuesta se desplazó hacia opiniones sobre funciones y no hacia la historia real.",C.blue,C.bluePale,15);
 panel(s,798,414,418,138,"AJUSTE","Reformular: “¿Qué te gustaba conservar de WhatsApp?” y “¿Qué te preocupaba de cambiar?”.",C.teal,C.tealPale,15);
 rect(s,64,584,1152,58,C.purplePale,C.purpleMid,1,14);tx(s,"Resultado de práctica: 9/10. Siguiente entrevista: profundizar Habit y Anxiety sin presentar la solución.",88,598,1104,30,{fontSize:16,bold:true,color:C.purpleDark,align:"center",valign:"middle"});notes(s,"Ficha de observación: MP_CD05_IS_2026_20-, p. 33. Debrief hechos → efectos → ajuste: p. 34. Resultado simulado.");
}

// 8 · Huellas digitales
{
 const s=p.slides.add();header(s,8,"Huellas digitales: qué observamos y qué no","E = evidencia secundaria pública; complementa entrevistas, no las reemplaza.");
 const t=s.tables.add({rows:4,columns:4,left:64,top:142,width:1152,height:330,columnTracks:[{mode:"fr",value:1.5},{mode:"fr",value:3.7},{mode:"fr",value:2.4},{mode:"fr",value:2.3}],values:[["FUENTE","SEÑAL OBSERVADA","LÍMITE","LECTURA"],["Foro público · Reddit","En una conversación sobre salidas, se menciona que una persona paga todo y luego es difícil cobrar.","Relato público aislado; país/segmento no confirmado.","Compatible con Push; no prueba frecuencia local."],["Foro público · r/PERU","Se describe que al comer con amigos una persona paga y las demás transfieren por Yape.","Describe pago, no seguimiento ni deuda tardía.","Confirma alternativa actual, no el dolor."],["Google Trends · protocolo","Comparar “dividir gastos” y “gastos compartidos”; Perú, 5 años, web.","Sin captura verificable incluida: estado no concluyente.","Registrar parámetros y repetir antes de decidir."]]});styleTable(t,C.navy,12.2);t.rows[0].height=48;for(let r=1;r<4;r++)t.rows[r].height=94;
 rect(s,64,500,1152,118,C.white,C.border,1,16);tx(s,"ENLACES DE TRAZABILIDAD",88,520,200,18,{fontSize:11,bold:true,color:C.purple});tx(s,"reddit.com/r/finanzas/comments/1v7c1id/  ·  reddit.com/r/PERU/comments/15sy90q/\ntrends.google.com/trends/explore  ·  support.google.com/trends/answer/4359550",88,552,1080,44,{fontSize:14,bold:true,color:C.navy,align:"center",valign:"middle"});notes(s,"Foros públicos consultados: https://www.reddit.com/r/finanzas/comments/1v7c1id/ y https://www.reddit.com/r/PERU/comments/15sy90q/ . Protocolo y límites de Google Trends: MP_CD05_IS_2026_20-, pp. 38–41; https://support.google.com/trends/answer/4359550?hl=es . Consulta: 16/10/2026.");
}

// 9 · Matriz
{
 const s=p.slides.add();header(s,9,"Matriz de triangulación","Contraste honesto: evidencia disponible, límites y próxima pregunta.");
 const t=s.tables.add({rows:5,columns:5,left:48,top:136,width:1184,height:430,columnTracks:[{mode:"fr",value:2.2},{mode:"fr",value:2.4},{mode:"fr",value:1.8},{mode:"fr",value:2.2},{mode:"fr",value:1.9}],values:[["HIPÓTESIS","SIMULACIÓN","TRENDS","FOROS","ESTADO / DECISIÓN"],["El cobro posterior genera fricción","S: aparece seguimiento manual.","Sin resultado verificable.","E: un relato menciona dificultad para cobrar después.","Indagar frecuencia e impacto."],["Yape/WhatsApp dominan el flujo","S: se usan juntos.","No mide adopción.","E: se describe el pago grupal por Yape.","Confirmar alternativa actual."],["La fecha individual aporta valor","S: ayuda a recordar quién falta.","No observable.","Sin señal directa.","Hipótesis crítica prioritaria."],["El escaneo reduce esfuerzo","S: expectativa positiva.","No mide uso.","Sin señal directa.","Probar precisión y confianza."]]});styleTable(t,C.navy,11.4);t.rows[0].height=50;for(let r=1;r<5;r++)t.rows[r].height=92;
 rect(s,64,594,1152,40,C.goldPale,C.gold,1,12);tx(s,"Conclusión: hay indicios compatibles, pero todavía no existe validación local del problema ni del pago Premium.",84,603,1112,22,{fontSize:14,bold:true,color:C.navy,align:"center",valign:"middle"});notes(s,"Matriz basada en el formato de MP_CD05_IS_2026_20-, pp. 37, 42–45. S = simulación; E = evidencia secundaria pública. No hay entrevistas reales aún.");
}

// 10 · Decisión
{
 const s=p.slides.add();header(s,10,"Decisión y siguiente prueba","La evidencia disponible decide qué investigar; no autoriza afirmar que la idea está validada.");
 panel(s,64,146,356,190,"MANTENER","El segmento inicial: organizadores de salidas que pagan primero y cobran después.",C.blue,C.bluePale,17);
 panel(s,462,146,356,190,"PRIORIZAR","La combinación de pago tardío + fecha individual como hipótesis crítica.",C.orange,C.orangePale,17);
 panel(s,860,146,356,190,"NO AFIRMAR","Que existe demanda suficiente, que el OCR resuelve el problema o que pagarán Premium.",C.red,C.redPale,17);
 rect(s,64,374,1152,176,C.white,C.border,1,18);pill(s,"PRÓXIMO PASO",88,394,140,C.tealPale,C.teal,C.teal,10.5);tx(s,"Realizar 6 entrevistas retrospectivas a organizadores de salidas en Trujillo.",88,434,900,58,{fontSize:21,bold:true,color:C.navy,lineSpacing:1.0});tx(s,"CRITERIO DE AVANCE",88,508,140,18,{fontSize:10,bold:true,color:C.purple});tx(s,"≥4 narran cobro posterior con esfuerzo y ≥3 gestionan fechas distintas. Si no ocurre, reformular el segmento o el problema.",240,500,900,40,{fontSize:14.5,bold:true,color:C.purpleDark,valign:"middle"});
 rect(s,64,582,1152,58,C.navy,C.navy,0,14);tx(s,"Observar → preguntar → contrastar. La mejor idea puede cambiar; la evidencia debe quedar.",84,596,1112,30,{fontSize:17,bold:true,color:C.white,align:"center",valign:"middle"});notes(s,"Decisión de investigación basada en MP_CD05_IS_2026_20-, pp. 44–48. Los criterios numéricos son una regla interna de avance, no una conclusión de mercado.");
}

const staging=path.join(TMP_DIR,".codex-finalizer");await fs.mkdir(staging,{recursive:true});const candidate=path.join(staging,"SplitSubs_CD05_candidato.pptx");await(await PresentationFile.exportPptx(p)).save(candidate);
const finalPath=path.join(OUTPUT_DIR,"SplitSubs - CD05 Semana 5 FINAL EDITABLE.pptx");
const req={explicitTotalSlideCount:10,requiredNativeTableOwnerSlides:[4,5,6,7,8,9],requiredNativeChartOwnerSlides:[]};
const result=await finalizePresentation({...req,workspaceDir:path.resolve(OUTPUT_DIR,"..","..",".."),candidatePath:candidate,finalPath,pythonExecutable:RUNTIME_PYTHON,integrityValidatorPath:path.join(SKILL_DIR,"container_tools/inspect_presentation_package_integrity.py"),layoutValidatorPath:path.join(SKILL_DIR,"container_tools/inspect_presentation_layout_geometry.py"),layoutArgs:["--expected-slide-size-emu","12192000,6858000","--validate-bullet-geometry","--validate-heading-fit",...req.requiredNativeTableOwnerSlides.flatMap(n=>["--require-native-table-slide",String(n)])],requiredNativeTableOwnerSlides:req.requiredNativeTableOwnerSlides,fontPolicy:{basis:"design",families:[family,"Aptos"]},verifyArtifactToolImport:true,receiptPath:path.join(staging,"SplitSubs_CD05_editable.validation.json")});
for(const [i,s] of p.slides.items.entries()){const png=await p.export({slide:s,format:"png",scale:1});await fs.writeFile(path.join(TMP_DIR,"previews",`slide-${String(i+1).padStart(2,"0")}.png`),new Uint8Array(await png.arrayBuffer()));}
const montage=await p.export({format:"webp",montage:true,scale:.55});await fs.writeFile(path.join(TMP_DIR,"montage.webp"),new Uint8Array(await montage.arrayBuffer()));
console.log(JSON.stringify({finalPath,family,result},null,2));
