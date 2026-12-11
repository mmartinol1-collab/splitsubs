import fs from "node:fs/promises";
import crypto from "node:crypto";
import JSZip from "jszip";
import { FileBlob, PresentationFile } from "@oai/artifact-tool";

const source = String.raw`C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\SplitSubs\Entregables\CD04\SplitSubs - CD04 Lean Canvas D-F-V v3.pptx`;
const output = String.raw`C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\SplitSubs\Entregables\CD04\SplitSubs - CD04 final v4.pptx`;
const oldTitle = "Test Card 01 · ¿De verdad duele?";
const newTitle = "Test Card 01 · El problema es frecuente y relevante";
const targetEntry = "ppt/slides/slide8.xml";

const sourceBuffer = await fs.readFile(source);
const sourceZip = await JSZip.loadAsync(sourceBuffer);
const slideEntry = sourceZip.file(targetEntry);
if (!slideEntry) throw new Error(`No se encontró ${targetEntry}`);

const originalXml = await slideEntry.async("string");
const occurrenceCount = originalXml.split(oldTitle).length - 1;
if (occurrenceCount !== 1) {
  throw new Error(`Se esperó 1 coincidencia del título anterior y se encontraron ${occurrenceCount}`);
}
const updatedXml = originalXml.replace(oldTitle, newTitle);
sourceZip.file(targetEntry, updatedXml);

const outputBuffer = await sourceZip.generateAsync({
  type: "nodebuffer",
  compression: "DEFLATE",
  compressionOptions: { level: 6 },
});
await fs.writeFile(output, outputBuffer);

// Verificación quirúrgica: el contenido de todos los archivos salvo slide8.xml debe ser idéntico.
const outputZip = await JSZip.loadAsync(outputBuffer);
const changedEntries = [];
for (const name of Object.keys(sourceZip.files).sort()) {
  const beforeEntry = sourceZip.file(name);
  const afterEntry = outputZip.file(name);
  if (!beforeEntry || !afterEntry) continue;
  const before = name === targetEntry ? Buffer.from(originalXml, "utf8") : await beforeEntry.async("nodebuffer");
  const after = await afterEntry.async("nodebuffer");
  const beforeHash = crypto.createHash("sha256").update(before).digest("hex");
  const afterHash = crypto.createHash("sha256").update(after).digest("hex");
  if (beforeHash !== afterHash) changedEntries.push(name);
}
if (changedEntries.length !== 1 || changedEntries[0] !== targetEntry) {
  throw new Error(`Se modificaron entradas inesperadas: ${changedEntries.join(", ")}`);
}

// Importación de control con Artifact Tool para confirmar que el PPTX sigue siendo legible.
const deck = await PresentationFile.importPptx(await FileBlob.load(output));
const inspection = await deck.inspect({ kind: "slide,textbox,shape", maxChars: 2000 });
if (!inspection?.ndjson) throw new Error("Artifact Tool no pudo inspeccionar el archivo final");

console.log(JSON.stringify({ output, changedEntries, oldTitleRemoved: !updatedXml.includes(oldTitle), newTitlePresent: updatedXml.includes(newTitle) }, null, 2));
