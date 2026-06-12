import type { FastifyInstance } from "fastify";
import { execa } from "execa";

async function probeCli(cmd: string, args: string[]) {
  try {
    const { stdout } = await execa(cmd, args, {
      timeout: 15_000,
      windowsHide: true,
    });
    return { ok: true, version: stdout.trim().split("\n")[0] };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", async () => ({ ok: true, ts: new Date().toISOString() }));

  app.get("/health/cli", async () => {
    const [claude, codex] = await Promise.all([
      probeCli("claude", ["--version"]),
      probeCli("codex", ["--version"]),
    ]);
    return { claude, codex };
  });
}
