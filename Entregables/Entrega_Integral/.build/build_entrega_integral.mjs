import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Presentation, PresentationFile } from "@oai/artifact-tool";

const {SKILL_DIR,TMP_DIR,OUTPUT_DIR,RUNTIME_PYTHON}=process.env;
for(const [k,v] of Object.entries({SKILL_DIR,TMP_DIR,OUTPUT_DIR,RUNTIME_PYTHON})) if(!path.isAbsolute(v??"")) throw new Error(`${k} debe ser absoluto`);
const {resolvePresentationFont,finalizePresentation,applyPresentationChartFont}=await import(pathToFileURL(path.join(SKILL_DIR,"container_tools/artifact_tool_utils.mjs")).href);
await fs.mkdir(TMP_DIR,{recursive:true});await fs.mkdir(OUTPUT_DIR,{recursive:true});await fs.mkdir(path.join(TMP_DIR,"previews"),{recursive:true});
const family=resolvePresentationFont();
const deck=Presentation.create({slideSize:{width:1280,height:720}});
const C={bg:"#FBFAF7",white:"#FFFFFF",navy:"#0B3F67",text:"#203943",muted:"#60717A",light:"#87949A",border:"#D9E4E8",purple:"#6558E8",purpleD:"#4F43C9",purpleP:"#F0EEFF",orange:"#F76B43",orangeP:"#FFF0EA",blue:"#2E8EB6",blueP:"#EAF4F9",teal:"#008F79",tealP:"#E7F6F2",gold:"#C98700",goldP:"#FFF3D6",red:"#C64C4C",redP:"#FFF0F0",green:"#2E8B61",greenP:"#EAF7F0"};
const logoPath="C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX\\SplitSubs\\Entregables\\CD04\\assets\\splitsubs-icon.png";
const lb=await fs.readFile(logoPath);const logo=lb.buffer.slice(lb.byteOffset,lb.byteOffset+lb.byteLength);
const trendsExpensePath=path.join(TMP_DIR,"google-trends-captura-real.png");
const trendsSubsPath=path.join(TMP_DIR,"google-trends-suscripciones.png");
const teb=await fs.readFile(trendsExpensePath);const trendsExpense=teb.buffer.slice(teb.byteOffset,teb.byteOffset+teb.byteLength);
const tsb=await fs.readFile(trendsSubsPath);const trendsSubs=tsb.buffer.slice(tsb.byteOffset,tsb.byteOffset+tsb.byteLength);
const leanCorrectedPath="C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX\\SplitSubs\\Entregables\\Entrega_Integral\\.build\\assets\\lean-canvas-corregido.png";
const lcb=await fs.readFile(leanCorrectedPath);const leanCorrected=lcb.buffer.slice(lcb.byteOffset,lcb.byteOffset+lcb.byteLength);
function sh(s,g,x,y,w,h,fill="none",lineFill="none",lineWidth=0,r=0){return s.shapes.add({geometry:g,position:{left:x,top:y,width:w,height:h},fill,line:{style:"solid",fill:lineFill,width:lineWidth},...(r?{borderRadius:r}:{})});}
function rect(s,x,y,w,h,fill,lineFill=C.border,lineWidth=1,r=16){return sh(s,"roundRect",x,y,w,h,fill,lineFill,lineWidth,r);}
function tx(s,v,x,y,w,h,o={}){const z=sh(s,"textbox",x,y,w,h,o.fill??"none",o.lineFill??"none",o.lineWidth??0,o.radius??0);z.text=v;z.text.style={typeface:family,fontSize:o.fontSize??18,bold:o.bold??false,italic:o.italic??false,color:o.color??C.text,alignment:o.align??"left",verticalAlignment:o.valign??"top",autoFit:o.autoFit??"shrinkText",wrap:"square",lineSpacing:o.lineSpacing??1.05,insets:o.insets??{top:2,right:2,bottom:2,left:2}};return z;}
function line(s,x,y,w,h=0,color=C.border,width=1){return sh(s,"line",x,y,w,h,"none",color,width);}
function badge(s,label,x,y,size,fill,color=C.white,fs=15){sh(s,"ellipse",x,y,size,size,fill,fill,0);tx(s,label,x,y+1,size,size-2,{fontSize:fs,bold:true,color,align:"center",valign:"middle",insets:{top:0,right:0,bottom:0,left:0}});}
function pill(s,label,x,y,w,fill,color,border=fill,fs=11){rect(s,x,y,w,30,fill,border,1,15);tx(s,label,x+7,y+4,w-14,22,{fontSize:fs,bold:true,color,align:"center",valign:"middle",insets:{top:0,right:0,bottom:0,left:0}});}
function addLogo(s){tx(s,"SplitSubs",1058,36,122,28,{fontSize:18,bold:true,color:C.purple,align:"right",valign:"middle"});s.images.add({blob:logo,contentType:"image/png",alt:"Logo de SplitSubs",fit:"contain",position:{left:1190,top:29,width:40,height:40},geometry:"roundRect",borderRadius:9});}
function footer(s,n,src=""){line(s,64,674,1152,0,C.border,1);tx(s,src||"Customer Development · SplitSubs",64,682,930,16,{fontSize:9,color:C.light});tx(s,String(n).padStart(2,"0"),1170,682,46,16,{fontSize:9,bold:true,color:C.light,align:"right"});}
function header(s,n,title,subtitle="",src=""){s.background.fill=C.bg;tx(s,title,64,36,970,48,{fontSize:34,bold:true,color:C.navy,valign:"middle",autoFit:"none"});if(subtitle)tx(s,subtitle,66,88,1050,26,{fontSize:15.5,color:C.muted,valign:"middle"});addLogo(s);footer(s,n,src);}
function panel(s,x,y,w,h,title,body,accent=C.purple,fill=C.white,fs=17){rect(s,x,y,w,h,fill,C.border,1,18);sh(s,"rect",x,y,7,h,accent,accent,0);tx(s,title,x+22,y+16,w-44,24,{fontSize:14,bold:true,color:accent});tx(s,body,x+22,y+50,w-44,h-64,{fontSize:fs,color:C.text,lineSpacing:1.09});}
function notes(s,v){s.speakerNotes.textFrame.setText(v);s.speakerNotes.setVisible(true);}
function styleTable(t,head=C.navy,fs=13){t.borders.assign({style:"solid",fill:C.border,width:1});for(let c=0;c<t.columns.length;c++){const x=t.getCell(0,c);x.fill=head;x.text.style={typeface:family,fontSize:12.5,bold:true,color:C.white,alignment:"center",verticalAlignment:"middle",autoFit:"shrinkText"};}for(let r=1;r<t.rows.length;r++)for(let c=0;c<t.columns.length;c++){const x=t.getCell(r,c);x.fill=r%2?C.white:"#F4F7F8";x.text.style={typeface:family,fontSize:fs,bold:c===0,color:C.text,alignment:"left",verticalAlignment:"middle",autoFit:"shrinkText"};}}

