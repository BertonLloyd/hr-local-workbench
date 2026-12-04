import { describe, expect, it } from "vitest";
import { createDemoMaster } from "../demo/seed";
import { createDemoStore } from "../store/store";
import { buildDocx, documentFields, documentXml, LOADED_RISK_GAPS } from "./documents";
import { buildMigrationPack, checksumOf, readMigrationPack } from "./migrate";
import { annualLeave } from "./phase3";
import { findByEmpId } from "./queries";
import { trainingSlice, trainingSummary } from "./training";

describe("文书套打与培训服务期", () => {
  it("马兰舟的服务期违约金按未履行天数分摊", () => {
    const master = createDemoMaster();
    const line = trainingSlice(master.training_records[0], "2026-12-03");
    expect(line.totalDays).toBe(730);
    expect(line.servedDays).toBe(337);
    expect(line.remainingDays).toBe(393);
    expect(line.cap).toBe(12920.55);
    expect(trainingSummary(master, "E00008", "2026-12-03").cap).toBe(12920.55);
    expect(findByEmpId(master, "E00003")?.monthly_salary).toBe(14880);
    expect(master.monthly_payroll.find((row) => row.emp_id === "E00003" && row.period === "2026-11")?.gross_pay).toBe(14880);
  });

  it("套打不解除，待入职不能记培训，缺层的旧包可以导入", async () => {
    const store = createDemoStore(() => new Date("2026-12-03T00:00:00.000Z"));
    const before = await store.loadMaster();
    const person = findByEmpId(before, "E00001")!;
    const fields = documentFields(before, person);
    expect(fields.find((field) => field.label === "试用期届满日")?.value).toBe("未填");
    expect(documentXml("mutual", fields, LOADED_RISK_GAPS)).not.toContain("BertonLloyd");
    expect(documentXml("mutual", fields, LOADED_RISK_GAPS)).toContain("未填");
    const docx = buildDocx("mutual", fields, LOADED_RISK_GAPS);
    expect(docx[0]).toBe(0x50);
    expect(new TextDecoder().decode(docx)).toContain("不会办理解除");
    await store.commitDraft({
      event_type: "document_save",
      status: "confirmed",
      source: "document-kit",
      emp_id: "E00001",
      payload: {
        emp_id: "E00001",
        doc_kind: "mutual",
        title: "协商一致解除劳动合同协议书",
        fields: { 姓名: person.name, 月薪: "未填" },
        missing_evidence: ["录用条件确认书（员工签字）"],
      },
    });
    const after = await store.loadMaster();
    expect(findByEmpId(after, "E00001")?.status).toBe("active");
    expect(findByEmpId(after, "E00012")?.protection.pregnancy).toBe(true);
    expect(after.monthly_payroll.find((row) => row.emp_id === "E00003" && row.period === "2026-11")?.gross_pay).toBe(14880);
    expect(after.generated_documents).toHaveLength(1);
    await expect(store.commitDraft({
      event_type: "training_save",
      status: "confirmed",
      source: "training-ledger",
      emp_id: "E00013",
      payload: {
        emp_id: "E00013",
        title: "不应写入",
        fee: 1000,
        kind: "special",
        signed_on: "2026-01-01",
        train_start: "2026-01-01",
        train_end: "2026-01-02",
        service_start: "2026-01-01",
        service_end: "2026-12-31",
      },
    })).rejects.toThrow(/待入职/);
    await expect(store.commitDraft({
      event_type: "protection_period_save",
      status: "confirmed",
      source: "leave-ledger",
      emp_id: "E00008",
      payload: { emp_id: "E00008", kind: "paternity", start_date: "2026-12-01", end_date: "2026-12-15", days: 15 },
    })).resolves.toBeTruthy();
    expect(findByEmpId(await store.loadMaster(), "E00008")?.protection.paternity).toBe(true);
    await expect(store.commitDraft({
      event_type: "dismissal_writeback",
      status: "confirmed",
      source: "severance-risk",
      emp_id: "E00008",
      payload: { emp_id: "E00008", leave_date: "2026-12-20", leave_type: "协商解除" },
    })).rejects.toThrow(/严禁自动执行解除/);
    const pack = buildMigrationPack(before, "2026-12-03T00:00:00.000Z");
    const layers = structuredClone(pack.layers) as unknown as Record<string, unknown>;
    delete layers.generated_documents;
    delete layers.training_records;
    const old = { ...pack, layers, checksum: checksumOf(pack.schema_version, layers as never) };
    const imported = readMigrationPack(old);
    expect(imported.layers.generated_documents).toEqual([]);
    expect(imported.layers.training_records).toEqual([]);
    const cleared = findByEmpId(after, "E00006");
    if (cleared) expect(annualLeave({ ...cleared, first_work_date: null }, after, 2026).remaining).toBeNull();
  });
});
