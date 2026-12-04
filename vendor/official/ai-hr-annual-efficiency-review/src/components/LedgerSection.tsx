import { useMemo, useState } from "react";
import { displayPersonName, formatYuan } from "../engine/format";
import { keptRows, resolvePeriod } from "../engine/metrics";
import { commitCycleText } from "../engine/parse";
import type { Employee, Ledger, ViewQuery } from "../engine/types";
import { CommitInput } from "./CommitInput";

export function LedgerSection({
  ledger,
  view,
  onCycle,
}: {
  ledger: Ledger;
  view: ViewQuery;
  onCycle: (id: string, cycle: number | null) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const [rowError, setRowError] = useState<string | null>(null);
  const period = resolvePeriod(ledger.year, view);
  const scoped = ledger.employees.filter(
    (employee) => view.department === "全公司" || employee.department === view.department,
  );
  const shown = useMemo(() => {
    const text = keyword.trim();
    return keptRows(scoped, (employee) => {
      if (!text) return true;
      const visibleName = displayPersonName(employee, ledger.source);
      return [employee.id, employee.name, visibleName, employee.department, employee.role].some((value) =>
        value.includes(text),
      );
    }).visible;
  }, [scoped, keyword, ledger.source]);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">人员台账</h2>
          <p className="text-sm text-mute">
            共 {scoped.length} 人，当前列出 {shown.length} 人。筛选和改周期都不会删掉未显示的人。
          </p>
        </div>
        <input
          aria-label="查找人员"
          value={keyword}
          placeholder="按姓名、工号或岗位查找"
          className="h-9 w-full max-w-xs rounded-full border border-line bg-card px-3 text-sm"
          onChange={(event) => setKeyword(event.target.value)}
        />
      </div>
      {rowError ? <p className="text-sm text-signal">{rowError}</p> : null}
      <div className="table-scroll max-h-[32rem] overflow-y-auto rounded-2xl border border-line bg-card shadow-card">
        <table className="sheet">
          <thead className="sticky top-0 bg-card">
            <tr>
              <th>工号</th>
              <th>姓名</th>
              <th>部门</th>
              <th>岗位</th>
              <th>入职</th>
              <th>离职</th>
              <th>类型</th>
              <th>本期产值</th>
              <th>本期计入成本</th>
              <th>招聘周期</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((employee) => (
              <Row
                key={employee.id}
                employee={employee}
                source={ledger.source}
                months={period.months}
                onCycle={(text) => {
                  const current = employee.months.find((month) => month.hired)?.cycleDays ?? null;
                  const result = commitCycleText(current, text);
                  if (result.error) {
                    setRowError(`${displayPersonName(employee, ledger.source)}：${result.error}`);
                    return;
                  }
                  if (!employee.months.some((month) => month.hired)) {
                    setRowError(`${displayPersonName(employee, ledger.source)} 本年内没有录用记录，周期未改。`);
                    return;
                  }
                  setRowError(null);
                  onCycle(employee.id, result.cycle);
                }}
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Row({
  employee,
  source,
  months,
  onCycle,
}: {
  employee: Employee;
  source: Ledger["source"];
  months: number[];
  onCycle: (text: string) => void;
}) {
  let output = 0;
  let labor = 0;
  let cycle: number | null = null;
  let hired = false;
  for (const record of employee.months) {
    if (!months.includes(record.month)) continue;
    output += record.output;
    labor += record.base + record.social + record.bonus + record.welfare;
    if (record.hired) {
      hired = true;
      cycle = record.cycleDays;
    }
  }
  return (
    <tr>
      <td>{employee.id}</td>
      <td>{displayPersonName(employee, source)}</td>
      <td>{employee.department}</td>
      <td>{employee.role || "—"}</td>
      <td>{employee.hireDate}</td>
      <td>{employee.leaveDate ?? "在职"}</td>
      <td>{employee.leaveType ?? "在职"}</td>
      <td>{formatYuan(output)}</td>
      <td>{formatYuan(labor)}</td>
      <td>
        {hired ? (
          <CommitInput
            ariaLabel={`${employee.id} 的招聘周期`}
            value={cycle === null ? "" : String(cycle)}
            onCommit={onCycle}
            className="w-20 rounded border border-line bg-paper px-2 py-1 text-right"
          />
        ) : (
          "—"
        )}
      </td>
    </tr>
  );
}
