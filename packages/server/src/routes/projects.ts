import type { FastifyInstance } from "fastify";
import {
  STAGES,
  type Brief,
  type ChallengeResult,
  type Stage,
  type Storyline,
} from "@aixppt/shared";
import {
  createProject,
  deleteProject,
  listProjects,
  loadMeta,
  readArtifact,
  setStage,
  writeArtifact,
} from "../projects/store.js";
import {
  deleteMaterial,
  listMaterials,
  saveMaterial,
} from "../projects/materials.js";
import {
  approveStage,
  autoRun,
  reopenStage,
  runStage,
  stopAutoRun,
} from "../pipeline/engine.js";

function isStage(s: string): s is Stage {
  return (STAGES as readonly string[]).includes(s);
}

export async function projectRoutes(app: FastifyInstance) {
  /* ---------- 项目 CRUD ---------- */

  app.get("/projects", async () => listProjects());

  app.post<{ Body: { title: string } }>("/projects", async (req, reply) => {
    const title = req.body?.title?.trim();
    if (!title) return reply.code(400).send({ error: "title 必填" });
    return createProject(title);
  });

  app.get<{ Params: { id: string } }>("/projects/:id", async (req, reply) => {
    const meta = loadMeta(req.params.id);
    if (!meta) return reply.code(404).send({ error: "项目不存在" });
    return meta;
  });

  app.delete<{ Params: { id: string } }>("/projects/:id", async (req) => {
    deleteProject(req.params.id);
    return { ok: true };
  });

  /* ---------- Brief ---------- */

  app.put<{ Params: { id: string }; Body: Brief }>(
    "/projects/:id/brief",
    async (req, reply) => {
      const meta = loadMeta(req.params.id);
      if (!meta) return reply.code(404).send({ error: "项目不存在" });
      writeArtifact(req.params.id, "brief.json", req.body);
      if (meta.stages.brief.status === "pending") {
        setStage(meta, "brief", "approved");
        setStage(meta, "materials", "review"); // 资料阶段可选，进入即可确认
      }
      return { ok: true };
    },
  );

  app.get<{ Params: { id: string } }>("/projects/:id/brief", async (req) => {
    return readArtifact<Brief>(req.params.id, "brief.json") ?? {};
  });

  /* ---------- 资料库 ---------- */

  app.get<{ Params: { id: string } }>("/projects/:id/materials", async (req) =>
    listMaterials(req.params.id),
  );

  app.post<{ Params: { id: string } }>(
    "/projects/:id/materials",
    async (req, reply) => {
      const parts = req.files();
      let count = 0;
      for await (const part of parts) {
        const buf = await part.toBuffer();
        saveMaterial(req.params.id, part.filename, buf);
        count++;
      }
      if (count === 0) return reply.code(400).send({ error: "没有文件" });
      return { ok: true, count };
    },
  );

  app.delete<{ Params: { id: string; name: string } }>(
    "/projects/:id/materials/:name",
    async (req) => {
      deleteMaterial(req.params.id, decodeURIComponent(req.params.name));
      return { ok: true };
    },
  );

  /* ---------- 产物读写 ---------- */

  app.get<{ Params: { id: string } }>("/projects/:id/storyline", async (req) =>
    readArtifact<Storyline>(req.params.id, "storyline.json"),
  );

  app.put<{ Params: { id: string }; Body: Storyline }>(
    "/projects/:id/storyline",
    async (req) => {
      writeArtifact(req.params.id, "storyline.json", req.body);
      return { ok: true };
    },
  );

  app.get<{ Params: { id: string } }>("/projects/:id/challenge", async (req) =>
    readArtifact<ChallengeResult>(req.params.id, "challenge.json"),
  );

  app.get<{ Params: { id: string } }>("/projects/:id/deck", async (req) =>
    readArtifact(req.params.id, "deck.json"),
  );

  app.put<{
    Params: { id: string };
    Querystring: { snapshot?: string };
    Body: unknown;
  }>("/projects/:id/deck", async (req) => {
    if (req.query.snapshot === "1") {
      const old = readArtifact(req.params.id, "deck.json");
      if (old) {
        const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
        const { deckHistoryDir } = await import("../projects/store.js");
        const fs = await import("node:fs");
        const path = await import("node:path");
        fs.writeFileSync(
          path.join(deckHistoryDir(req.params.id), `${ts}.json`),
          JSON.stringify(old, null, 2),
        );
      }
    }
    writeArtifact(req.params.id, "deck.json", req.body);
    return { ok: true };
  });

  /** 单页 AI 精修：同步等待（约 30~90s），返回候选页 */
  app.post<{
    Params: { id: string; sid: string };
    Body: { instruction: string };
  }>("/projects/:id/deck/slides/:sid/refine", async (req, reply) => {
    const meta = loadMeta(req.params.id);
    if (!meta) return reply.code(404).send({ error: "项目不存在" });
    const instruction = req.body?.instruction?.trim();
    if (!instruction) return reply.code(400).send({ error: "instruction 必填" });
    const { refineSlide } = await import("../pipeline/stages/refine.js");
    const r = await refineSlide(meta, req.params.sid, instruction);
    if (!r.ok) return reply.code(500).send({ error: r.error });
    return { ok: true, slide: r.slide };
  });

  /** 勾选采纳/备注 */
  app.put<{ Params: { id: string }; Body: ChallengeResult }>(
    "/projects/:id/challenge",
    async (req) => {
      writeArtifact(req.params.id, "challenge.json", req.body);
      return { ok: true };
    },
  );

  app.get<{ Params: { id: string } }>("/projects/:id/audit", async (req) =>
    readArtifact(req.params.id, "audit.json"),
  );

  app.put<{ Params: { id: string }; Body: unknown }>(
    "/projects/:id/audit",
    async (req) => {
      writeArtifact(req.params.id, "audit.json", req.body);
      return { ok: true };
    },
  );

  /* ---------- 阶段控制 ---------- */

  app.post<{
    Params: { id: string; stage: string };
    Body: { feedback?: string } | undefined;
  }>("/projects/:id/stages/:stage/run", async (req, reply) => {
    if (!isStage(req.params.stage))
      return reply.code(400).send({ error: "未知阶段" });
    const r = await runStage(req.params.id, req.params.stage, req.body?.feedback);
    if (!r.ok) return reply.code(409).send({ error: r.error });
    return { ok: true };
  });

  app.post<{ Params: { id: string; stage: string } }>(
    "/projects/:id/stages/:stage/approve",
    async (req, reply) => {
      if (!isStage(req.params.stage))
        return reply.code(400).send({ error: "未知阶段" });
      const ok = approveStage(req.params.id, req.params.stage);
      if (!ok) return reply.code(409).send({ error: "当前状态不可确认" });
      return { ok: true };
    },
  );

  app.post<{ Params: { id: string; stage: string } }>(
    "/projects/:id/stages/:stage/reopen",
    async (req, reply) => {
      if (!isStage(req.params.stage))
        return reply.code(400).send({ error: "未知阶段" });
      const ok = reopenStage(req.params.id, req.params.stage);
      if (!ok) return reply.code(409).send({ error: "无法重开" });
      return { ok: true };
    },
  );

  /* ---------- 自动模式 ---------- */

  app.post<{ Params: { id: string } }>("/projects/:id/auto-run", async (req) => {
    void autoRun(req.params.id);
    return { ok: true };
  });

  app.post<{ Params: { id: string } }>(
    "/projects/:id/auto-run/stop",
    async (req) => {
      stopAutoRun(req.params.id);
      return { ok: true };
    },
  );
}