// 1 Carátula
{
 const s=deck.slides.add();s.background.fill=C.bg;pill(s,"CUSTOMER DEVELOPMENT · ISIA-113",72,62,260,C.purpleP,C.purpleD,"#DDD8FF",11);
 tx(s,"SplitSubs",72,138,650,70,{fontSize:56,bold:true,color:C.navy,autoFit:"none"});tx(s,"Sustento del problema del cliente",74,224,650,40,{fontSize:26,color:C.muted});
 tx(s,"De la oportunidad inicial al diseño de exploración cualitativa con Jobs-to-be-Done",74,298,650,76,{fontSize:22,bold:true,color:C.text,lineSpacing:1.1});
 rect(s,72,424,650,104,C.white,C.border,1,18);sh(s,"rect",72,424,9,104,C.purple,C.purple,0);tx(s,"MTP",102,444,64,20,{fontSize:12,bold:true,color:C.purple});tx(s,"Eliminar la fricción y los conflictos de los gastos compartidos en Trujillo, Perú.",102,474,590,38,{fontSize:20,bold:true,color:C.purpleD});
 rect(s,832,52,380,604,C.purpleP,"#DDD8FF",1,30);s.images.add({blob:logo,contentType:"image/png",alt:"Logo de SplitSubs",fit:"contain",position:{left:912,top:116,width:220,height:220},geometry:"roundRect",borderRadius:38});tx(s,"GASTOS COMPARTIDOS",900,362,244,24,{fontSize:13,bold:true,color:C.purpleD,align:"center"});tx(s,"Cada persona,\nsu monto y su fecha",884,422,276,100,{fontSize:28,bold:true,color:C.navy,align:"center",valign:"middle",lineSpacing:1.0});footer(s,1,"Curso Customer Development · UPAO");notes(s,"Contenido requerido por el documento de entrega compartido por el usuario.");
}

