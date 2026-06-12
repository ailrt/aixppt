import { fixtureDeck } from "@aixppt/shared";
import { SlideCanvas } from "../deck/SlideCanvas";
import { SlideRenderer } from "../deck/SlideRenderer";

/** M3 验收页：13 种 layout 的 fixture 全量渲染 */
export default function DevLayouts() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 p-8">
      <h1 className="text-lg font-bold">Layout Fixtures（{fixtureDeck.slides.length} 页）</h1>
      {fixtureDeck.slides.map((s, i) => (
        <div key={s.id}>
          <p className="mb-1 text-xs text-gray-400">
            {s.id} · {s.layout}
          </p>
          <SlideCanvas className="rounded-lg border border-gray-300 shadow-sm">
            <SlideRenderer slide={s} pageNum={i + 1} />
          </SlideCanvas>
        </div>
      ))}
    </div>
  );
}
