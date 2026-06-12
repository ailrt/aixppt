import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuditResult, ProjectMeta } from "@aixppt/shared";
import { api } from "../api/client";
import { useRunStream } from "../api/useRunStream";
import { StreamConsole } from "../components/StreamConsole";
import { useWorkbench } from "../stores/workbench";

async function getAudit(id: string): Promise<AuditResult | null> {
  const r = await fetch(`/api/projects/${id}/audit`);
  return r.ok ? r.json() : null;
}

const DIM_LABEL: Record<string, string> = {
  strategy: "战略",
  data: "数据",
  executive: "高管",
  logic: "逻辑",
};

export default function AuditPanel({ project }: { project: ProjectMeta }) {
  const qc = useQueryClient();
  const stage = project.stages.audit;
  const { setPendingRefine, navigate } = useWorkbench();

  const { data: audit } = useQuery({
    queryKey: ["audit", project.id],
    queryFn: () => getAudit(project.id),
    enabled: ["review", "approved", "stale"].includes(stage.status),
  });

  const stream = useRunStream(stage.status === "running" ? stage.lastRunId : null);
  useEffect(() => {
    if (stream.done) {
      qc.invalidateQueries({ queryKey: ["project", project.id] });
      qc.invalidateQueries({ queryKey: ["audit", project.id] });
    }
  }, [stream.done]);

  const run = useMutation({
    mutationFn: () => api.runStage(project.id, "audit"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", project.id] }),
  });
  const approve = useMutation({
    mutationFn: () => api.approveStage(project.id, "audit"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", project.id] }),
  });

  const toggleResolved = (idx: number) => {
    if (!audit) return;
    const next = {
      ...audit,
      comments: audit.comments.map((c, i) =>
        i === idx ? { ...c, resolved: !c.resolved } : c,
      ),
    };
    void fetch(`/api/projects/${project.id}/audit`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    qc.setQueryData(["audit", project.id], next);
  };

  const toRefine = (slideId: string | null, fixHint?: string, comment?: string) => {
    if (!slideId) return;
    setPendingRefine({ slideId, instruction: fixHint || comment || "" });
    navigate("refine");
  };

  const refineReady = project.stages.refine.status === "approved";
  const issues = audit?.comments.filter((c) => !c.pass) ?? [];
  const unresolved = issues.filter((c) => !c.resolved).length;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">交叉审核</h2>
          <p className="mt-1 text-sm text-gray-500">
            战略 / 数据 / 高管 / 逻辑 四维清单 · 批注可一键转精修指令
          </p>
        </div>
        <div className="flex gap-2">
          {(stage.status === "pending" || stage.status === "error") && (
            <button
              onClick={() => run.mutate()}
              disabled={!refineReady}
              title={refineReady ? "" : "请先完成精修"}
              className="rounded-lg bg-[var(--mck-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
            >
              发起审核
            </button>
          )}
          {(stage.status === "review" || stage.status === "stale") && (
            <>
              <button
                onClick={() => run.mutate()}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
              >
                重新审核
              </button>
              <button
                onClick={() => approve.mutate()}
                className="rounded-lg bg-[var(--mck-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                审核通过，去导出 →
              </button>
            </>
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

      {audit && stage.status !== "running" && (
        <>
          <div className="mt-6 whitespace-pre-wrap rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-700">
            {audit.summary}
          </div>
          <p className="mt-4 text-xs text-gray-400">
            {issues.length} 条问题，{unresolved} 条未解决
          </p>
          <div className="mt-2 space-y-2">
            {audit.comments.map((c, i) =>
              c.pass ? null : (
                <div
                  key={i}
                  className={`rounded-xl border bg-white p-4 ${
                    c.resolved ? "border-gray-100 opacity-50" : "border-gray-200"
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded bg-gray-100 px-1.5 py-0.5 font-medium text-gray-600">
                      {DIM_LABEL[c.dimension] ?? c.dimension}
                    </span>
                    <span className="text-gray-400">
                      {c.slideId ? `页 ${c.slideId}` : "整体"} · 审核者 {c.checker}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-gray-800">{c.comment}</p>
                  {c.fixHint && (
                    <p className="mt-1.5 rounded bg-gray-50 p-2 text-xs text-gray-600">
                      💡 {c.fixHint}
                    </p>
                  )}
                  <div className="mt-2 flex gap-2 text-xs">
                    {c.slideId && (
                      <button
                        onClick={() => toRefine(c.slideId, c.fixHint, c.comment)}
                        className="rounded border border-[var(--mck-accent)] px-2.5 py-1 text-[var(--mck-accent)] hover:bg-blue-50"
                      >
                        转为精修指令 →
                      </button>
                    )}
                    <button
                      onClick={() => toggleResolved(i)}
                      className="rounded border border-gray-200 px-2.5 py-1 text-gray-500 hover:bg-gray-50"
                    >
                      {c.resolved ? "取消已解决" : "标记已解决"}
                    </button>
                  </div>
                </div>
              ),
            )}
          </div>
        </>
      )}
    </div>
  );
}
