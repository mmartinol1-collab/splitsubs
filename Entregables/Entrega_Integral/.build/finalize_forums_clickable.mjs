import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FileBlob, PresentationFile } from "@oai/artifact-tool";

const workspaceDir = "C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX";
const skillDir = "C:\\Users\\Marielsys Martino\\.codex\\plugins\\cache\\openai-primary-runtime\\presentations\\26.1015.12040\\skills\\presentations";
const pythonExecutable = "C:\\Users\\Marielsys Martino\\.cache\\codex-runtimes\\codex-primary-runtime\\dependencies\\python\\python.exe";
const draft = path.join(workspaceDir, ".codex-tmp", "splitsubs-foros-clickable", "SplitSubs_foros_clickable_draft.pptx");
const stagingDir = path.join(workspaceDir, ".codex-tmp", "splitsubs-foros-clickable", "finalizer");
const finalPath = path.join(workspaceDir, "SplitSubs", "Entregables", "Entrega_Integral", "SplitSubs - Customer Development EVIDENCIAS Y LINKS FINAL.pptx");

await fs.mkdir(stagingDir, { recursive: true });
await fs.mkdir(path.dirname(finalPath), { recursive: true });
const presentation = await PresentationFile.importPptx(await FileBlob.load(draft));
const candidatePath = path.join(stagingDir, "candidate-clickable.pptx");
await (await PresentationFile.exportPptx(presentation)).save(candidatePath);

const { finalizePresentation } = await import(pathToFileURL(path.join(skillDir, "container_tools", "artifact_tool_utils.mjs")).href);
const result = await finalizePresentation({
  workspaceDir,
  candidatePath,
  finalPath,
  pythonExecutable,
  integrityValidatorPath: path.join(skillDir, "container_tools", "inspect_presentation_package_integrity.py"),
  layoutValidatorPath: path.join(skillDir, "container_tools", "inspect_presentation_layout_geometry.py"),
  layoutArgs: [
    "--expected-slide-size-emu", "12192000,6858000",
    "--validate-bullet-geometry",
    "--validate-heading-fit",
    "--require-native-table-slide", "2",
    "--require-native-table-slide", "4",
    "--require-native-table-slide", "7",
    "--require-native-table-slide", "12",
    "--require-native-table-slide", "15"
  ],
  requiredNativeTableOwnerSlides: [2, 4, 7, 12, 15],
  explicitTotalSlideCount: 20,
  verifyArtifactToolImport: true,
  receiptPath: path.join(stagingDir, "clickable.validation.json")
});
console.log(JSON.stringify(result));
