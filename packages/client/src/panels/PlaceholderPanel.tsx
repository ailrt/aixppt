import type { Stage } from "@aixppt/shared";

const COMING: Partial<Record<Stage, string>> = {
  deck: "Deck 生成（M3 实现中）",
  refine: "逐页精修（M5 实现中）",
  audit: "交叉审核（M6 实现中）",
  export: "PPTX 导出（M4 实现中）",
};

export default function PlaceholderPanel({ stage }: { stage: Stage }) {
  return (
    <div className="flex h-64 items-center justify-center text-sm text-gray-400">
      {COMING[stage] ?? stage}
    </div>
  );
}
