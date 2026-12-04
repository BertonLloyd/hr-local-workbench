import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createDemoMaster } from "../demo/seed";
import { DOCUMENTS, LOADED_RISK_GAPS, buildPdf, documentFields } from "./documents";
import { findByEmpId } from "./queries";

const statements: Record<string, string> = {
  offer_terms: "不表示已经作出解除决定",
  pip: "也不表示已经解除劳动合同",
  warning: "本警告不是解除通知",
  mutual: "不会办理解除",
};

function fontBytes(): Uint8Array {
  return readFileSync(new URL("../../vendor/fonts/WenQuanYiMicroHei.ttf", import.meta.url));
}

function readPdf(bytes: Uint8Array): string {
  const path = `/tmp/hr-doc-${Date.now()}-${Math.random().toString(16).slice(2)}.pdf`;
  writeFileSync(path, bytes);
  return execFileSync("pdftotext", ["-layout", path, "-"], { encoding: "utf8" });
}

describe("四种文书的版式文件", () => {
  it("苏晚晴的四种版式文件都能抽出中文和工号日期月薪", async () => {
    const master = createDemoMaster();
    const person = findByEmpId(master, "E00001");
    expect(person?.name).toBe("苏晚晴");
    if (!person) return;
    const fields = documentFields(master, person);
    const font = fontBytes();
    for (const doc of DOCUMENTS) {
      const bytes = await buildPdf(doc.kind, fields, LOADED_RISK_GAPS, font);
      const text = readPdf(bytes);
      expect(text, doc.title).toContain("苏晚晴");
      expect(text, doc.title).toContain("E00001");
      expect(text, doc.title).toContain("2022-03-01");
      expect(text, doc.title).toContain("21600.00");
      expect(text, doc.title).toContain("未填");
      expect(text, doc.title).toContain("咨询一部");
      expect(text, doc.title).toContain("咨询顾问");
      expect(text, doc.title).toContain(statements[doc.kind]);
      expect(text, doc.title).not.toContain("BertonLloyd");
    }
  });
});
