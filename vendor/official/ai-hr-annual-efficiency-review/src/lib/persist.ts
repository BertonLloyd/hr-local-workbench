import { formToRules, rulesToForm } from "../engine/rules";
import type { Ledger, Rules } from "../engine/types";

const RULES_KEY = "hr-eff-review-rules-v2";
const GUIDE_KEY = "hr-eff-review-guide-dismissed-v1";
const DATA_KEY = "hr-eff-review-import-v1";

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadRules(): Rules | null {
  try {
    const raw = storage()?.getItem(RULES_KEY);
    if (!raw) return null;
    const parsed = formToRules(JSON.parse(raw) as ReturnType<typeof rulesToForm>);
    return parsed.ok ? parsed.rules : null;
  } catch {
    return null;
  }
}

export function saveRules(rules: Rules) {
  try {
    storage()?.setItem(RULES_KEY, JSON.stringify(rulesToForm(rules)));
  } catch {
    /* 本机存不下时，这次仍使用内存里的规则。 */
  }
}

export function loadGuideDismissed(): boolean {
  try {
    return storage()?.getItem(GUIDE_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissGuide() {
  try {
    storage()?.setItem(GUIDE_KEY, "1");
  } catch {
    /* 关不进本机时，这次关闭仍然生效。 */
  }
}

export function loadImported(): Ledger | null {
  try {
    const raw = storage()?.getItem(DATA_KEY);
    if (!raw) return null;
    const ledger = JSON.parse(raw) as Ledger;
    if (!ledger || ledger.source !== "import" || !Array.isArray(ledger.employees)) return null;
    return ledger;
  } catch {
    return null;
  }
}

export function saveImported(ledger: Ledger | null) {
  try {
    const box = storage();
    if (!box) return;
    if (!ledger || ledger.source !== "import") {
      box.removeItem(DATA_KEY);
      return;
    }
    box.setItem(DATA_KEY, JSON.stringify(ledger));
  } catch {
    /* 表太大时不写入本机，当前页面仍保留这份导入。 */
  }
}
