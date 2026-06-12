import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

interface PromptTpl {
  name: string;
  content: string;
}

interface Config {
  providers: Record<string, string | string[]>;
  models: Record<string, string>;
}

const STAGE_PROVIDERS = ["storyline", "challenge", "revise", "deck", "refine"];

export function SettingsDrawer({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { data: prompts = [] } = useQuery<PromptTpl[]>({
    queryKey: ["prompts"],
    queryFn: async () => (await fetch("/api/prompts")).json(),
  });
  const { data: config } = useQuery<Config>({
    queryKey: ["config"],
    queryFn: async () => (await fetch("/api/config")).json(),
  });

  const [sel, setSel] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const tpl = prompts.find((p) => p.name === sel);
    if (tpl) setContent(tpl.content);
  }, [sel, prompts]);

  const savePrompt = async () => {
    if (!sel) return;
    await fetch(`/api/prompts/${sel}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    qc.invalidateQueries({ queryKey: ["prompts"] });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const setProvider = async (stage: string, provider: string) => {
    if (!config) return;
    const next = {
      ...config,
      providers: { ...config.providers, [stage]: provider },
    };
    await fetch("/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    qc.setQueryData(["config"], next);
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <div className="flex w-[560px] flex-col overflow-y-auto bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">设置</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>

        <h3 className="mt-6 text-sm font-semibold text-gray-700">阶段执行者</h3>
        <p className="mt-1 text-xs text-gray-400">
          Codex 配额不足时可全部切到 claude
        </p>
        <div className="mt-2 space-y-2">
          {config &&
            STAGE_PROVIDERS.map((stage) => (
              <div key={stage} className="flex items-center justify-between text-sm">
                <span className="text-gray-600">{stage}</span>
                <select
                  value={String(config.providers[stage] ?? "claude")}
                  onChange={(e) => setProvider(stage, e.target.value)}
                  className="rounded border border-gray-300 px-2 py-1 text-sm"
                >
                  <option value="claude">claude</option>
                  <option value="codex">codex</option>
                </select>
              </div>
            ))}
        </div>

        <h3 className="mt-8 text-sm font-semibold text-gray-700">Prompt 模板</h3>
        <p className="mt-1 text-xs text-gray-400">
          修改保存为用户级覆盖（~/.aixppt/prompts），影响所有项目
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {prompts.map((p) => (
            <button
              key={p.name}
              onClick={() => setSel(p.name)}
              className={`rounded px-2.5 py-1 text-xs ${
                sel === p.name
                  ? "bg-[var(--mck-accent)] text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
        {sel && (
          <>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={18}
              className="mt-3 w-full rounded-lg border border-gray-300 p-3 font-mono text-xs focus:border-[var(--mck-accent)] focus:outline-none"
            />
            <div className="mt-2 flex items-center justify-end gap-3">
              {saved && <span className="text-xs text-emerald-600">已保存 ✓</span>}
              <button
                onClick={savePrompt}
                className="rounded-lg bg-[var(--mck-accent)] px-4 py-1.5 text-sm text-white hover:opacity-90"
              >
                保存模板
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
