import { useEffect, useRef, useState } from "react";
import type { RunEvent } from "@aixppt/shared";

export interface RunStreamState {
  /** 拼接后的增量文本 */
  text: string;
  status: string;
  error: string | null;
  done: boolean;
  ok: boolean | null;
}

/** 订阅一个 run 的 SSE 事件流 */
export function useRunStream(runId: string | null | undefined): RunStreamState {
  const [state, setState] = useState<RunStreamState>({
    text: "",
    status: "",
    error: null,
    done: false,
    ok: null,
  });
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!runId) return;
    setState({ text: "", status: "", error: null, done: false, ok: null });
    const es = new EventSource(`/api/runs/${runId}/events`);
    esRef.current = es;
    es.onmessage = (e) => {
      const ev = JSON.parse(e.data) as RunEvent;
      setState((prev) => {
        switch (ev.type) {
          case "delta":
            return { ...prev, text: prev.text + ev.text };
          case "status":
            return { ...prev, status: ev.message };
          case "tool":
            return { ...prev, status: `调用工具 ${ev.name}` };
          case "error":
            return { ...prev, error: ev.message };
          case "done":
            es.close();
            return { ...prev, done: true, ok: ev.ok };
          default:
            return prev;
        }
      });
    };
    es.onerror = () => {
      es.close();
      setState((prev) => (prev.done ? prev : { ...prev, done: true }));
    };
    return () => es.close();
  }, [runId]);

  return state;
}
