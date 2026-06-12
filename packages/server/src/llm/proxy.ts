import { execaSync } from "execa";

/**
 * Anthropic API 在本地区需走代理（见 docs/decisions.md §1）。
 * 优先级：AIXPPT_PROXY > 进程已有 HTTPS_PROXY > Windows 系统代理注册表。
 */
let cached: string | null | undefined;

export function detectProxy(): string | null {
  if (cached !== undefined) return cached;

  const fromEnv =
    process.env.AIXPPT_PROXY ??
    process.env.HTTPS_PROXY ??
    process.env.https_proxy ??
    process.env.HTTP_PROXY ??
    process.env.http_proxy;
  if (fromEnv) {
    cached = fromEnv;
    return cached;
  }

  if (process.platform === "win32") {
    try {
      const { stdout } = execaSync("reg", [
        "query",
        "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings",
      ]);
      const enabled = /ProxyEnable\s+REG_DWORD\s+0x1/.test(stdout);
      const m = stdout.match(/ProxyServer\s+REG_SZ\s+(\S+)/);
      if (enabled && m) {
        const server = m[1].includes("=")
          ? (m[1].match(/https?=([^;]+)/)?.[1] ?? null)
          : m[1];
        cached = server ? `http://${server.replace(/^https?:\/\//, "")}` : null;
        return cached;
      }
    } catch {
      // 注册表读取失败则视为无代理
    }
  }
  cached = null;
  return cached;
}

/** 子进程环境：注入代理（不覆盖已有值） */
export function childEnv(): NodeJS.ProcessEnv {
  const proxy = detectProxy();
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (proxy) {
    env.HTTPS_PROXY ??= proxy;
    env.HTTP_PROXY ??= proxy;
  }
  // 嵌套会话标记可能干扰 CLI 行为，统一清除
  delete env.CLAUDECODE;
  delete env.CLAUDE_CODE_CHILD_SESSION;
  delete env.CLAUDE_CODE_SESSION_ID;
  delete env.CLAUDE_CODE_ENTRYPOINT;
  return env;
}
