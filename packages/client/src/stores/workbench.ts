import { create } from "zustand";
import type { Stage } from "@aixppt/shared";

interface WorkbenchState {
  /** 审核批注 → 精修指令 的跨面板传递 */
  pendingRefine: { slideId: string; instruction: string } | null;
  setPendingRefine: (p: WorkbenchState["pendingRefine"]) => void;
  /** 面板请求切换阶段（由 Workbench 消费） */
  navTarget: Stage | null;
  navigate: (s: Stage) => void;
  clearNav: () => void;
}

export const useWorkbench = create<WorkbenchState>((set) => ({
  pendingRefine: null,
  setPendingRefine: (p) => set({ pendingRefine: p }),
  navTarget: null,
  navigate: (s) => set({ navTarget: s }),
  clearNav: () => set({ navTarget: null }),
}));
