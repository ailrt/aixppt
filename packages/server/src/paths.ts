import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** 仓库根目录（packages/server/src → ../../..） */
export const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");

/** 运行时项目数据目录 */
export const PROJECTS_DIR = path.join(REPO_ROOT, "projects");
