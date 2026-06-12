import { useEffect, useState } from "react";

/** M0 验收页：验证 SSE 链路（vite proxy → fastify → EventSource） */
export default function DevSse() {
  const [lines, setLines] = useState<string[]>([]);

  useEffect(() => {
    const es = new EventSource("/api/dev/sse-echo");
    es.onmessage = (e) => {
      setLines((prev) => [...prev, e.data]);
      const data = JSON.parse(e.data);
      if (data.type === "done") es.close();
    };
    es.onerror = () => es.close();
    return () => es.close();
  }, []);

  return (
    <div className="p-8 font-mono text-sm">
      <h1 className="mb-4 text-lg font-bold">SSE 链路测试</h1>
      {lines.map((l, i) => (
        <div key={i} className="text-gray-700">
          {l}
        </div>
      ))}
    </div>
  );
}
