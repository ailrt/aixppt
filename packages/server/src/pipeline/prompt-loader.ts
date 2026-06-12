import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { projectDir } from "../projects/store.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DIR = path.join(__dirname, "prompts");

/**
 * 三级合并：默认模板 < 用户级覆盖(~/.aixppt/prompts) < 项目级覆盖(projects/<id>/prompts)
 */
export function loadTemplate(name: string, projectId?: string): string {
  const candidates = [
    projectId ? path.join(projectDir(projectId), "prompts", `${name}.md`) : null,
    path.join(
      process.env.USERPROFILE ?? process.env.HOME ?? "~",
      ".aixppt",
      "prompts",
      `${name}.md`,
    ),
    path.join(DEFAULT_DIR, `${name}.md`),
  ].filter(Boolean) as string[];

  for (const p of candidates) {
    if (fs.existsSync(p)) return fs.readFileSync(p, "utf8");
  }
  throw new Error(`prompt 模板不存在: ${name}`);
}

export function listTemplates(): { name: string; content: string }[] {
  return fs
    .readdirSync(DEFAULT_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => ({
      name: f.replace(/\.md$/, ""),
      content: loadTemplate(f.replace(/\.md$/, "")),
    }));
}

/** {{var}} 占位符插值；缺失变量替换为空串 */
export function renderTemplate(
  tpl: string,
  vars: Record<string, string | number | undefined | null>,
): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const v = vars[key];
    return v == null ? "" : String(v);
  });
}