// 2 Oportunidad
{
 const s=deck.slides.add();header(s,3,"Origen de la oportunidad","La misma fricción aparece en gastos ocasionales y recurrentes.");
 tx(s,"Salidas y boletas",64,150,380,34,{fontSize:24,bold:true,color:C.orange});tx(s,"Una persona adelanta el dinero. El grupo divide consumos distintos con una foto, calculadora y chat. Los pagos llegan en fechas diferentes y el organizador debe recordar quién falta.",64,204,520,210,{fontSize:21,color:C.text,lineSpacing:1.12});
 tx(s,"Plataformas compartidas",676,150,380,34,{fontSize:24,bold:true,color:C.teal});tx(s,"Una persona paga Netflix, Spotify u otro servicio. Cada integrante tiene un monto y una fecha. El control se reparte entre WhatsApp, Excel, notas y transferencias.",676,204,520,180,{fontSize:21,color:C.text,lineSpacing:1.12});
 line(s,628,148,0,344,C.border,2);rect(s,64,506,1132,108,C.navy,C.navy,0,18);tx(s,"Oportunidad de SplitSubs",92,526,290,22,{fontSize:13,bold:true,color:C.white});tx(s,"Reunir salidas y suscripciones en un solo historial con monto, fecha y estado de pago por persona.",92,558,1068,34,{fontSize:21,bold:true,color:C.white,align:"center"});notes(s,"La oportunidad resume las dos líneas del Lean Canvas corregido: salidas y suscripciones compartidas.");
}

// 3 Roles
{
 const s=deck.slides.add();header(s,2,"Equipo y roles de Customer Development","Cada integrante asume un frente explícito de decisión.");
 const vals=[["INTEGRANTE","ROL","RESPONSABILIDAD"],["Marielsys Martino Lopez","Product / Business Lead","Viabilidad, monetización y coherencia del modelo."],["Jhonny Angeles Perez","Growth / Marketing Lead","Deseabilidad, reclutamiento y canales de adquisición."],["Renato Ballesteros Reyes","Tech / Data Lead","Arquitectura móvil, datos y factibilidad del MVP."],["Jesus Lazaro Velasquez","Tech / Data Lead","OCR de boletas, pruebas técnicas y calidad del dato."]];
 const t=s.tables.add({rows:5,columns:3,left:64,top:146,width:1152,height:420,columnTracks:[{mode:"fr",value:2.4},{mode:"fr",value:2.2},{mode:"fr",value:4.4}],values:vals});styleTable(t,C.navy,14);t.rows[0].height=54;for(let r=1;r<5;r++)t.rows[r].height=90;
 rect(s,64,594,1152,42,C.purpleP,"#DDD8FF",1,12);tx(s,"La dupla técnica separa arquitectura y reconocimiento de boletas para cubrir dos riesgos distintos del MVP.",84,603,1112,24,{fontSize:14.5,bold:true,color:C.purpleD,align:"center"});notes(s,"Roles establecidos a partir de la consigna del curso. La asignación interna puede ajustarse si el equipo acuerda otro reparto.");
}

// 4 Priorización
{
 const s=deck.slides.add();header(s,4,"Matriz de priorización de la oportunidad","Escala interna de 1 a 5. Los puntajes orientan la selección y todavía requieren validación externa.");
 const vals=[["IDEA EVALUADA","PROBLEMA AGUDO","MERCADO","FOUNDER FIT","TOTAL"],["SplitSubs: suscripciones + salidas + fecha individual","5","4","5","14"],["Divisor de boletas para restaurantes","4","4","4","12"],["Gestor exclusivo de suscripciones","3","4","4","11"],["Registro genérico de gastos personales","2","5","4","11"]];
 const t=s.tables.add({rows:5,columns:5,left:64,top:142,width:1152,height:390,columnTracks:[{mode:"fr",value:4.5},{mode:"fr",value:1.5},{mode:"fr",value:1.4},{mode:"fr",value:1.5},{mode:"fr",value:1}],values:vals});styleTable(t,C.navy,13.5);t.rows[0].height=56;for(let r=1;r<5;r++)t.rows[r].height=83;for(let c=0;c<5;c++)t.getCell(1,c).fill=C.purpleP;
 rect(s,64,558,1152,74,C.white,C.border,1,16);tx(s,"Selección",88,576,110,20,{fontSize:12,bold:true,color:C.orange});tx(s,"SplitSubs combina un dolor operativo recurrente con capacidades del equipo en desarrollo móvil, datos y automatización.",208,569,970,38,{fontSize:18,bold:true,color:C.navy,valign:"middle"});notes(s,"Puntajes cualitativos internos. No representan resultados de encuestas ni tamaño de mercado medido.");
}

