import { FileBlob, PresentationFile } from "@oai/artifact-tool";

const source = String.raw`C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\SplitSubs\Entregables\CD04\SplitSubs - CD04 final v4.pptx`;
const presentation = await PresentationFile.importPptx(await FileBlob.load(source));
const snapshot = await presentation.inspect({
  kind: "slide,textbox,shape,image,table,chart,layout",
  maxChars: 100000,
});
for (const line of snapshot.ndjson.split("\n")) {
  if (line.includes('"slide":2') || line.includes('"slideNumber":2')) console.log(line);
}
