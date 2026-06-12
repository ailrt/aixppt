/**
 * 探针 3：两个 CLI 的 JSON Schema 约束输出实测
 * 运行：node probes/probe-json-schema.mjs [claude|codex|both]
 */
import { execa } from "execa";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "out");
fs.mkdirSync(OUT, { recursive: true });

const schema = {
  type: "object",
  properties: {
    issues: {
      type: "array",
      items: {
        type: "object",
        properties: {
          severity: { type: "string", enum: ["critical", "major", "suggestion"] },
          issue: { type: "string" },
          suggestion: { type: "string" },
        },
        required: ["severity", "issue", "suggestion"],
        additionalProperties: false,
      },
    },
  },
  required: ["issues"],
  additionalProperties: false,
};

const prompt =
  "请挑战以下论点并以 JSON 输出 2 条 issues：『运营商做大模型训练比做推理算力托管更有前途』。中文回答。";

const target = process.argv[2] ?? "both";

if (target === "claude" || target === "both") {
  console.log("\n=== claude --json-schema ===");
  const { stdout, exitCode } = await execa(
    "claude",
    [
      "-p",
      "--output-format",
      "json",
      "--setting-sources",
      "",
      "--disallowedTools",
      "Bash,Edit,Write,WebSearch,WebFetch",
      "--json-schema",
      JSON.stringify(schema),
    ],
    { input: prompt, timeout: 180_000, windowsHide: true, encoding: "utf8", reject: false },
  );
  fs.writeFileSync(path.join(OUT, "claude-schema.json"), stdout ?? "");
  console.log("[claude] exit:", exitCode);
  try {
    const wrapper = JSON.parse(stdout);
    console.log("[claude] wrapper keys:", Object.keys(wrapper));
    const payload = wrapper.structured_output ?? wrapper.result ?? wrapper;
    const parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
    console.log("[claude] parsed OK, issues:", parsed.issues?.length);
    console.log(JSON.stringify(parsed, null, 2).slice(0, 800));
  } catch (e) {
    console.log("[claude] PARSE FAIL:", e.message, "\nraw head:", (stdout ?? "").slice(0, 400));
  }
}

if (target === "codex" || target === "both") {
  console.log("\n=== codex --output-schema ===");
  const schemaFile = path.join(OUT, "schema.json");
  fs.writeFileSync(schemaFile, JSON.stringify(schema));
  const lastFile = path.join(OUT, "codex-schema-last.txt");
  const { exitCode } = await execa(
    "codex",
    [
      "exec",
      "-s",
      "read-only",
      "--skip-git-repo-check",
      "--output-schema",
      schemaFile,
      "-o",
      lastFile,
      "-",
    ],
    { input: prompt, timeout: 180_000, windowsHide: true, encoding: "utf8", reject: false },
  );
  console.log("[codex] exit:", exitCode);
  try {
    const raw = fs.readFileSync(lastFile, "utf8");
    const parsed = JSON.parse(raw);
    console.log("[codex] parsed OK, issues:", parsed.issues?.length);
    console.log(JSON.stringify(parsed, null, 2).slice(0, 800));
  } catch (e) {
    console.log("[codex] PARSE FAIL:", e.message);
  }
}
