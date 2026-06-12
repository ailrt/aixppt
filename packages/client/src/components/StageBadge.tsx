import type { StageStatus } from "@aixppt/shared";

const STYLES: Record<StageStatus, { dot: string; label: string }> = {
  pending: { dot: "bg-gray-300", label: "待开始" },
  running: { dot: "bg-blue-500 animate-pulse", label: "运行中" },
  review: { dot: "bg-amber-500", label: "待确认" },
  approved: { dot: "bg-emerald-500", label: "已确认" },
  error: { dot: "bg-red-500", label: "出错" },
  stale: { dot: "bg-yellow-400", label: "已过期" },
};

export function StageBadge({ status }: { status: StageStatus }) {
  const s = STYLES[status];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
      <span className={`h-2 w-2 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}