// 5 Lean Canvas
{
 const s=deck.slides.add();s.background.fill=C.white;
 s.images.add({blob:leanCorrected,contentType:"image/png",alt:"Lean Canvas corregido de SplitSubs con deseabilidad, factibilidad, viabilidad y tamaño de mercado",fit:"contain",position:{left:0,top:0,width:1280,height:720}});
 notes(s,"Lean Canvas corregido proporcionado por la usuaria. Se conserva sin resumir ni reinterpretar.");
}

// 6 Foco crítico
{
 const s=deck.slides.add();header(s,6,"Cliente, usuario y early adopter","Los tres perfiles participan en el mismo flujo, pero toman decisiones diferentes.");
 panel(s,64,154,350,326,"USUARIO","Revisa su parte, confirma pagos o indica una fecha.\n\nParticipa en una salida o en una plataforma compartida y necesita saber cuánto y cuándo pagar.",C.blue,C.blueP,18);
 panel(s,465,154,350,326,"CLIENTE","Organiza el grupo y decide usar la versión gratis o Premium.\n\nPuede adelantar una salida, pagar una suscripción recurrente o administrar ambos tipos de gasto.",C.teal,C.tealP,18);
 panel(s,866,154,350,326,"EARLY ADOPTER","Paga primero y cobra a sus amigos.\n\nGestiona consumos distintos, cuotas recurrentes o fechas de pago diferentes y hoy pierde tiempo en el seguimiento.",C.orange,C.orangeP,18);
 rect(s,64,520,1152,94,C.navy,C.navy,0,18);tx(s,"Foco inicial",90,540,120,20,{fontSize:12,bold:true,color:C.white});tx(s,"Entrevistar organizadores de Trujillo con una salida reciente o una suscripción compartida activa y al menos un pago pendiente.",214,535,960,36,{fontSize:19,bold:true,color:C.white,valign:"middle"});notes(s,"Segmentos coherentes con el Lean Canvas corregido: salidas y suscripciones compartidas.");
}

// 7 Ingresos
{
 const s=deck.slides.add();header(s,7,"Modelo de ingresos directo","El organizador compra una mejora de capacidad dentro de la aplicación.");
 tx(s,"DIRECT MODEL",64,152,300,44,{fontSize:30,bold:true,color:C.purple});tx(s,"SplitSubs cobra directamente al usuario que decide contratar Premium. No intermedia transacciones ni conecta oferta y demanda de terceros, por lo que no funciona como marketplace.",64,216,570,180,{fontSize:22,color:C.text,lineSpacing:1.12});
 line(s,668,150,0,370,C.border,2);tx(s,"Monetización inicial",720,152,330,34,{fontSize:24,bold:true,color:C.teal});
 const vals=[["PLAN","LÍMITE","PRECIO"],["Gratis","3 suscripciones compartidas y 1 escaneo diario","S/ 0"],["Premium","Suscripciones y escaneos ilimitados","S/ 5.90 / mes"]];const t=s.tables.add({rows:3,columns:3,left:720,top:218,width:496,height:220,columnTracks:[{mode:"fr",value:1.3},{mode:"fr",value:3.6},{mode:"fr",value:1.4}],values:vals});styleTable(t,C.navy,13.5);t.rows[0].height=54;t.rows[1].height=78;t.rows[2].height=88;
 rect(s,64,548,1152,68,C.goldP,C.gold,1,14);tx(s,"Hipótesis por validar: el límite gratuito permite probar el hábito y Premium captura el valor de uso frecuente.",88,565,1104,32,{fontSize:17,bold:true,color:C.navy,align:"center",valign:"middle"});notes(s,"Precio y límites tomados del Lean Canvas final del equipo. La disposición de pago aún no se ha validado.");
}

