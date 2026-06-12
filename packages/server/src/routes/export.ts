import type { FastifyInstance } from "fastify";
import fs from "node:fs";
import path from "node:path";
import { DeckSchema, fixtureDeck, type Deck } from "@aixppt/shared";
import { exportDeck } from "../export/pptx-exporter.js";
import { exportsDir, loadMeta, readArtifact, setStage } from "../projects/store.js";
import { REPO_ROOT } from "../paths.js";

function safeName(s: string): string {
  return s.replace(/[\\/:*?"<>|]/g, "_").slice(0, 60);
}

export async function exportRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string } }>(
    "/projects/:id/export",
    async (req, reply) => {
      const meta = loadMeta(req.params.id);
      if (!meta) return reply.code(404).send({ error: "项目不存在" });
      const deckRaw = readArtifact<Deck>(req.params.id, "deck.json");
      if (!deckRaw) return reply.code(409).send({ error: "deck.json 不存在" });
      const parsed = DeckSchema.safeParse(deckRaw);
      if (!parsed.success)
        return reply.code(409).send({
          error: `deck 校验失败: ${parsed.error.issues[0]?.message}`,
        });

      const buf = await exportDeck(parsed.data);
      const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const filename = `${safeName(parsed.data.meta.title)}-${ts}.pptx`;
      fs.writeFileSync(path.join(exportsDir(req.params.id), filename), buf);
      setStage(meta, "export", "approved");
      return { ok: true, filename };
    },
  );

  app.get<{ Params: { id: string } }>(
    "/projects/:id/exports",
    async (req) => {
      const dir = exportsDir(req.params.id);
      if (!fs.existsSync(dir)) return [];
      return fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".pptx"))
        .map((f) => ({
          name: f,
          size: fs.statSync(path.join(dir, f)).size,
          mtime: fs.statSync(path.join(dir, f)).mtime.toISOString(),
        }))
        .sort((a, b) => b.mtime.localeCompare(a.mtime));
    },
  );

  app.get<{ Params: { id: string; file: string } }>(
    "/projects/:id/exports/:file",
    async (req, reply) => {
      const file = path.basename(decodeURIComponent(req.params.file));
      const p = path.join(exportsDir(req.params.id), file);
      if (!fs.existsSync(p)) return reply.code(404).send({ error: "文件不存在" });
      reply.header(
        "Content-Disposition",
        `attachment; filename*=UTF-8''${encodeURIComponent(file)}`,
      );
      reply.type(
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      );
      return reply.send(fs.createReadStream(p));
    },
  );

  /** M4 验收：导出 fixture deck（无 LLM 依赖） */
  app.post("/dev/export-fixture", async () => {
    const buf = await exportDeck(fixtureDeck);
    const out = path.join(REPO_ROOT, "probes", "out", "fixture.pptx");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, buf);
    return { ok: true, path: out, bytes: buf.length };
  });
}
