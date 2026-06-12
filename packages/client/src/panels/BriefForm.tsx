import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Brief, ProjectMeta } from "@aixppt/shared";
import { api } from "../api/client";

const EMPTY: Brief = {
  topic: "",
  audience: "",
  durationMinutes: 20,
  keyQuestions: ["", "", ""],
  pageTarget: 20,
  language: "zh",
  extraNotes: "",
};

export default function BriefForm({ project }: { project: ProjectMeta }) {
  const qc = useQueryClient();
  const { data: saved } = useQuery({
    queryKey: ["brief", project.id],
    queryFn: () => api.getBrief(project.id),
  });
  const [form, setForm] = useState<Brief>(EMPTY);
  useEffect(() => {
    if (saved && saved.topic) setForm({ ...EMPTY, ...saved } as Brief);
  }, [saved]);

  const save = useMutation({
    mutationFn: () =>
      api.putBrief(project.id, {
        ...form,
        keyQuestions: form.keyQuestions.filter((q) => q.trim()),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["project", project.id] });
      qc.invalidateQueries({ queryKey: ["brief", project.id] });
    },
  });

  const set = <K extends keyof Brief>(k: K, v: Brief[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const valid =
    form.topic.trim() &&
    form.audience.trim() &&
    form.keyQuestions.some((q) => q.trim());

  return (
    <div className="mx-auto max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-800">需求定义</h2>
      <p className="mt-1 text-sm text-gray-500">
        这是决定 PPT 质量最关键的一步——像麦肯锡项目启动会一样定义清楚。
      </p>

      <div className="mt-6 space-y-5 rounded-xl border border-gray-200 bg-white p-6">
        <Field label="汇报主题 *">
          <input
            value={form.topic}
            onChange={(e) => set("topic", e.target.value)}
            placeholder="如：运营商在AI价值链中的机会布局"
            className="input"
          />
        </Field>
        <Field label="受众 *">
          <input
            value={form.audience}
            onChange={(e) => set("audience", e.target.value)}
            placeholder="如：CMI 董事长、CEO 及部门总经理"
            className="input"
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="汇报时长（分钟）">
            <input
              type="number"
              value={form.durationMinutes}
              onChange={(e) => set("durationMinutes", Number(e.target.value))}
              className="input"
            />
          </Field>
          <Field label="目标页数">
            <input
              type="number"
              value={form.pageTarget}
              onChange={(e) => set("pageTarget", Number(e.target.value))}
              className="input"
            />
          </Field>
        </div>
        <Field label="必须回答的核心问题 *（CEO 视角，建议 3 个）">
          <div className="space-y-2">
            {form.keyQuestions.map((q, i) => (
              <input
                key={i}
                value={q}
                onChange={(e) => {
                  const next = [...form.keyQuestions];
                  next[i] = e.target.value;
                  set("keyQuestions", next);
                }}
                placeholder={`问题 ${i + 1}，如：AI产业链未来3年如何演进？`}
                className="input"
              />
            ))}
            <button
              onClick={() => set("keyQuestions", [...form.keyQuestions, ""])}
              className="text-xs text-[var(--mck-accent)]"
            >
              + 增加问题
            </button>
          </div>
        </Field>
        <Field label="补充说明（可选）">
          <textarea
            value={form.extraNotes}
            onChange={(e) => set("extraNotes", e.target.value)}
            rows={3}
            placeholder="特殊要求、已有结论、需要规避的话题等"
            className="input"
          />
        </Field>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-gray-400">
            {save.isSuccess && "已保存 ✓"}
          </span>
          <button
            onClick={() => save.mutate()}
            disabled={!valid || save.isPending}
            className="rounded-lg bg-[var(--mck-accent)] px-6 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
          >
            保存 Brief
          </button>
        </div>
      </div>

      <style>{`.input{width:100%;border:1px solid #d1d5db;border-radius:0.5rem;padding:0.5rem 0.75rem;font-size:0.875rem;outline:none}.input:focus{border-color:var(--mck-accent)}`}</style>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
      </span>
      {children}
    </label>
  );
}
