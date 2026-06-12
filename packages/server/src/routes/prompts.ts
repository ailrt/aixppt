import type { FastifyInstance } from "fastify";
import fs from "node:fs";
import path from "node:path";
import { listTemplates } from "../pipeline/prompt-loader.js";
import { loadConfig, saveConfig, type PipelineConfig } from "../pipeline/config.js";

const USER_PROMPTS_DIR = path.join(
  process.env.USERPROFILE ?? process.env.HOME ?? ".",
  ".aixppt",
  "prompts",
);

export async function promptRoutes(app: FastifyInstance) {
  app.get("/prompts", async () => listTemplates());

  /** 用户级覆盖（~/.aixppt/prompts/<name>.md） */
  app.put<{ Params: { name: string }; Body: { content: string } }>(
    "/prompts/:name",
    async (req, reply) => {
      const name = req.params.name.replace(/[^\w-]/g, "");
      if (!name) return reply.code(400).send({ error: "非法名称" });
      fs.mkdirSync(USER_PROMPTS_DIR, { recursive: true });
      fs.writeFileSync(path.join(USER_PROMPTS_DIR, `${name}.md`), req.body.content);
      return { ok: true };
    },
  );

  /** 恢复默认（删除用户级覆盖） */
  app.delete<{ Params: { name: string } }>("/prompts/:name", async (req) => {
    const p = path.join(USER_PROMPTS_DIR, `${req.params.name.replace(/[^\w-]/g, "")}.md`);
    if (fs.existsSync(p)) fs.unlinkSync(p);
    return { ok: true };
  });

  app.get("/config", async () => loadConfig());

  app.put<{ Body: PipelineConfig }>("/config", async (req) => {
    saveConfig(req.body);
    return { ok: true };
  });
}
