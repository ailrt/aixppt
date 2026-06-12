import { useEffect, useRef, useState } from "react";
import {
  PREVIEW_CANVAS_H,
  PREVIEW_CANVAS_W,
} from "@aixppt/shared";

/** 16:9 逻辑画布（1280×720），随容器宽度等比缩放 */
export function SlideCanvas({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setScale(el.clientWidth / PREVIEW_CANVAS_W);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={outerRef}
      className={`relative w-full overflow-hidden ${className}`}
      style={{ aspectRatio: "16/9" }}
    >
      <div
        className="slide-canvas absolute left-0 top-0 origin-top-left bg-white"
        style={{
          width: PREVIEW_CANVAS_W,
          height: PREVIEW_CANVAS_H,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** pt → 预览像素 */
export function pt(n: number): number {
  return n * (96 / 72);
}