// 8 Job Segment
{
 const s=deck.slides.add();header(s,8,"Job Segment prioritario","Estructura formal: situación + trabajo + resultado deseado.");
 const parts=[{x:64,n:"01",t:"SITUACIÓN",b:"Cuando organizo una salida o pago una plataforma compartida...",c:C.orange,p:C.orangeP},{x:438,n:"02",t:"JOB",b:"...quiero registrar el monto y la fecha que corresponde a cada integrante...",c:C.blue,p:C.blueP},{x:812,n:"03",t:"DESIRED OUTCOME",b:"...para cobrar a tiempo y saber qué pagos siguen pendientes.",c:C.teal,p:C.tealP}];
 parts.forEach(d=>{rect(s,d.x,172,340,300,d.p,d.c,1,22);badge(s,d.n,d.x+24,196,46,d.c,C.white,13);tx(s,d.t,d.x+88,205,220,24,{fontSize:14,bold:true,color:d.c});tx(s,d.b,d.x+28,278,284,142,{fontSize:21,bold:true,color:C.navy,lineSpacing:1.1,valign:"middle"});});
 rect(s,64,520,1088,88,C.white,C.border,1,16);tx(s,"Unidad de análisis",88,538,160,18,{fontSize:11,bold:true,color:C.purple});tx(s,"Un cobro reciente: una salida o el último ciclo de una suscripción compartida.",254,531,850,34,{fontSize:18,bold:true,color:C.purpleD,valign:"middle"});notes(s,"Job Statement integrado para las dos líneas de uso definidas en el Lean Canvas corregido.");
}

// 9 Línea de tiempo
{
 const s=deck.slides.add();header(s,9,"Línea de tiempo del progreso","Siete etapas desde la incomodidad inicial hasta la contratación de una alternativa.");
 const stages=["Primer pensamiento\nDebe dividir o renovar","Evento pasivo\nSe acerca la fecha de cobro","Evento activo\nUn pago queda pendiente","Búsqueda\nPregunta o compara métodos","Comparación\nValora rapidez y control","Decisión\nElige cómo registrar","Primera experiencia\nConfirma si cobró mejor"];
 line(s,106,300,1060,0,C.border,5);stages.forEach((v,i)=>{const x=70+i*166;badge(s,String(i+1),x+36,270,58,[C.orange,C.orange,C.red,C.gold,C.blue,C.teal,C.purple][i],C.white,17);tx(s,v,x,356,132,116,{fontSize:14.2,bold:true,color:C.navy,align:"center",lineSpacing:1.07});});
 tx(s,"Hipótesis de historia",64,152,220,22,{fontSize:13,bold:true,color:C.purple});tx(s,"La búsqueda comienza cuando una salida o una cuota recurrente exige demasiado seguimiento manual.",64,186,1000,54,{fontSize:22,bold:true,color:C.text});
 rect(s,64,520,1152,82,C.orangeP,C.orange,1,14);tx(s,"La entrevista debe reconstruir fechas, personas, alternativas y dudas de un caso real para confirmar o refutar esta secuencia.",88,539,1104,40,{fontSize:17,bold:true,color:C.navy,align:"center",valign:"middle"});notes(s,"Secuencia de Job Switching basada en JTBD. Cada etapa constituye una hipótesis de entrevista.");
}

// 10 Job switching
{
 const s=deck.slides.add();header(s,10,"Job Switching actual","La competencia principal combina herramientas conocidas y trabajo manual.");
 tx(s,"Alternativas usadas hoy",64,152,420,36,{fontSize:25,bold:true,color:C.orange});tx(s,"Salidas: foto de boleta, calculadora, WhatsApp y Yape o Plin.\n\nSuscripciones: WhatsApp, Excel, notas, recordatorios y transferencias.",64,214,520,132,{fontSize:22,bold:true,color:C.navy,lineSpacing:1.08});
 tx(s,"Razones para mantenerlas",64,372,300,24,{fontSize:15,bold:true,color:C.blue});tx(s,"El grupo ya conoce las herramientas.\nNo necesita instalar otra app.\nResuelven casos simples aunque el control quede disperso.",64,412,500,112,{fontSize:18,color:C.text,lineSpacing:1.12});
 line(s,630,150,0,394,C.border,2);tx(s,"Señales de cambio",688,152,300,36,{fontSize:25,bold:true,color:C.teal});tx(s,"Recalcula consumos o cuotas.\nPierde el historial dentro del chat.\nOlvida quién falta o cuándo paga.\nAdministra varios grupos y ciclos a la vez.",688,214,490,220,{fontSize:22,bold:true,color:C.navy,lineSpacing:1.18});
 rect(s,688,468,490,76,C.tealP,C.teal,1,14);tx(s,"Pregunta decisiva",710,482,150,18,{fontSize:11,bold:true,color:C.teal});tx(s,"¿Qué ocurrió para que buscaras otra forma de organizar el cobro?",710,506,440,24,{fontSize:16,bold:true,color:C.navy});notes(s,"Alternativas actuales para salidas y suscripciones según el Lean Canvas corregido.");
}

