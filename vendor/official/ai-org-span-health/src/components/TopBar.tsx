import { BTN_GUIDE, BTN_IMPORT, BTN_LOAD_DEMO, BTN_RULES, PRODUCT_TITLE, VIEW_DEPT, VIEW_TREE } from "../content/copy";
import { Button } from "./ui/button";

export function TopBar({
  view,
  onView,
  onLoadDemo,
  onImport,
  onGuide,
  onRules,
}: {
  view: "tree" | "dept";
  onView: (view: "tree" | "dept") => void;
  onLoadDemo: () => void;
  onImport: () => void;
  onGuide: () => void;
  onRules: () => void;
}) {
  return (
    <header className="bg-ink text-paper">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-jade text-lg font-semibold text-white">诊</span>
          <h1 className="text-lg font-semibold tracking-wide sm:text-xl" data-testid="title">
            {PRODUCT_TITLE}
          </h1>
          <div className="flex rounded-md bg-white/10 p-1" role="tablist" aria-label="视图切换">
            {(
              [
                ["tree", VIEW_TREE],
                ["dept", VIEW_DEPT],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={view === key}
                className={`rounded px-3 py-1.5 text-sm ${view === key ? "bg-jade text-white" : "text-paper/85 hover:bg-white/10"}`}
                onClick={() => onView(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto">
          <Button variant="jade" size="sm" data-testid="load-demo" onClick={onLoadDemo}>
            {BTN_LOAD_DEMO}
          </Button>
          <Button variant="paper" size="sm" data-testid="open-import" onClick={onImport}>
            {BTN_IMPORT}
          </Button>
          <Button variant="outline" size="sm" onClick={onGuide}>
            {BTN_GUIDE}
          </Button>
          <Button variant="outline" size="sm" data-testid="open-rules" onClick={onRules}>
            {BTN_RULES}
          </Button>
        </div>
      </div>
    </header>
  );
}
