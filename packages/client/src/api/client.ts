import type {
  Brief,
  ChallengeResult,
  MaterialFile,
  ProjectMeta,
  Stage,
  Storyline,
} from "@aixppt/shared";

async function http<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  listProjects: () => http<ProjectMeta[]>("/api/projects"),
  createProject: (title: string) =>
    http<ProjectMeta>("/api/projects", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  getProject: (id: string) => http<ProjectMeta>(`/api/projects/${id}`),
  deleteProject: (id: string) =>
    http<{ ok: boolean }>(`/api/projects/${id}`, { method: "DELETE" }),

  getBrief: (id: string) => http<Partial<Brief>>(`/api/projects/${id}/brief`),
  putBrief: (id: string, brief: Brief) =>
    http<{ ok: boolean }>(`/api/projects/${id}/brief`, {
      method: "PUT",
      body: JSON.stringify(brief),
    }),

  listMaterials: (id: string) =>
    http<MaterialFile[]>(`/api/projects/${id}/materials`),
  uploadMaterials: async (id: string, files: FileList | File[]) => {
    const fd = new FormData();
    for (const f of files) fd.append("files", f);
    const res = await fetch(`/api/projects/${id}/materials`, {
      method: "POST",
      body: fd,
    });
    if (!res.ok) throw new Error("上传失败");
    return res.json() as Promise<{ ok: boolean; count: number }>;
  },
  deleteMaterial: (id: string, name: string) =>
    http<{ ok: boolean }>(
      `/api/projects/${id}/materials/${encodeURIComponent(name)}`,
      { method: "DELETE" },
    ),

  getStoryline: (id: string) =>
    http<Storyline | null>(`/api/projects/${id}/storyline`),
  putStoryline: (id: string, s: Storyline) =>
    http<{ ok: boolean }>(`/api/projects/${id}/storyline`, {
      method: "PUT",
      body: JSON.stringify(s),
    }),
  getChallenge: (id: string) =>
    http<ChallengeResult | null>(`/api/projects/${id}/challenge`),
  putChallenge: (id: string, c: ChallengeResult) =>
    http<{ ok: boolean }>(`/api/projects/${id}/challenge`, {
      method: "PUT",
      body: JSON.stringify(c),
    }),

  runStage: (id: string, stage: Stage, feedback?: string) =>
    http<{ ok: boolean }>(`/api/projects/${id}/stages/${stage}/run`, {
      method: "POST",
      body: JSON.stringify({ feedback }),
    }),
  approveStage: (id: string, stage: Stage) =>
    http<{ ok: boolean }>(`/api/projects/${id}/stages/${stage}/approve`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  reopenStage: (id: string, stage: Stage) =>
    http<{ ok: boolean }>(`/api/projects/${id}/stages/${stage}/reopen`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  cancelRun: (runId: string) =>
    http<{ ok: boolean }>(`/api/runs/${runId}/cancel`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  autoRun: (id: string) =>
    http<{ ok: boolean }>(`/api/projects/${id}/auto-run`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  stopAutoRun: (id: string) =>
    http<{ ok: boolean }>(`/api/projects/${id}/auto-run/stop`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  cliHealth: () =>
    http<{
      claude: { ok: boolean; version?: string };
      codex: { ok: boolean; version?: string };
    }>("/api/health/cli"),
};
