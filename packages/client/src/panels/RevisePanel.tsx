import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProjectMeta } from "@aixppt/shared";
import { api } from "../api/client";
import { useRunStream } from "../api/useRunStream";
import { StreamConsole } from "../components/StreamConsole";

export default function RevisePanel({ project }: { project: ProjectMeta }) {
  const qc = useQueryClient();
  const stage = project.stages.revise;
  const [notes, setNotes] = useState("");

  const { data: challenge } = useQuery({
    queryKey: ["challenge", project.id],
    queryFn: () => api.getChallenge(project.id),
  });
  const { data: storyline } = useQuery({
    queryKey: ["storyline", project.id],
    queryFn: () => api.getStoryline(project.id),
  });

  const stream = useRunStream(stage.status === "running" ? stage.lastRunId : null);
  useEffect(() => {
    if (stream.done) {
      qc.invalidateQueries({ queryKey: ["project", project.id] });
      qc.invalidateQueries({ queryKey: ["storyline", project.id] });
    }
  }, [stream.done]);

  const run = useMutation({
    mutationFn: () => api.runStage(project.id, "revise", notes || undefined),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", project.id] }),
  });
  const approve = useMutation({
    mutationFn: () => api.approveStage(project.id, "revise"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", project.id] }),
  });

  const acceptedCount = challenge?.issues.filter((i) => i.accepted).length ?? 0;
  const challengeReady = project.stages.challenge.status === "approved";

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">修订优化</h2>
          <p className="mt-1 text-sm text-gray-500">
            续接 storyline 会话 · 落实 {acceptedCount} 条已采纳意见
          </p>
        </div>
        <div className="flex gap-2">
          {(stage.status === "pending" || stage.status === "error") && (
            <button
              onClick={() => run.mutate()}
              disabled={!challengeReady || acceptedCount === 0}
              className="rounded-lg bg-[var(--mck-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
            >
              开始修订
            </button>
          )}
          {(stage.status === "review" || stage.status === "stale") && (
            <>
              <button
                onClick={() => run.mutate()}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
              >
                再修一轮
              </button>
              <button
                onClick={() => approve.mutate()}
                className="rounded-lg bg-[var(--mck-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                确认，进入 Deck 生成 →
              </button>
            </>
          )}
        </div>
      </div>

      {!challengeReady && stage.status === "pending" && (
        <p className="mt-4 text-sm text-gray-400">请先完成挑战评审并确认勾选。</p>
      )}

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

      {stage.status === "pending" && challengeReady && (
        <div className="mt-6 rounded-xl border border-gray-200 bg-white p-4">
          <p className="mb-2 text-sm font-medium text-gray-700">补充修订要求（可选）：</p>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="如：修订时保持总页数不超过 20 页"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[var(--mck-accent)] focus:outline-none"
          />
        </div>
      )}

      {storyline && stage.status !== "running" && storyline.version > 1 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-gray-600">
            修订结果（v{storyline.version}）
          </h3>
          <div className="mt-2 space-y-2">
            {storyline.pages.map((p) => (
              <div
                key={p.no}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2.5"
              >
                <span className="mr-2 text-xs font-bold text-gray-300">
                  P{p.no}
                </span>
                <span className="text-sm font-medium text-gray-800">{p.title}</span>
                <p className="mt-0.5 pl-7 text-xs text-gray-500">{p.keyMessage}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-400">
            详细内容可回到「故事线」页查看与编辑（已是修订版）。
          </p>
        </div>
      )}
    </div>
  );
}