// 11 Forces
{
 const s=deck.slides.add();header(s,11,"Customer Forces Canvas","Hipótesis sobre el early adopter. H indica que todavía falta evidencia de entrevista.");
 panel(s,64,150,552,188,"PUSH · Empuje","H: pierde tiempo dividiendo una salida o recordando cuotas recurrentes y fechas individuales.",C.orange,C.orangeP,19);
 panel(s,664,150,552,188,"PULL · Atracción","H: le atrae registrar boletas y suscripciones en un solo historial con monto, fecha y estado.",C.teal,C.tealP,19);
 panel(s,64,372,552,188,"INERCIA · Hábito","H: el grupo ya usa WhatsApp, Excel, notas y billeteras digitales para salir del paso.",C.blue,C.blueP,19);
 panel(s,664,372,552,188,"ANSIEDAD · Riesgo","H: teme errores del OCR, cuotas incorrectas o que sus amigos rechacen otra aplicación.",C.red,C.redP,19);
 rect(s,64,596,1152,36,C.white,C.border,1,10);tx(s,"La entrevista debe contrastar las fuerzas en salidas y suscripciones, no asumir que ambos casos tienen la misma intensidad.",84,603,1112,22,{fontSize:14,bold:true,color:C.navy,align:"center"});notes(s,"Customer Forces Canvas integrado para los dos contextos del producto.");
}

// 12 Madlib
{
 const s=deck.slides.add();header(s,12,"Madlib de Job History","La estructura ordena la historia pasada sin presentar SplitSubs ni pedir opiniones futuras.");
 const vals=[["CAMPO","HIPÓTESIS DE HISTORIA","PREGUNTA NEUTRAL"],["Contexto","Salida o plataforma compartida","¿Cuándo fue la última vez que organizaste un gasto compartido?"],["Trigger","Se divide una boleta o vence una cuota","¿Qué ocurrió cuando llegó el momento de cobrar?"],["Alternativa","Chat, calculadora, Excel, notas o billetera","¿Qué estabas usando y por qué?"],["Búsqueda","Compara reparto manual, recordatorios o app","¿Qué otras opciones intentaste o consideraste?"],["Decisión","Mantiene el método conocido","¿Qué te hizo decidir esa forma de organizar el cobro?"],["Resultado","Un pago queda pendiente o llega tarde","¿Cómo cerraste el último pago?"]];
 const t=s.tables.add({rows:7,columns:3,left:64,top:138,width:1152,height:458,columnTracks:[{mode:"fr",value:1.4},{mode:"fr",value:3.4},{mode:"fr",value:4.8}],values:vals});styleTable(t,C.navy,12.5);t.rows[0].height=48;for(let r=1;r<7;r++)t.rows[r].height=68;
 tx(s,"Repreguntas",64,614,120,18,{fontSize:11,bold:true,color:C.purple});tx(s,"¿Qué pasó después?   ¿Puedes mostrarme cómo lo registraste?   ¿Qué te hizo dudar?",184,606,1032,30,{fontSize:15,bold:true,color:C.purpleD,align:"center",valign:"middle"});notes(s,"Madlib de seis campos y preguntas abiertas desarrolladas en CD05.");
}

// 13 Multicanal y reclutamiento
{
 const s=deck.slides.add();header(s,13,"Estrategia multicanal de exploración","Las tres fuentes responden preguntas diferentes y se contrastan en una matriz común.");
 panel(s,64,150,350,282,"1. CUSTOMER INTERVIEW","Broad Match en Trujillo: 3 organizadores de salidas recientes y 3 responsables de plataformas compartidas. Todos cobraron a 2 o más personas.",C.orange,C.orangeP,17);
 panel(s,465,150,350,282,"2. SEARCH TRENDS","Dos consultas nacionales de referencia: dividir gastos / gastos compartidos y Netflix compartido / suscripciones compartidas. Sin desglose local suficiente.",C.blue,C.blueP,17);
 panel(s,866,150,350,282,"3. DISCUSSION FORUMS","Buscar relatos de salidas, cuotas de streaming, pagos tardíos y herramientas usadas. Conservar enlace, contexto y límites de cada fuente.",C.teal,C.tealP,17);
 rect(s,64,474,1152,126,C.white,C.border,1,18);tx(s,"Muestra inicial",88,494,140,18,{fontSize:11,bold:true,color:C.purple});tx(s,"6 entrevistas cualitativas equilibradas entre salidas y suscripciones. Incluir 2 contraejemplos que resolvieron sin fricción.",88,526,1080,34,{fontSize:19,bold:true,color:C.navy});tx(s,"Salida esperada: comparar frecuencia, esfuerzo de seguimiento y disposición de pago en ambos contextos.",88,570,1080,24,{fontSize:15,color:C.muted});notes(s,"Diseño de validación multicanal alineado con las dos líneas del Lean Canvas corregido.");
}

