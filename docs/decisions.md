# CLI 实测结论与工程决策（2026-06-12）

## 1. 代理是硬前提（最高优先级）

本机访问 Anthropic API 必须走代理。系统代理：`127.0.0.1:10808`（注册表
`HKCU:\...\Internet Settings` → ProxyEnable=1, ProxyServer=127.0.0.1:10808）。

- 直连时 `claude -p` 报 `Failed to authenticate. API Error: 403 Request not allowed`
  （Anthropic 拒绝该地区 IP），与 `--setting-sources`、模型名、嵌套会话均无关。
- **适配层必须为子进程注入 `HTTP_PROXY`/`HTTPS_PROXY`**：优先取本进程环境变量，
  否则读 Windows 系统代理注册表自动检测，可用 `AIXPPT_PROXY` 覆盖。
- codex（Rust）疑似自带系统代理支持，无代理环境下也能成功，但统一注入无害
  （本地代理客户端全协议转发）。

## 2. claude -p stream-json 事件格式（2.1.175 实测）

每行一个 JSON，关键事件：

| type | 说明 |
|---|---|
| `system` subtype=`init` | 含 `session_id`、`model`、`tools`；带 `--json-schema` 时 tools 含 `StructuredOutput` |
| `stream_event` | 内嵌 Anthropic SSE：`event.type` = `message_start` / `content_block_delta`（增量文本在 `event.delta.text`）/ `message_stop` 等 |
| `assistant` | 完整 assistant 消息 |
| `rate_limit_event` | 限额信息，可忽略 |
| `result` subtype=`success` | `result`（最终文本）、`session_id`、`structured_output`（--json-schema 时的结构化产物）、`is_error`、`total_cost_usd` |

要点：
- `--json-schema '<schema字符串>'` 有效：**结构化 JSON 在 result 事件的 `structured_output` 字段**，
  `result` 字段仍是自然语言文本。实测严格符合 schema（enum/required 都遵守）。
- `--setting-sources ""` 不影响 OAuth 订阅鉴权（代理就绪时正常工作）。**禁用 `--bare`**（会禁 OAuth）。
- 用户级 `settings.json` 有 `verbose: true`，导致 `--output-format json` 返回**事件数组**而非单
  result 对象 → 适配层一律用 `stream-json` 逐行解析，不依赖 json 格式。
- prompt 经 stdin 传入，UTF-8 中文直通无乱码（execa `encoding:'utf8'`）。

## 3. codex exec --json 事件格式（0.133.0 实测）

每行一个 JSON：`thread.started`（含 `thread_id`，即续接用 session id）→
`turn.started` → `item.completed`（含消息内容）→ `turn.completed`。

- `-o <file>` 落盘最终回答，**取结果优先读此文件**，JSONL 仅供流式展示。
- `--output-schema <file>` 接受 JSON Schema 文件（功能存在；配额恢复后需补测约束效果）。
- 续接：`codex exec resume <thread_id>`。
- 默认模型 gpt-5.5，sandbox read-only 生效。

## 4. Codex 配额状态（运营约束）

2026-06-12 实测：`ERROR: You've hit your usage limit... try again at Jul 8th, 2026`。
→ 阶段执行者必须**可配置**，默认全部回落 claude；codex 恢复后切回
「storyline/revise=codex，challenge/audit=claude」的 SOP 分工。

## 5. 环境坑

- **端口 5123 被「懒猫微服」(lzc-core) 占用** → server 用 7126（`AIXPPT_PORT` 可覆盖）。
- **`tsx watch` 在无 TTY 的后台环境下静默不启动子进程** → dev 脚本改用
  `node --import tsx --watch`。
- 本机 PowerShell 的 `Invoke-WebRequest` 走系统代理会干扰 localhost 测试 →
  测试用 `curl.exe --noproxy "*"`；Vite dev server 监听 IPv6 `[::1]`。
- 用户 `~/.claude/settings.json` 的 `model` 值为损坏的 `"claude-fable-5[1m]"`（混入 ANSI 码）
  → 适配层总是显式传 `--model`，不依赖用户默认。

## 6. 来自用户 cli_backend.py 的实战经验（已吸收）

- claude 的运行期错误（SSL/网络/登录失效/限额）常写到 **stdout/result 文本**而非
  stderr → 错误兜底顺序：result error 文本 > finalText > stderr。
- claude 大输出（100KB+）经固定管道缓冲在 Windows 上有崩溃先例（Python PIPE）→
  Node 侧用 execa `buffer:false` 流式逐行消费，不积压。
- codex 加 `--color never` 防 ANSI 码混入 `-o` 文件。
- claude `--allowedTools Read` + 图片绝对路径 = 零 key 视觉理解 →
  预留 `allowedTools` 参数，M6 可做「导出页渲染 PNG → claude 视觉审对齐」。
- codex `--ephemeral` 不落历史但禁 resume → 我们需要 resume（revise 阶段），不用。

## 7. E2E 联调发现（2026-06-12 晚）

- **`--json-schema` 非 100% 强制**：模型偶尔绕过 StructuredOutput 工具直接以自由 JSON 作答
  （storyline 实测一次输出了自创 shape）→ 防线第 2 层（schema 文本注入 prompt）必须实装；
  schema 中可推导字段（如页码 no）设为 optional 由系统补全。
- **扩展思考会触发 idle 误杀**：Sonnet 4.6 长思考阶段只发 `thinking_delta`（无 `delta.text`），
  适配器若只对文本增量上报事件，idle 计时器 120s 会杀掉正在思考的进程 →
  对无文本的 stream_event 必须发心跳（每 10 个发一条 status）。
- codex JSONL 事件稀疏，idle 阈值放宽到 300s。
- 孤儿 running 恢复逻辑必须用「内存活动注册表」判断，否则每次 loadMeta 都会把正在跑的阶段
  打成 error（已修）。

## 8. 适配层固定参数

claude：
```
claude -p --output-format stream-json --verbose --include-partial-messages
  --model <m> --setting-sources "" --disallowedTools "Bash,Edit,Write,WebSearch,WebFetch"
  [--resume <sessionId>] [--json-schema <schema>]    # prompt 经 stdin
```
codex：
```
codex exec --json -s read-only --skip-git-repo-check -C <projectDir>
  [-m <m>] [--output-schema <file>] -o <runDir>/last-message.txt -   # prompt 经 stdin
```
