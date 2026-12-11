import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FileBlob, PresentationFile } from "@oai/artifact-tool";

const { SKILL_DIR, RUNTIME_PYTHON, RUNTIME_NODE_MODULES } = process.env;
const workspaceDir = "C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX";
const input = "C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX\\SplitSubs\\Entregables\\Entrega_Integral\\SplitSubs - Customer Development EDITABLE v2.pptx";
const finalPath = "C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX\\SplitSubs\\Entregables\\Entrega_Integral\\SplitSubs - Customer Development EDITABLE FINAL.pptx";
const stage = "C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX\\.codex-tmp\\splitsubs-entrega-integral\\editable-finalizer";
await fs.mkdir(stage,{recursive:true});
const presentation = await PresentationFile.importPptx(await FileBlob.load(input));
const candidatePath = path.join(stage,"candidate-editable-v2.pptx");
await (await PresentationFile.exportPptx(presentation)).save(candidatePath);
const { finalizePresentation } = await import(pathToFileURL(path.join(SKILL_DIR,"container_tools/artifact_tool_utils.mjs")).href);
const tables=[2,4,7,12,15];
const result=await finalizePresentation({
  workspaceDir,candidatePath,finalPath,pythonExecutable:RUNTIME_PYTHON,
  explicitTotalSlideCount:16,requiredNativeTableOwnerSlides:tables,requiredNativeChartOwnerSlides:[],
  integrityValidatorPath:path.join(SKILL_DIR,"container_tools/inspect_presentation_package_integrity.py"),
  layoutValidatorPath:path.join(SKILL_DIR,"container_tools/inspect_presentation_layout_geometry.py"),
  layoutArgs:["--expected-slide-size-emu","12192000,6858000","--validate-bullet-geometry","--validate-heading-fit",...tables.flatMap(n=>["--require-native-table-slide",String(n)])],
  verifyArtifactToolImport:true,
  receiptPath:path.join(stage,"editable-v2.validation.json")
});
console.log(JSON.stringify(result,null,2));
