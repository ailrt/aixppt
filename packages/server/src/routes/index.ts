import type { FastifyInstance } from "fastify";
import { healthRoutes } from "./health.js";
import { runRoutes } from "./runs.js";
import { projectRoutes } from "./projects.js";
import { exportRoutes } from "./export.js";
import { promptRoutes } from "./prompts.js";

export async function registerRoutes(app: FastifyInstance) {
  await app.register(healthRoutes, { prefix: "/api" });
  await app.register(runRoutes, { prefix: "/api" });
  await app.register(projectRoutes, { prefix: "/api" });
  await app.register(exportRoutes, { prefix: "/api" });
  await app.register(promptRoutes, { prefix: "/api" });

  // M0 验收用：SSE echo，每 500ms 推一条，共 5 条
  app.get("/api/dev/sse-echo", (req, reply) => {
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      reply.raw.write(
        `data: ${JSON.stringify({ type: "delta", text: `SSE 测试事件 ${i}（中文流式）` })}\n\n`,
      );
      if (i >= 5) {
        reply.raw.write(`data: ${JSON.stringify({ type: "done", ok: true })}\n\n`);
        clearInterval(timer);
        reply.raw.end();
      }
    }, 500);
    req.raw.on("close", () => clearInterval(timer));
  });
}
