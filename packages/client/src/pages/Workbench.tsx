import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { STAGES, type Stage } from "@aixppt/shared";
import { api } from "../api/client";
import { useWorkbench } from "../stores/workbench";
import { SettingsDrawer } from "../components/SettingsDrawer";
import { StageBadge } from "../components/StageBadge";
import BriefForm from "../panels/BriefForm";
import MaterialsPanel from "../panels/MaterialsPanel";
import StorylinePanel from "../panels/StorylinePanel";
import ChallengePanel from "../panels/ChallengePanel";
import RevisePanel from "../panels/RevisePanel";
import DeckPanel from "../panels/DeckPanel";
import ExportPanel from "../panels/ExportPanel";
import RefineEditorPanel from "../panels/RefineEditorPanel";
import AuditPanel from "../panels/AuditPanel";
import PlaceholderPanel from "../panels/PlaceholderPanel";

const STAGE_LABELS: Record<Stage, string> = {
  brief: "需求定义",
  materials: "资料收集",
  storyline: "故事线",
  challenge: "挑战评审",
  revise: "修订",
  deck: "Deck 生成",
  refine: "逐页精修",
  audit: "交叉审核",
  export: "导出",
};

export default function Workbench() {
  const { id = "" } = useParams();
  const [active, setActive] = useState<Stage>("brief");
  const { navTarget, clearNav } = useWorkbench();
  const [showSettings, setShowSettings] = useState(false);
  useEffect(() => {
    if (navTarget) {
      setActive(navTarget);
      clearNav();
    }
  }, [navTarget]);

  const { data: project } = useQuery({
    queryKey: ["project", id],
    queryFn: () => api.getProject(id),
    refetchInterval: (q) => {
      const p = q.state.data;
      const anyRunning =
        p && STAGES.some((s) => p.stages[s]?.status === "running");
      return anyRunning || p?.autoRun?.running ? 2000 : 10_000;
    },
  });

  if (!project)
    return <div className="p-10 text-sm text-gray-400">加载中…</div>;

  const panel = (() => {
    switch (active) {
      case "brief":
        return <BriefForm project={project} />;
      case "materials":
        return <MaterialsPanel project={project} />;
      case "storyline":
        return <StorylinePanel project={project} />;
      case "challenge":
        return <ChallengePanel project={project} />;
      case "revise":
        return <RevisePanel project={project} />;
      case "deck":
        return <DeckPanel project={project} />;
      case "refine":
        return <RefineEditorPanel project={project} />;
      case "audit":
        return <AuditPanel project={project} />;
      case "export":
        return <ExportPanel project={project} />;
      default:
        return <PlaceholderPanel stage={active} />;
    }
  })();

  return (
    <div className="flex h-screen">
      {/* 左侧阶段导航 */}
      <aside className="flex w-56 flex-col border-r border-gray-200 bg-white">
        <div className="border-b border-gray-100 px-4 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="text-xs text-gray-400 hover:text-gray-600">
              ← 项目列表
            </Link>
            <button
              onClick={() => setShowSettings(true)}
              className="text-xs text-gray-400 hover:text-gray-600"
              title="设置"
            >
              ⚙
            </button>
          </div>
          <h1 className="mt-1 truncate text-sm font-semibold text-gray-800">
            {project.title}
          </h1>
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          {STAGES.map((s, i) => (
            <button
              key={s}
              onClick={() => setActive(s)}
              className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition ${
                active === s
                  ? "bg-blue-50 font-medium text-[var(--mck-accent)]"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <span>
                <span className="mr-2 text-xs text-gray-300">{i + 1}</span>
                {STAGE_LABELS[s]}
              </span>
              <StageBadge status={project.stages[s]?.status ?? "pending"} />
            </button>
          ))}
        </nav>
        <AutoRunControl projectId={id} running={!!project.autoRun?.running} />
      </aside>

      {/* 主区域 */}
      <main className="flex-1 overflow-y-auto bg-[#f5f6f8] p-8">{panel}</main>
      {showSettings && <SettingsDrawer onClose={() => setShowSettings(false)} />}
    </div>
  );
}

function AutoRunControl({
  projectId,
  running,
}: {
  projectId: string;
  running: boolean;
}) {
  return (
    <div className="border-t border-gray-100 p-3">
      {running ? (
        <button
          onClick={() => api.stopAutoRun(projectId)}
          className="w-full rounded-lg border border-red-200 py-2 text-xs text-red-500 hover:bg-red-50"
        >
          ■ 停止自动模式
        </button>
      ) : (
        <button
          onClick={() => {
            if (confirm("自动跑完 故事线→评审→修订→Deck→审核 全流程？每阶段自动确认。"))
              api.autoRun(projectId);
          }}
          className="w-full rounded-lg bg-[var(--mck-primary)] py-2 text-xs text-white hover:opacity-90"
        >
          ▶ 一键自动全程
        </button>
      )}
    </div>
  );
}
