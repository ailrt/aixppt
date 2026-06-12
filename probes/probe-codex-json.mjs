/**
 * 探针 2：codex exec --json 事件格式实测
 * 运行：node probes/probe-codex-json.mjs
 * 输出：probes/out/codex-events.jsonl + codex-last.txt
 */
import { execa } from "execa";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "out");
fs.mkdirSync(OUT, { recursive: true });
const lastMsgFile = path.join(OUT, "codex-last.txt");

const prompt = "请用一句话回答：什么是金字塔原理？（中文回答，测试编码）";

console.log("[probe] spawning codex exec --json ...");
const started = Date.now();

const proc = execa(
  "codex",
  [
    "exec",
    "--json",
    "-s",
    "read-only",
    "--skip-git-repo-check",
    "-o",
    lastMsgFile,
    "-",
  ],
  {
    input: prompt,
    timeout: 180_000,
    windowsHide: true,
    encoding: "utf8",
    reject: false,
  },
);

const { stdout, stderr, exitCode } = await proc;
console.log(`[probe] exit=${exitCode} elapsed=${Date.now() - started}ms`);
fs.writeFileSync(path.join(OUT, "codex-events.jsonl"), stdout ?? "");
if (stderr) fs.writeFileSync(path.join(OUT, "codex-events.stderr.txt"), stderr);

const lines = (stdout ?? "").split("\n").filter((l) => l.trim());
const typeCount = {};
let sessionId = null;
for (const line of lines) {
  try {
    const ev = JSON.parse(line);
    const t = ev.type ?? ev.msg?.type ?? "<unknown>";
    typeCount[t] = (typeCount[t] ?? 0) + 1;
    // 常见位置猜测：探针目的就是确认真实字段
    sessionId =
      ev.session_id ?? ev.thread_id ?? ev.msg?.session_id ?? sessionId;
    if (t.includes("session") || t.includes("thread")) {
      console.log("[probe] session-ish event:", line.slice(0, 300));
    }
  } catch {
    typeCount["<non-json>"] = (typeCount["<non-json>"] ?? 0) + 1;
  }
}
console.log("[probe] event types:", JSON.stringify(typeCount, null, 2));
console.log("[probe] session/thread id guess:", sessionId);
console.log(
  "[probe] -o last message file:",
  fs.existsSync(lastMsgFile) ? fs.readFileSync(lastMsgFile, "utf8") : "<missing>",
);
