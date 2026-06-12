import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProjectMeta } from "@aixppt/shared";
import { api } from "../api/client";

export default function MaterialsPanel({ project }: { project: ProjectMeta }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const { data: files = [] } = useQuery({
    queryKey: ["materials", project.id],
    queryFn: () => api.listMaterials(project.id),
  });

  const refresh = () =>
    qc.invalidateQueries({ queryKey: ["materials", project.id] });
  const upload = useMutation({
    mutationFn: (fl: FileList) => api.uploadMaterials(project.id, fl),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (name: string) => api.deleteMaterial(project.id, name),
    onSuccess: refresh,
  });

  return (
    <div className="mx-auto max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-800">资料收集</h2>
      <p className="mt-1 text-sm text-gray-500">
        财报数据、行业报告摘录、专家观点、内部调研——AI 不能代替资料收集。
        支持 .md / .txt / .csv / .json（文本内容会注入后续生成的上下文）。
      </p>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files.length) upload.mutate(e.dataTransfer.files);
        }}
        onClick={() => fileRef.current?.click()}
        className="mt-6 cursor-pointer rounded-xl border-2 border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-400 transition hover:border-[var(--mck-accent)] hover:text-[var(--mck-accent)]"
      >
        拖拽文件到这里，或点击选择
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          accept=".md,.txt,.csv,.json,.tsv"
          onChange={(e) => e.target.files?.length && upload.mutate(e.target.files)}
        />
      </div>

      <ul className="mt-4 space-y-2">
        {files.map((f) => (
          <li
            key={f.name}
            className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm"
          >
            <div>
              <span className="font-medium text-gray-700">{f.name}</span>
              <span className="ml-3 text-xs text-gray-400">
                {(f.size / 1024).toFixed(1)} KB
                {f.chars === 0 && "（非文本，不注入上下文）"}
              </span>
            </div>
            <button
              onClick={() => remove.mutate(f.name)}
              className="text-xs text-gray-300 hover:text-red-500"
            >
              删除
            </button>
          </li>
        ))}
        {files.length === 0 && (
          <li className="py-6 text-center text-xs text-gray-400">
            暂无资料（也可以跳过此阶段，AI 将基于行业常识生成并标注待核实项）
          </li>
        )}
      </ul>
    </div>
  );
}
