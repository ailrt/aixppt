/**
 * 探针 1：claude -p stream-json 事件格式实测
 * 运行：node probes/probe-claude-stream.mjs
 * 输出：probes/out/claude-stream.jsonl + 控制台事件类型统计
 */
import { execa } from "execa";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "out");
fs.mkdirSync(OUT, { recursive: true });

const prompt = "请用一句话回答：什么是 SCQA 结构？（中文回答，测试编码）";

console.log("[probe] spawning claude -p stream-json ...");
const started = Date.now();

const proc = execa(
  "claude",
  [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--include-partial-messages",
    "--setting-sources",
    "",
    "--disallowedTools",
    "Bash,Edit,Write,WebSearch,WebFetch",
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
fs.writeFileSync(path.join(OUT, "claude-stream.jsonl"), stdout ?? "");
if (stderr) fs.writeFileSync(path.join(OUT, "claude-stream.stderr.txt"), stderr);

const lines = (stdout ?? "").split("\n").filter((l) => l.trim());
const typeCount = {};
let sessionId = null;
let finalText = null;
for (const line of lines) {
  try {
    const ev = JSON.parse(line);
    const key = ev.type + (ev.subtype ? `:${ev.subtype}` : "") + (ev.event?.type ? `/${ev.event.type}` : "");
    typeCount[key] = (typeCount[key] ?? 0) + 1;
    if (ev.session_id) sessionId = ev.session_id;
    if (ev.type === "result") finalText = ev.result;
  } catch {
    typeCount["<non-json>"] = (typeCount["<non-json>"] ?? 0) + 1;
  }
}
console.log("[probe] event types:", JSON.stringify(typeCount, null, 2));
console.log("[probe] session_id:", sessionId);
console.log("[probe] final result text:", finalText);
console.log("[probe] full dump in probes/out/claude-stream.jsonl");
