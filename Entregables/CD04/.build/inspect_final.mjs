import fs from "node:fs/promises";
import { FileBlob, PresentationFile } from "@oai/artifact-tool";

const source = "C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX\\SplitSubs\\Entregables\\CD04\\SplitSubs - Lean Canvas, mercado y validacion CD04 v1.pptx";
const out = "C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX\\.tmp-splitsubs-market-v1";
const deck = await PresentationFile.importPptx(await FileBlob.load(source));
for (const n of [9, 10, 11]) {
  const slide = deck.slides.getItem(n - 1);
  const layout = await slide.export({ format: "layout" });
  await fs.writeFile(`${out}\\imported-slide-${n}.layout.json`, await layout.text());
}
const snap = await deck.inspect({ kind: "slide,textbox,shape,image,table,notes,layout", maxChars: 40000 });
await fs.writeFile(`${out}\\imported.inspect.ndjson`, snap.ndjson);
