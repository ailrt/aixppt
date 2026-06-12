import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { STAGES } from "@aixppt/shared";
import { api } from "../api/client";

export default function ProjectList() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");

  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: api.listProjects,
  });
  const { data: cli } = useQuery({ queryKey: ["cli"], queryFn: api.cliHealth });

  const create = useMutation({
    mutationFn: api.createProject,
    onSuccess: (p) => navigate(`/project/${p.id}`),
  });
  const remove = useMutation({
    mutationFn: api.deleteProject,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });

  return (
    <div className="mx-auto max-w-5xl px-8 py-10">
      <header className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--mck-primary)]">
            AIXPPT 工作台
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            端到端 AI 咨询级 PPT 生成 · Claude Code + Codex 订阅驱动
          </p>
        </div>
        <div className="flex gap-3 text-xs">
          <span className={cli?.claude.ok ? "text-emerald-600" : "text-red-500"}>
            ● claude {cli?.claude.ok ? "就绪" : "未就绪"}
          </span>
          <span className={cli?.codex.ok ? "text-emerald-600" : "text-red-500"}>
            ● codex {cli?.codex.ok ? "就绪" : "未就绪"}
          </span>
        </div>
      </header>

      <div className="mb-8 flex gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && title.trim()) create.mutate(title.trim());
          }}
          placeholder="新项目名称，如：运营商AI价值链布局"
          className="w-96 rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-[var(--mck-accent)] focus:outline-none"
        />
        <button
          onClick={() => title.trim() && create.mutate(title.trim())}
          disabled={!title.trim() || create.isPending}
          className="rounded-lg bg-[var(--mck-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
        >
          新建项目
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {projects.map((p) => {
          const approved = STAGES.filter(
            (s) => p.stages[s]?.status === "approved",
          ).length;
          return (
            <Link
              key={p.id}
              to={`/project/${p.id}`}
              className="group rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-[var(--mck-accent)] hover:shadow"
            >
              <div className="flex items-start justify-between">
                <h2 className="font-semibold text-gray-800 group-hover:text-[var(--mck-accent)]">
                  {p.title}
                </h2>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    if (confirm(`删除项目「${p.title}」？`)) remove.mutate(p.id);
                  }}
                  className="text-xs text-gray-300 hover:text-red-500"
                >
                  删除
                </button>
              </div>
              <div className="mt-3 flex gap-1">
                {STAGES.map((s) => {
                  const st = p.stages[s]?.status ?? "pending";
                  const color =
                    st === "approved"
                      ? "bg-emerald-400"
                      : st === "review"
                        ? "bg-amber-400"
                        : st === "running"
                          ? "bg-blue-400 animate-pulse"
                          : st === "error"
                            ? "bg-red-400"
                            : st === "stale"
                              ? "bg-yellow-300"
                              : "bg-gray-200";
                  return (
                    <span key={s} className={`h-1.5 flex-1 rounded ${color}`} />
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-gray-400">
                {approved}/{STAGES.length} 阶段完成 ·{" "}
                {new Date(p.updatedAt).toLocaleString("zh-CN")}
              </p>
            </Link>
          );
        })}
        {projects.length === 0 && (
          <p className="col-span-2 py-16 text-center text-sm text-gray-400">
            还没有项目，新建一个开始
          </p>
        )}
      </div>
    </div>
  );
}
