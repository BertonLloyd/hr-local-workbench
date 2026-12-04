import { GUIDE_STORAGE_KEY } from "../lib/rules";
import { GUIDE_TEXT } from "../content/copy";

export function readGuideVisible() {
  try {
    return localStorage.getItem(GUIDE_STORAGE_KEY) !== "1";
  } catch {
    return true;
  }
}

export function GuideBar({ onClose }: { onClose: () => void }) {
  return (
    <div className="border-b-2 border-amber bg-paper text-ink" data-testid="guide-bar">
      <div className="mx-auto flex max-w-[1440px] items-start gap-3 px-4 py-3 text-sm leading-6">
        <p className="min-w-0 flex-1">{GUIDE_TEXT}</p>
        <button
          type="button"
          className="shrink-0 rounded-md border border-amber/40 bg-card px-3 py-1.5 text-sm"
          onClick={() => {
            try {
              localStorage.setItem(GUIDE_STORAGE_KEY, "1");
            } catch {
              /* 浏览器禁止写入时，这次关闭仍然生效 */
            }
            onClose();
          }}
        >
          关闭引导
        </button>
      </div>
    </div>
  );
}
