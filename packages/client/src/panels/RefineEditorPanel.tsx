import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Deck, ProjectMeta, Slide } from "@aixppt/shared";
import { api } from "../api/client";
import { SlideCanvas } from "../deck/SlideCanvas";
import { SlideRenderer } from "../deck/SlideRenderer";
import { useWorkbench } from "../stores/workbench";

async function getDeck(id: string): Promise<Deck | null> {
  const res = await fetch(`/api/projects/${id}/deck`);
  return res.ok ? res.json() : null;
}

async function putDeck(id: string, deck: Deck, snapshot = false) {
  await fetch(`/api/projects/${id}/deck${snapshot ? "?snapshot=1" : ""}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(deck),
  });
}

export default function RefineEditorPanel({ project }: { project: ProjectMeta }) {
  const qc = useQueryClient();
  const stage = project.stages.refine;
  const [current, setCurrent] = useState(0);
  const [instruction, setInstruction] = useState("");
  const [candidate, setCandidate] = useState<Slide | null>(null);
  const [deck, setDeck] = useState<Deck | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();

  const { data: serverDeck } = useQuery({
    queryKey: ["deck", project.id],
    queryFn: () => getDeck(project.id),
  });
  useEffect(() => {
    if (serverDeck) setDeck(serverDeck);
  }, [serverDeck]);

  /* 审核批注 → 精修指令 的接力 */
  const { pendingRefine, setPendingRefine } = useWorkbench();
  useEffect(() => {
    if (pendingRefine && deck) {
      const idx = deck.slides.findIndex((s) => s.id === pendingRefine.slideId);
      if (idx >= 0) {
        setCurrent(idx);
        setInstruction(pendingRefine.instruction);
      }
      setPendingRefine(null);
    }
  }, [pendingRefine, deck]);

  /** 本地改动 → 防抖落盘 */
  const mutateDeck = (next: Deck, snapshot = false) => {
    setDeck(next);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void putDeck(project.id, next, snapshot);
      qc.setQueryData(["deck", project.id], next);
    }, 600);
  };

  const refine = useMutation({
    mutationFn: async () => {
      const sid = deck!.slides[current].id;
      const res = await fetch(
        `/api/projects/${project.id}/deck/slides/${sid}/refine`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ instruction }),
        },
      );
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error((b as { error?: string }).error ?? "精修失败");
      }
      return res.json() as Promise<{ slide: Slide }>;
    },
    onSuccess: (data) => setCandidate(data.slide),
  });

  const approve = useMutation({
    mutationFn: () => api.approveStage(project.id, "refine"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project", project.id] }),
  });

  if (!deck) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-gray-400">
        {project.stages.deck.status === "approved"
          ? "加载 deck…"
          : "请先完成 Deck 生成"}
      </div>
    );
  }

  const slide = deck.slides[current];

  const patchSlide = (patch: Partial<Slide>) => {
    const slides = deck.slides.map((s, i) =>
      i === current ? ({ ...s, ...patch } as Slide) : s,
    );
    mutateDeck({ ...deck, slides });
  };

  const pageOp = (op: "up" | "down" | "delete" | "duplicate") => {
    const slides = [...deck.slides];
    if (op === "delete") {
      if (slides.length <= 1) return;
      slides.splice(current, 1);
      setCurrent(Math.max(0, current - 1));
    } else if (op === "duplicate") {
      const copy = JSON.parse(JSON.stringify(slides[current])) as Slide;
      copy.id = `${copy.id}-copy${Date.now() % 1000}`;
      slides.splice(current + 1, 0, copy);
    } else {
      const j = op === "up" ? current - 1 : current + 1;
      if (j < 0 || j >= slides.length) return;
      [slides[current], slides[j]] = [slides[j], slides[current]];
      setCurrent(j);
    }
    mutateDeck({ ...deck, slides }, true);
  };

  const acceptCandidate = () => {
    if (!candidate) return;
    const slides = deck.slides.map((s, i) => (i === current ? candidate : s));
    mutateDeck({ ...deck, slides }, true);
    setCandidate(null);
    setInstruction("");
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">逐页精修</h2>
          <p className="mt-1 text-sm text-gray-500">
            点击标题直接编辑 · 每页可发 AI 指令重做 · 自动保存
          </p>
        </div>
        {stage.status !== "approved" && (
          <button
            onClick={() => approve.mutate()}
            className="rounded-lg bg-[var(--mck-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            精修完成，进入审核 →
          </button>
        )}
      </div>

      <div className="mt-6 flex gap-4">
        {/* 缩略图 */}
        <div className="w-40 shrink-0 space-y-2 overflow-y-auto" style={{ maxHeight: "72vh" }}>
          {deck.slides.map((s, i) => (
            <button
              key={s.id + i}
              onClick={() => {
                setCurrent(i);
                setCandidate(null);
              }}
              className={`block w-full overflow-hidden rounded border-2 ${
                current === i ? "border-[var(--mck-accent)]" : "border-gray-200"
              }`}
            >
              <SlideCanvas>
                <SlideRenderer slide={s} pageNum={i + 1} />
              </SlideCanvas>
            </button>
          ))}
        </div>

        {/* 主区域 */}
        <div className="flex-1">
          {/* 页操作 */}
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-gray-400">
              {current + 1}/{deck.slides.length} · {slide.layout} · {slide.id}
            </span>
            <div className="flex gap-1">
              {(
                [
                  ["up", "上移"],
                  ["down", "下移"],
                  ["duplicate", "复制页"],
                  ["delete", "删除页"],
                ] as const
              ).map(([op, label]) => (
                <button
                  key={op}
                  onClick={() => pageOp(op)}
                  className={`rounded border px-2 py-1 ${
                    op === "delete"
                      ? "border-red-200 text-red-500 hover:bg-red-50"
                      : "border-gray-200 text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {candidate ? (
            /* 新旧对比 */
            <div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="mb-1 text-center text-xs text-gray-400">原版</p>
                  <SlideCanvas className="rounded border border-gray-300">
                    <SlideRenderer slide={slide} pageNum={current + 1} />
                  </SlideCanvas>
                </div>
                <div>
                  <p className="mb-1 text-center text-xs font-medium text-[var(--mck-accent)]">
                    AI 修改版
                  </p>
                  <SlideCanvas className="rounded border-2 border-[var(--mck-accent)]">
                    <SlideRenderer slide={candidate} pageNum={current + 1} />
                  </SlideCanvas>
                </div>
              </div>
              <div className="mt-3 flex justify-center gap-3">
                <button
                  onClick={() => setCandidate(null)}
                  className="rounded-lg border border-gray-300 px-5 py-2 text-sm text-gray-600 hover:bg-gray-50"
                >
                  保留原版
                </button>
                <button
                  onClick={acceptCandidate}
                  className="rounded-lg bg-[var(--mck-accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90"
                >
                  采纳修改版
                </button>
              </div>
            </div>
          ) : (
            <>
              <SlideCanvas className="rounded-lg border border-gray-300 shadow">
                <SlideRenderer
                  slide={slide}
                  pageNum={current + 1}
                  editable={{ onPatch: patchSlide }}
                />
              </SlideCanvas>
              <div className="mt-3 flex gap-2">
                <input
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && instruction.trim() && !refine.isPending)
                      refine.mutate();
                  }}
                  placeholder='AI 指令，如："把要点改成对比表格" / "标题更有冲击力" / "图表换成折线图"'
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[var(--mck-accent)] focus:outline-none"
                />
                <button
                  onClick={() => refine.mutate()}
                  disabled={!instruction.trim() || refine.isPending}
                  className="rounded-lg bg-[var(--mck-primary)] px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
                >
                  {refine.isPending ? "AI 修改中…" : "✦ AI 修改"}
                </button>
              </div>
              {refine.isError && (
                <p className="mt-2 text-xs text-red-500">
                  {(refine.error as Error).message}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
