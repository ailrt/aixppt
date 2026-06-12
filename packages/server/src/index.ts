import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import path from "node:path";
import fs from "node:fs";
import { registerRoutes } from "./routes/index.js";
import { PROJECTS_DIR, REPO_ROOT } from "./paths.js";

export { PROJECTS_DIR, REPO_ROOT };

const PORT = Number(process.env.AIXPPT_PORT ?? 7126);

async function main() {
  fs.mkdirSync(PROJECTS_DIR, { recursive: true });

  const app = Fastify({ logger: { level: "info" } });
  await app.register(cors, { origin: true });
  await app.register(multipart, {
    limits: { fileSize: 50 * 1024 * 1024 },
  });

  // 生产模式：托管 client 构建产物
  const clientDist = path.join(REPO_ROOT, "packages", "client", "dist");
  if (fs.existsSync(clientDist)) {
    await app.register(fastifyStatic, { root: clientDist });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith("/api/")) {
        reply.code(404).send({ error: "not found" });
      } else {
        reply.sendFile("index.html");
      }
    });
  }

  await registerRoutes(app);

  await app.listen({ port: PORT, host: "127.0.0.1" });
  app.log.info(`aixppt server: http://127.0.0.1:${PORT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