// 14 Trends
{
 const s=deck.slides.add();header(s,14,"Capturas y análisis de Google Trends","Mercado objetivo: Trujillo, Perú. Las consultas nacionales sirven como referencia por falta de desglose local.","Capturas: Google Trends · Perú · últimos 5 años · consulta 22/10/2026");
 tx(s,"SALIDAS Y BOLETAS",64,132,360,22,{fontSize:13,bold:true,color:C.orange});
 s.images.add({blob:trendsExpense,contentType:"image/png",alt:"Captura de Google Trends para dividir gastos y gastos compartidos",fit:"cover",position:{left:64,top:162,width:548,height:306},geometry:"roundRect",borderRadius:14});
 tx(s,"PLATAFORMAS COMPARTIDAS",640,132,430,22,{fontSize:13,bold:true,color:C.teal});
 s.images.add({blob:trendsSubs,contentType:"image/png",alt:"Captura de Google Trends para Netflix compartido y suscripciones compartidas",fit:"cover",position:{left:640,top:162,width:548,height:306},geometry:"roundRect",borderRadius:14});
 rect(s,64,494,1152,128,C.white,C.border,1,16);tx(s,"Lectura",88,512,110,18,{fontSize:11,bold:true,color:C.purple});tx(s,"Ambas consultas muestran interés irregular y picos aislados. La captura no demuestra demanda en Trujillo. Sirve para ampliar términos, buscar comunidades locales y contrastar el problema con entrevistas de ambos contextos.",88,542,1090,54,{fontSize:17,bold:true,color:C.navy,align:"center",valign:"middle"});notes(s,"Capturas directas de Google Trends. Consultas: https://trends.google.com/trends/explore?date=today%205-y&geo=PE&q=dividir%20gastos,gastos%20compartidos y https://trends.google.com/trends/explore?date=today%205-y&geo=PE&q=netflix%20compartido,suscripciones%20compartidas . Consulta: 22/10/2026.");
}

// 15 Forums
{
 const s=deck.slides.add();header(s,15,"Discussion Forums Analysis","Dos conversaciones públicas aportan lenguaje y alternativas, pero no validan frecuencia ni pago.","Fuentes públicas consultadas el 22/10/2026");
 const vals=[["FUENTE","INSIGHT PARAFRASEADO","CONTEXTO","LÍMITE"],["Reddit · r/PERU","En salidas con amigos, una persona paga y las demás transfieren por Yape.","Salida / alternativa","Describe el pago, no la deuda tardía ni el seguimiento."],["Reddit · r/Lima_Peru","Usuarios comparten Netflix, HBO, Spotify y otros servicios con amigos o familiares para ahorrar.","Suscripciones","No confirma cómo dividen, recuerdan o verifican cada cuota."],["Google Play · Splital","La categoría promete dividir sin cálculos manuales y registrar gastos compartidos.","Competencia","Texto comercial, no conducta observada."]];
 const t=s.tables.add({rows:4,columns:4,left:64,top:144,width:1152,height:338,columnTracks:[{mode:"fr",value:1.7},{mode:"fr",value:4},{mode:"fr",value:1.5},{mode:"fr",value:2.8}],values:vals});styleTable(t,C.navy,12.5);t.rows[0].height=50;for(let r=1;r<4;r++)t.rows[r].height=96;
 rect(s,64,514,1152,104,C.white,C.border,1,16);tx(s,"Trazabilidad",88,532,120,18,{fontSize:11,bold:true,color:C.purple});tx(s,"reddit.com/r/PERU/comments/15sy90q/   ·   reddit.com/r/Lima_Peru/comments/175rl6x/\nplay.google.com/store/apps/details?id=com.splital.project",88,560,1080,40,{fontSize:14,bold:true,color:C.navy,align:"center",valign:"middle"});notes(s,"Fuentes: https://www.reddit.com/r/PERU/comments/15sy90q/ ; https://www.reddit.com/r/Lima_Peru/comments/175rl6x/ ; https://play.google.com/store/apps/details?id=com.splital.project . Consulta: 22/10/2026.");
}

