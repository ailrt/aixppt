import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ChallengeIssue,
  ChallengeResult,
  IssueSeverity,
  ProjectMeta,
} from "@aixppt/shared";
import { api } from "../api/client";
import { useRunStream } from "../api/useRunStream";
import { StreamConsole } from "../components/StreamConsole";

const SEV_STYLE: Record<IssueSeverity, { badge: string; label: string }> = {
  critical: { badge: "bg-red-100 text-red-700", label: "致命" },
  major: { badge: "bg-amber-100 text-amber-700", label: "重要" },
  suggestion: { badge: "bg-blue-50 text-blue-600", label: "建议" },
};

export default function ChallengePanel({ project }: { project: ProjectMeta }) {
  const qc = useQueryClient();
  const stage = project.stages.challenge;

  const { data: challenge } = useQuery({
    queryKey: ["challenge", project.id],
    queryFn: () => api.getChallenge(project.id),
    enabled: ["review", "approved", "stale"].includes(stage.status),
  });

  const stream = useRunStream(stage.status === "running" ? stage.lastRunId : null);
  useEffect(() => {
    if (stream.done) {
      qc.invalidateQueries({ queryKey: ["project", project.id] });
      qc.invalidateQueries({ queryKey: ["challenge", project.id] });
    }
  }, [stream.done]);

  const run = useMutation({
    mutationFn: () => api.runStage(project.id, "challenge"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", project.id] }),
  });
  const approve = useMutation({
    mutationFn: () => api.approveStage(project.id, "challenge"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", project.id] }),
  });

  const storylineReady = ["approved"].includes(project.stages.storyline.status);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">挑战评审</h2>
          <p className="mt-1 text-sm text-gray-500">
            BCG 董事总经理 persona · 红队挑战 · 勾选要采纳的意见
          </p>
        </div>
        <div className="flex gap-2">
          {(stage.status === "pending" || stage.status === "error") && (
            <button
              onClick={() => run.mutate()}
              disabled={!storylineReady}
              title={storylineReady ? "" : "请先确认 storyline"}
              className="rounded-lg bg-[var(--mck-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
            >
              发起评审
            </button>
          )}
          {(stage.status === "review" || stage.status === "stale") && (
            <button
              onClick={() => approve.mutate()}
              className="rounded-lg bg-[var(--mck-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              确认勾选，进入修订 →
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

      {challenge && stage.status !== "running" && (
        <IssueList
          challenge={challenge}
          onChange={(c) => {
            api.putChallenge(project.id, c);
            qc.setQueryData(["challenge", project.id], c);
          }}
        />
      )}
    </div>
  );
}

function IssueList({
  challenge,
  onChange,
}: {
  challenge: ChallengeResult;
  onChange: (c: ChallengeResult) => void;
}) {
  const [issues, setIssues] = useState<ChallengeIssue[]>(challenge.issues);
  useEffect(() => setIssues(challenge.issues), [challenge]);

  const toggle = (id: string) => {
    const next = issues.map((i) =>
      i.id === id ? { ...i, accepted: !i.accepted } : i,
    );
    setIssues(next);
    onChange({ ...challenge, issues: next });
  };
  const setNote = (id: string, note: string) => {
    const next = issues.map((i) => (i.id === id ? { ...i, userNote: note } : i));
    setIssues(next);
  };
  const persistNote = () => onChange({ ...challenge, issues });

  const groups: IssueSeverity[] = ["critical", "major", "suggestion"];
  const accepted = issues.filter((i) => i.accepted).length;

  return (
    <div className="mt-6">
      <div className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-600">
        <span className="font-semibold text-gray-800">总评：</span>
        {challenge.overallComment}
      </div>
      <p className="mt-4 text-xs text-gray-400">
        已勾选 {accepted}/{issues.length} 条进入修订
      </p>
      <div className="mt-2 space-y-3">
        {groups.map((sev) =>
          issues
            .filter((i) => i.severity === sev)
            .map((issue) => (
              <div
                key={issue.id}
                className={`rounded-xl border bg-white p-4 transition ${
                  issue.accepted ? "border-[var(--mck-accent)]" : "border-gray-200 opacity-70"
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={!!issue.accepted}
                    onChange={() => toggle(issue.id)}
                    className="mt-1 h-4 w-4 accent-[var(--mck-accent)]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs font-medium ${SEV_STYLE[sev].badge}`}
                      >
                        {SEV_STYLE[sev].label}
                      </span>
                      {issue.page != null && (
                        <span className="text-xs text-gray-400">P{issue.page}</span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-gray-800">
                      {issue.issue}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">{issue.why}</p>
                    <p className="mt-1.5 rounded bg-gray-50 p-2 text-xs text-gray-600">
                      💡 {issue.suggestion}
                    </p>
                    {issue.accepted && (
                      <input
                        value={issue.userNote ?? ""}
                        onChange={(e) => setNote(issue.id, e.target.value)}
                        onBlur={persistNote}
                        placeholder="补充你的具体要求（可选）"
                        className="mt-2 w-full rounded border border-gray-200 px-2 py-1.5 text-xs focus:border-[var(--mck-accent)] focus:outline-none"
                      />
                    )}
                  </div>
                </div>
              </div>
            )),
        )}
      </div>
    </div>
  );
}
