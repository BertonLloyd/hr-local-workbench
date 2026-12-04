import { APP_TITLE, BTN_DEMO, BTN_IMPORT, BTN_MANUAL, BTN_RULES, PRIVACY_LABEL } from "../content/copy.ts";

export function HeaderBar({
  onDemo,
  onImport,
  onManual,
  onRules,
}: {
  onDemo: () => void;
  onImport: () => void;
  onManual: () => void;
  onRules: () => void;
}) {
  return (
    <header className="top-0 z-30 bg-navy text-white sm:sticky">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl">{APP_TITLE}</h1>
          <p className="mt-1 inline-flex rounded-full bg-white/15 px-2.5 py-1 text-xs text-white">{PRIVACY_LABEL}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="rounded-full border border-white/30 bg-white/10 px-3 py-2 text-sm" onClick={onDemo}>{BTN_DEMO}</button>
          <button type="button" className="rounded-full bg-jade px-3 py-2 text-sm font-medium text-white" onClick={onImport}>{BTN_IMPORT}</button>
          <button type="button" className="rounded-full bg-white px-3 py-2 text-sm text-navy" onClick={onManual}>{BTN_MANUAL}</button>
          <button type="button" className="rounded-full bg-white px-3 py-2 text-sm text-navy" onClick={onRules}>{BTN_RULES}</button>
        </div>
      </div>
    </header>
  );
}