// 16 Cierre
{
 const s=deck.slides.add();header(s,16,"Estado de la evidencia y siguiente paso","La oportunidad está modelada. La validación depende de episodios reales del segmento prioritario.");
 panel(s,64,148,350,252,"SABEMOS","Salidas y plataformas compartidas dependen de herramientas dispersas.\n\nUna persona suele pagar primero y luego coordina transferencias o cuotas.",C.blue,C.blueP,17);
 panel(s,465,148,350,252,"NO SABEMOS","Qué contexto duele más en Trujillo.\n\nCosto real del seguimiento.\n\nConfianza en el OCR.\n\nDisposición a pagar S/ 5.90.",C.red,C.redP,17);
 panel(s,866,148,350,252,"PRÓXIMA PRUEBA","Realizar 3 entrevistas sobre salidas y 3 sobre suscripciones. Comparar frecuencia, esfuerzo, alternativas y disposición de pago.",C.teal,C.tealP,17);
 rect(s,64,440,1152,118,C.navy,C.navy,0,18);tx(s,"Criterio de avance",88,462,180,20,{fontSize:12,bold:true,color:C.white});tx(s,"Avanzar si al menos 4 participantes describen esfuerzo recurrente y ambos contextos muestran pagos en fechas distintas. Si no ocurre, priorizar el contexto con mayor dolor.",88,496,1080,42,{fontSize:18,bold:true,color:C.white,align:"center",valign:"middle"});
 tx(s,"Conclusión",64,594,120,18,{fontSize:11,bold:true,color:C.purple});tx(s,"SplitSubs todavía representa una hipótesis bien estructurada, lista para contrastarse con evidencia primaria.",190,584,1026,38,{fontSize:18,bold:true,color:C.purpleD,valign:"middle"});notes(s,"Cierre trazable con la evidencia secundaria disponible y los supuestos que aún requieren entrevistas reales.");
}

const slideInspect=await deck.inspect({kind:"slide",limit:100,maxChars:50000});
const slideIds=slideInspect.ndjson.trim().split(/\r?\n/).map(line=>JSON.parse(line)).map(record=>record.id).filter(id=>typeof id==="string"&&id.startsWith("sl/"));
deck.slides.reorder([slideIds[0],slideIds[2],slideIds[1],...slideIds.slice(3)]);
const stage=path.join(TMP_DIR,"finalizer");await fs.mkdir(stage,{recursive:true});const candidate=path.join(stage,"integral-candidate-v7.pptx");await(await PresentationFile.exportPptx(deck)).save(candidate);
const internalDir=path.join(OUTPUT_DIR,".internal");await fs.mkdir(internalDir,{recursive:true});const internalPptx=path.join(internalDir,"SplitSubs_Entrega_Integral_validada_v7.pptx");
const req={explicitTotalSlideCount:16,requiredNativeTableOwnerSlides:[2,4,7,12,15],requiredNativeChartOwnerSlides:[]};
const finalized=await finalizePresentation({...req,workspaceDir:path.resolve(OUTPUT_DIR,"..","..",".."),candidatePath:candidate,finalPath:internalPptx,pythonExecutable:RUNTIME_PYTHON,integrityValidatorPath:path.join(SKILL_DIR,"container_tools/inspect_presentation_package_integrity.py"),layoutValidatorPath:path.join(SKILL_DIR,"container_tools/inspect_presentation_layout_geometry.py"),layoutArgs:["--expected-slide-size-emu","12192000,6858000","--validate-bullet-geometry","--validate-heading-fit",...req.requiredNativeTableOwnerSlides.flatMap(n=>["--require-native-table-slide",String(n)])],requiredNativeTableOwnerSlides:req.requiredNativeTableOwnerSlides,requiredNativeChartOwnerSlides:req.requiredNativeChartOwnerSlides,fontPolicy:{basis:"design",families:[family,"Aptos"]},verifyArtifactToolImport:true,receiptPath:path.join(stage,"integral-v7.validation.json")});
for(const [i,s] of deck.slides.items.entries()){const png=await deck.export({slide:s,format:"png",scale:1});await fs.writeFile(path.join(TMP_DIR,"previews",`slide-${String(i+1).padStart(2,"0")}.png`),new Uint8Array(await png.arrayBuffer()));}
const montage=await deck.export({format:"webp",montage:true,scale:.48});await fs.writeFile(path.join(TMP_DIR,"montage.webp"),new Uint8Array(await montage.arrayBuffer()));
console.log(JSON.stringify({internalPptx,family,finalized},null,2));
