# AIXPPT — 端到端 AI 咨询级 PPTX 工作台

基于本机 **Claude Code CLI** 与 **Codex CLI** 订阅（零 API Key）的麦肯锡风格 PPT 生成流水线。
GUI 借鉴 Gamma：卡片式编辑、实时预览、主题系统；导出为原生可编辑 PPTX。

## 流水线（对应麦肯锡 SOP）

```
需求定义 → 资料收集 → Storyline(SCQA) → 挑战评审(红队) → 修订
→ Deck生成(骨架+逐页) → 逐页精修(直编+AI指令) → 交叉审核(四维清单) → 导出 PPTX
```

每阶段人工把关（查看/编辑/重做/确认），也支持「一键自动全程」。

## 快速开始

```bash
npm install
npm run dev        # server: http://127.0.0.1:7126  client: http://localhost:5173
```

前提：本机已安装并登录 `claude`（Claude Code）与 `codex` CLI。
代理：访问 Anthropic 需要代理时自动读取 Windows 系统代理，也可用 `AIXPPT_PROXY` 覆盖。

## 架构

```
packages/
├── shared/    # 唯一真源：Deck zod schema · 主题 token · layout 几何（预览/导出共享）
├── server/    # Fastify · CLI 适配层(spawn+SSE) · 流水线引擎 · PptxGenJS 导出器
└── client/    # Vite+React · 阶段面板 · Gamma 式 Deck 编辑器(13 种 layout)
```

- **CLI 适配层**：`claude -p --output-format stream-json` / `codex exec --json`，
  统一归一化事件经 SSE 推流；队列、双超时（idle+hard）、进程树取消、runs/ 全量审计。
- **结构化输出四层防线**：CLI 原生 schema 约束 → schema 注入 prompt → jsonrepair 容错 →
  带 zod 错误的 re-prompt 重试。
- **所见即所得**：13 种 layout 的几何常量与主题 token 在 `shared` 包中唯一定义，
  React 预览与 PPTX 导出器各自消费同一份数据。

## 关键文档

- `docs/decisions.md` — CLI 实测事件格式、环境坑（代理/编码/进程树）、工程决策
- `aixppt.config.json` — 阶段执行者（claude/codex）与模型配置（GUI 设置抽屉可改）
- Prompt 模板：`packages/server/src/pipeline/prompts/*.md`，
  用户级覆盖放 `~/.aixppt/prompts/`，项目级放 `projects/<id>/prompts/`

## 验收工具

- `/dev/layouts` — 13 种 layout 的 fixture 全量预览
- `POST /api/dev/export-fixture` — 无 LLM 导出 fixture PPTX（probes/out/fixture.pptx）
- `probes/*.mjs` — CLI 事件格式探针（回归用）
