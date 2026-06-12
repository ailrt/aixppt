import { useEffect, useRef } from "react";
import type { RunStreamState } from "../api/useRunStream";

/** 运行中阶段的流式输出终端 */
export function StreamConsole({ stream }: { stream: RunStreamState }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [stream.text, stream.status]);

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-900 text-gray-100">
      <div className="flex items-center gap-2 border-b border-gray-700 px-3 py-1.5 text-xs text-gray-400">
        {!stream.done && (
          <span className="h-2 w-2 animate-pulse rounded-full bg-blue-400" />
        )}
        {stream.done
          ? stream.ok
            ? "已完成"
            : "已结束（有错误）"
          : stream.status || "运行中…"}
      </div>
      <div
        ref={ref}
        className="max-h-72 overflow-y-auto whitespace-pre-wrap px-3 py-2 font-mono text-xs leading-relaxed"
      >
        {stream.text || <span className="text-gray-500">等待输出…</span>}
        {stream.error && (
          <div className="mt-2 text-red-400">⚠ {stream.error}</div>
        )}
      </div>
    </div>
  );
}
