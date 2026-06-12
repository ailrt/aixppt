import type { FastifyInstance } from "fastify";
import type { RunEvent } from "@aixppt/shared";
import { cancelRun, getRun, listRuns, startRun } from "../llm/runner.js";

export async function runRoutes(app: FastifyInstance) {
  app.get("/runs", async () => listRuns());

  /** SSE：重放已有事件 + 实时推送 */
  app.get<{ Params: { runId: string } }>("/runs/:runId/events", (req, reply) => {
    const handle = getRun(req.params.runId);
    if (!handle) {
      reply.code(404).send({ error: "run not found" });
      return;
    }
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    const send = (e: RunEvent) =>
      reply.raw.write(`data: ${JSON.stringify(e)}\n\n`);

    for (const e of handle.events) send(e);
    if (handle.info.status !== "running") {
      reply.raw.end();
      return;
    }
    const listener = (e: RunEvent) => {
      send(e);
      if (e.type === "done") {
        handle.listeners.delete(listener);
        reply.raw.end();
      }
    };
    handle.listeners.add(listener);
    req.raw.on("close", () => handle.listeners.delete(listener));
  });

  app.post<{ Params: { runId: string } }>(
    "/runs/:runId/cancel",
    async (req, reply) => {
      const ok = await cancelRun(req.params.runId);
      if (!ok) return reply.code(409).send({ error: "run 不存在或已结束" });
      return { ok: true };
    },
  );

  /** M1 验收：手动触发一次 LLM 调用 */
  app.post<{
    Body: {
      provider: "claude" | "codex";
      prompt: string;
      systemPrompt?: string;
      resumeSessionId?: string;
    };
  }>("/dev/llm-run", async (req) => {
    const { provider, prompt, systemPrompt, resumeSessionId } = req.body;
    const handle = startRun(
      { provider, prompt, systemPrompt, resumeSessionId },
      { projectId: "_dev", stage: "probe" },
    );
    return { runId: handle.runId };
  });

  /** M1 验收：同步等待结果（短任务调试用） */
  app.post<{
    Body: { provider: "claude" | "codex"; prompt: string; resumeSessionId?: string };
  }>("/dev/llm-run-sync", async (req) => {
    const handle = startRun(
      { ...req.body },
      { projectId: "_dev", stage: "probe" },
    );
    const result = await handle.resultPromise;
    return { runId: handle.runId, ...result };
  });
}
