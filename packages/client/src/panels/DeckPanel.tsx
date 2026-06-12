import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Deck, ProjectMeta } from "@aixppt/shared";
import { api } from "../api/client";
import { useRunStream } from "../api/useRunStream";
import { StreamConsole } from "../components/StreamConsole";
import { SlideCanvas } from "../deck/SlideCanvas";
import { SlideRenderer } from "../deck/SlideRenderer";

async function getDeck(id: string): Promise<Deck | null> {
  const res = await fetch(`/api/projects/${id}/deck`);
  if (!res.ok) return null;
  return res.json();
}

export default function DeckPanel({ project }: { project: ProjectMeta }) {
  const qc = useQueryClient();
  const stage = project.stages.deck;
  const [current, setCurrent] = useState(0);
  const [feedback, setFeedback] = useState("");

  const { data: deck } = useQuery({
    queryKey: ["deck", project.id],
    queryFn: () => getDeck(project.id),
    enabled: ["review", "approved", "stale"].includes(stage.status),
  });

  const stream = useRunStream(stage.status === "running" ? stage.lastRunId : null);
  useEffect(() => {
    if (stream.done) {
      qc.invalidateQueries({ queryKey: ["project", project.id] });
      qc.invalidateQueries({ queryKey: ["deck", project.id] });
    }
  }, [stream.done]);

  const run = useMutation({
    mutationFn: (fb?: string) => api.runStage(project.id, "deck", fb),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", project.id] }),
  });
  const approve = useMutation({
    mutationFn: () => api.approveStage(project.id, "deck"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", project.id] }),
  });

  const reviseReady = project.stages.revise.status === "approved";

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">Deck 生成</h2>
          <p className="mt-1 text-sm text-gray-500">
            骨架规划 → 分批逐页填充 · 麦肯锡主题实时预览
          </p>
        </div>
        <div className="flex gap-2">
          {(stage.status === "pending" || stage.status === "error") && (
            <button
              onClick={() => run.mutate(undefined)}
              disabled={!reviseReady}
              title={reviseReady ? "" : "请先完成修订"}
              className="rounded-lg bg-[var(--mck-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
            >
              生成 Deck
            </button>
          )}
          {(stage.status === "review" || stage.status === "stale") && (
            <button
              onClick={() => approve.mutate()}
              className="rounded-lg bg-[var(--mck-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              确认，进入精修 →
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
          <p className="mb-2 text-xs text-gray-500">
            生成中（骨架 + 分批逐页，10 页约需数分钟）…
          </p>
          <StreamConsole stream={stream} />
        </div>
      )}

      {deck && stage.status !== "running" && (
        <div className="mt-6 flex gap-4">
          {/* 缩略图条 */}
          <div className="w-44 shrink-0 space-y-2 overflow-y-auto" style={{ maxHeight: "70vh" }}>
            {deck.slides.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setCurrent(i)}
                className={`block w-full overflow-hidden rounded border-2 transition ${
                  current === i ? "border-[var(--mck-accent)]" : "border-gray-200"
                }`}
              >
                <SlideCanvas>
                  <SlideRenderer slide={s} pageNum={i + 1} />
                </SlideCanvas>
              </button>
            ))}
          </div>
          {/* 主预览 */}
          <div className="flex-1">
            {deck.slides[current] && (
              <SlideCanvas className="rounded-lg border border-gray-300 shadow">
                <SlideRenderer slide={deck.slides[current]} pageNum={current + 1} />
              </SlideCanvas>
            )}
            <p className="mt-2 text-center text-xs text-gray-400">
              {current + 1} / {deck.slides.length} · {deck.slides[current]?.layout}
            </p>
            {(stage.status === "review" || stage.status === "approved") && (
              <div className="mt-4 flex gap-2">
                <input
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="对整体不满意？描述问题重新生成（如：图表页太少）"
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
            )}
          </div>
        </div>
      )}
    </div>
  );
}
