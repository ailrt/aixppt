import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProjectMeta, Storyline, StorylinePage } from "@aixppt/shared";
import { api } from "../api/client";
import { useRunStream } from "../api/useRunStream";
import { StreamConsole } from "../components/StreamConsole";

export default function StorylinePanel({ project }: { project: ProjectMeta }) {
  const qc = useQueryClient();
  const stage = project.stages.storyline;
  const [feedback, setFeedback] = useState("");

  const { data: storyline } = useQuery({
    queryKey: ["storyline", project.id],
    queryFn: () => api.getStoryline(project.id),
    enabled: stage.status === "review" || stage.status === "approved" || stage.status === "stale",
  });

  const stream = useRunStream(stage.status === "running" ? stage.lastRunId : null);
  useEffect(() => {
    if (stream.done) {
      qc.invalidateQueries({ queryKey: ["project", project.id] });
      qc.invalidateQueries({ queryKey: ["storyline", project.id] });
    }
  }, [stream.done]);

  const run = useMutation({
    mutationFn: (fb?: string) => api.runStage(project.id, "storyline", fb),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["project", project.id] }),
  });
  const approve = useMutation({
    mutationFn: () => api.approveStage(project.id, "storyline"),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["project", project.id] }),
  });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">
            Storyline 故事线
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            麦肯锡合伙人 persona · SCQA 结构 · 先故事线，再 PPT
          </p>
        </div>
        <div className="flex gap-2">
          {(stage.status === "pending" || stage.status === "error") && (
            <button onClick={() => run.mutate(undefined)} className="btn-primary">
              生成 Storyline
            </button>
          )}
          {(stage.status === "review" || stage.status === "stale") && (
            <button onClick={() => approve.mutate()} className="btn-primary">
              确认，进入评审 →
            </button>
          )}
        </div>
      </div>

      {stage.status === "error" && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          {stage.error}
        </div>
      )}

      {stage.status === "running" && (
        <div className="mt-6">
          <StreamConsole stream={stream} />
        </div>
      )}

      {storyline && stage.status !== "running" && (
        <>
          <ScqaCard storyline={storyline} />
          <PageCards
            storyline={storyline}
            onSave={(s) => api.putStoryline(project.id, s)}
          />
          {(stage.status === "review" || stage.status === "approved") && (
            <div className="mt-6 rounded-xl border border-gray-200 bg-white p-4">
              <p className="mb-2 text-sm font-medium text-gray-700">
                不满意？描述问题让 AI 重做：
              </p>
              <div className="flex gap-2">
                <input
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="如：开头太平铺直叙，把最大的机会数字放到第一页"
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[var(--mck-accent)] focus:outline-none"
                />
                <button
                  onClick={() => {
                    run.mutate(feedback || undefined);
                    setFeedback("");
                  }}
                  className="rounded-lg border border-[var(--mck-accent)] px-4 py-2 text-sm text-[var(--mck-accent)] hover:bg-blue-50"
                >
                  重新生成
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <style>{`.btn-primary{border-radius:0.5rem;background:var(--mck-accent);padding:0.5rem 1.25rem;font-size:0.875rem;font-weight:500;color:#fff}.btn-primary:hover{opacity:.9}`}</style>
    </div>
  );
}

function ScqaCard({ storyline }: { storyline: Storyline }) {
  const items: [string, string][] = [
    ["S 情境", storyline.scqa.situation],
    ["C 冲突", storyline.scqa.complication],
    ["Q 问题", storyline.scqa.question],
    ["A 答案", storyline.scqa.answer],
  ];
  return (
    <div className="mt-6 grid grid-cols-2 gap-3">
      {items.map(([k, v]) => (
        <div key={k} className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="text-xs font-semibold text-[var(--mck-accent)]">{k}</div>
          <p className="mt-1 text-sm leading-relaxed text-gray-700">{v}</p>
        </div>
      ))}
    </div>
  );
}

function PageCards({
  storyline,
  onSave,
}: {
  storyline: Storyline;
  onSave: (s: Storyline) => void;
}) {
  const [pages, setPages] = useState<StorylinePage[]>(storyline.pages);
  useEffect(() => setPages(storyline.pages), [storyline]);

  const update = (i: number, patch: Partial<StorylinePage>) => {
    const next = pages.map((p, j) => (j === i ? { ...p, ...patch } : p));
    setPages(next);
  };
  const persist = () => onSave({ ...storyline, pages });

  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-600">
          逐页大纲（v{storyline.version}，可直接编辑）
        </h3>
        <span className="text-xs text-gray-400">{pages.length} 页</span>
      </div>
      {pages.map((p, i) => (
        <details
          key={i}
          className="group rounded-xl border border-gray-200 bg-white"
        >
          <summary className="flex cursor-pointer items-center gap-3 px-4 py-3">
            <span className="text-xs font-bold text-gray-300">P{p.no}</span>
            <input
              value={p.title}
              onChange={(e) => update(i, { title: e.target.value })}
              onBlur={persist}
              onClick={(e) => e.preventDefault()}
              className="flex-1 bg-transparent text-sm font-medium text-gray-800 focus:outline-none"
            />
          </summary>
          <div className="space-y-3 border-t border-gray-100 px-4 py-3 text-sm">
            <div>
              <span className="text-xs font-semibold text-gray-400">核心观点</span>
              <textarea
                value={p.keyMessage}
                onChange={(e) => update(i, { keyMessage: e.target.value })}
                onBlur={persist}
                rows={2}
                className="mt-1 w-full rounded border border-gray-200 p-2 text-sm focus:border-[var(--mck-accent)] focus:outline-none"
              />
            </div>
            <div>
              <span className="text-xs font-semibold text-gray-400">
                支撑事实（每行一条）
              </span>
              <textarea
                value={p.supportingFacts.join("\n")}
                onChange={(e) =>
                  update(i, { supportingFacts: e.target.value.split("\n") })
                }
                onBlur={persist}
                rows={Math.max(2, p.supportingFacts.length)}
                className="mt-1 w-full rounded border border-gray-200 p-2 text-sm focus:border-[var(--mck-accent)] focus:outline-none"
              />
            </div>
            <div className="text-xs text-gray-500">
              建议图表：{p.suggestedVisual}
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}
