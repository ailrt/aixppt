import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProjectMeta } from "@aixppt/shared";

interface ExportFile {
  name: string;
  size: number;
  mtime: string;
}

export default function ExportPanel({ project }: { project: ProjectMeta }) {
  const qc = useQueryClient();
  const { data: files = [] } = useQuery<ExportFile[]>({
    queryKey: ["exports", project.id],
    queryFn: async () => {
      const r = await fetch(`/api/projects/${project.id}/exports`);
      return r.json();
    },
  });

  const doExport = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/projects/${project.id}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!r.ok) {
        const b = await r.json().catch(() => ({}));
        throw new Error((b as { error?: string }).error ?? "导出失败");
      }
      return r.json() as Promise<{ filename: string }>;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exports", project.id] });
      qc.invalidateQueries({ queryKey: ["project", project.id] });
    },
  });

  const deckReady = ["review", "approved", "stale"].includes(
    project.stages.deck.status,
  );

  return (
    <div className="mx-auto max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-800">导出 PPTX</h2>
      <p className="mt-1 text-sm text-gray-500">
        原生可编辑 PowerPoint：文本框、图表（可改数据）、形状 · 微软雅黑
      </p>

      <div className="mt-6 rounded-xl border border-gray-200 bg-white p-6 text-center">
        <button
          onClick={() => doExport.mutate()}
          disabled={!deckReady || doExport.isPending}
          className="rounded-lg bg-[var(--mck-accent)] px-8 py-3 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
        >
          {doExport.isPending ? "导出中…" : "生成 PPTX"}
        </button>
        {!deckReady && (
          <p className="mt-2 text-xs text-gray-400">请先完成 Deck 生成</p>
        )}
        {doExport.isError && (
          <p className="mt-2 text-xs text-red-500">
            {(doExport.error as Error).message}
          </p>
        )}
      </div>

      {files.length > 0 && (
        <ul className="mt-4 space-y-2">
          {files.map((f) => (
            <li
              key={f.name}
              className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm"
            >
              <div>
                <span className="font-medium text-gray-700">{f.name}</span>
                <span className="ml-3 text-xs text-gray-400">
                  {(f.size / 1024).toFixed(0)} KB ·{" "}
                  {new Date(f.mtime).toLocaleString("zh-CN")}
                </span>
              </div>
              <a
                href={`/api/projects/${project.id}/exports/${encodeURIComponent(f.name)}`}
                className="text-[var(--mck-accent)] hover:underline"
              >
                下载
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
