import { useMemo, useState } from "react";
import { complianceLights, worstLevel } from "../domain/compliance";
import { isSalaryFilled } from "../domain/salary";
import { downloadBuffer, readRosterSheet, rosterTemplateBuffer } from "../domain/excel";
import { duplicateNameGroups, listOnJob, countHeadcount } from "../domain/queries";
import { mapRecords, suggestMapping, ROSTER_COLUMNS, type RosterPreview, type RosterRow } from "../domain/rosterImport";
import type { DraftInput, Employee, MasterData } from "../domain/types";
import type { WorkspaceStore } from "../store/store";
import { HeadcountChart } from "./HeadcountChart";
import { trainingSummary } from "../domain/training";
import { STATUS_LABEL, cityName, deptName, displaySalary, positionName, yuan } from "./labels";
import { Banner, Button, DateField, Field, Modal, readDate, SelectField, Stat } from "./widgets";

const STATUS_ORDER = ["pending_onboard", "probation", "active", "resigned"] as const;

export function RosterPage({
  master,
  asOf,
  store,
  run,
}: {
  master: MasterData;
  asOf: string;
  store: WorkspaceStore;
  run: (work: () => Promise<string | void>) => Promise<void>;
}) {
  const [status, setStatus] = useState("all");
  const [entity, setEntity] = useState("all");
  const [dept, setDept] = useState("all");
  const [city, setCity] = useState("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [offerOpen, setOfferOpen] = useState(false);
  const [orgOpen, setOrgOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const lines = useMemo(() => {
    const employees = master.employees.map((employee) => ({
      key: `emp:${employee.emp_id}`,
      name: employee.name,
      empId: employee.emp_id,
      status: employee.status,
      entityId: employee.legal_entity_id,
      entityName: employee.legal_entity_name,
      deptId: employee.dept_id,
      city: employee.social_city_code,
      salary: employee.monthly_salary,
    }));
    const candidates = master.candidates
      .filter((candidate) => candidate.status === "pending_onboard" && !candidate.emp_id)
      .map((candidate) => ({
        key: `cand:${candidate.candidate_id}`,
        name: candidate.name,
        empId: "待生成",
        status: "pending_onboard" as const,
        entityId: candidate.legal_entity_id,
        entityName: candidate.legal_entity_name,
        deptId: candidate.dept_id,
        city: candidate.social_city_code,
        salary: candidate.expected_monthly_salary,
      }));
    return [...employees, ...candidates]
      .filter((line) => status === "all" || line.status === status)
      .filter((line) => entity === "all" || line.entityId === entity)
      .filter((line) => dept === "all" || line.deptId === dept)
      .filter((line) => city === "all" || line.city === city)
      .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.empId.localeCompare(b.empId, "zh-CN"));
  }, [master, status, entity, dept, city]);

  const duplicates = duplicateNameGroups(master.employees);
  const onJob = listOnJob(master).length;
  const pending = master.employees.filter((employee) => employee.status === "pending_onboard").length
    + master.candidates.filter((candidate) => candidate.status === "pending_onboard" && !candidate.emp_id).length;
  const reds = master.employees.filter((employee) => worstLevel(complianceLights(employee, asOf)) === "red").length;
  const yellows = master.employees.filter((employee) => worstLevel(complianceLights(employee, asOf)) === "yellow").length;
  const entities = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of master.legal_entities) map.set(item.legal_entity_id, item.legal_entity_name);
    for (const employee of master.employees) {
      if (employee.legal_entity_id) map.set(employee.legal_entity_id, employee.legal_entity_name || map.get(employee.legal_entity_id) || employee.legal_entity_id);
    }
    for (const candidate of master.candidates) {
      if (candidate.status === "pending_onboard" && candidate.legal_entity_id) {
        map.set(candidate.legal_entity_id, candidate.legal_entity_name || map.get(candidate.legal_entity_id) || candidate.legal_entity_id);
      }
    }
    return [...map.entries()];
  }, [master]);
  const usedCities = useMemo(() => {
    const codes = new Set<string>();
    for (const employee of master.employees) {
      if (employee.social_city_code) codes.add(employee.social_city_code);
    }
    for (const candidate of master.candidates) {
      if (candidate.status === "pending_onboard" && candidate.social_city_code) codes.add(candidate.social_city_code);
    }
    return [...codes].map((code) => ({ code, name: cityName(master, code) }));
  }, [master]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="在职人数" value={String(onJob)} hint="含试用期，不含待入职和离职" />
        <Stat label="占用编制" value={String(countHeadcount(master))} hint={`其中待入职 ${pending} 人`} />
        <Stat label="合同红灯" value={String(reds)} hint="未签满 30 天、续签硬条件等" />
        <Stat label="提醒黄灯" value={String(yellows)} hint={`按 ${asOf} 计算`} />
      </div>

      {duplicates.length ? (
        <Banner tone="info">
          有同名人员，所有关联都用工号：
          {duplicates.map((group) => ` ${group.name}（${group.emp_ids.join("、")}）`)}
        </Banner>
      ) : null}

      <LockedProof master={master} store={store} run={run} />

      <section className="rounded-2xl bg-white p-4 shadow-card">
        <div className="mb-2 flex items-end justify-between gap-3">
          <h2 className="text-base font-semibold text-[#1E3A5F]">在职人数按用工主体</h2>
          <p className="text-xs text-[#1E3A5F]/70">待入职不计入这张图</p>
        </div>
        <HeadcountChart master={master} />
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-card">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SelectField label="状态" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="all">全部</option>
              {STATUS_ORDER.map((item) => <option key={item} value={item}>{STATUS_LABEL[item]}</option>)}
            </SelectField>
            <SelectField label="用工主体" value={entity} onChange={(event) => setEntity(event.target.value)}>
              <option value="all">全部主体</option>
              {entities.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </SelectField>
            <SelectField label="部门" value={dept} onChange={(event) => setDept(event.target.value)}>
              <option value="all">全部部门</option>
              {master.departments.map((item) => <option key={item.dept_id} value={item.dept_id}>{item.name}</option>)}
            </SelectField>
            <SelectField label="参保城市" value={usedCities.some((item) => item.code === city) ? city : "all"} onChange={(event) => setCity(event.target.value)}>
              <option value="all">全部城市</option>
              {usedCities.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </SelectField>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => downloadBuffer("花名册导入模板.xlsx", rosterTemplateBuffer(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}>下载模板</Button>
            <Button variant="ghost" onClick={() => setImportOpen(true)}>导入花名册</Button>
            <Button variant="ghost" onClick={() => setOrgOpen(true)}>维护组织</Button>
            <Button onClick={() => setOfferOpen(true)}>录用为待入职</Button>
          </div>
        </div>

        <div className="mt-4 overflow-auto">
          <table className="min-w-[760px] w-full text-left text-sm">
            <thead className="text-[#1E3A5F]/70">
              <tr>
                <th className="py-2 pr-3 font-medium">姓名</th>
                <th className="py-2 pr-3 font-medium">工号</th>
                <th className="py-2 pr-3 font-medium">状态</th>
                <th className="py-2 pr-3 font-medium">用工主体</th>
                <th className="py-2 pr-3 font-medium">部门</th>
                <th className="py-2 pr-3 font-medium">参保城市</th>
                <th className="py-2 pr-3 font-medium">月薪</th>
                <th className="py-2 font-medium">预警</th>
              </tr>
            </thead>
            <tbody>
              {lines.length === 0 ? (
                <tr><td colSpan={8} className="py-8 text-center text-[#1E3A5F]/70">没有符合条件的人员</td></tr>
              ) : lines.map((line) => {
                const employee = master.employees.find((item) => item.emp_id === line.empId);
                const level = employee ? worstLevel(complianceLights(employee, asOf)) : "green";
                return (
                  <tr key={line.key} className="cursor-pointer border-t border-[#1E3A5F]/10 hover:bg-[#F8F6F1]" onClick={() => setSelected(line.key)}>
                    <td className="py-2 pr-3 font-medium text-[#1E3A5F]">{line.name}</td>
                    <td className="py-2 pr-3 tabular">{line.empId}</td>
                    <td className="py-2 pr-3">{STATUS_LABEL[line.status]}</td>
                    <td className="py-2 pr-3">{line.entityName}</td>
                    <td className="py-2 pr-3">{deptName(master, line.deptId)}</td>
                    <td className="py-2 pr-3">{cityName(master, line.city)}</td>
                    <td className="py-2 pr-3 tabular">{displaySalary(line.salary, line.status)}</td>
                    <td className="py-2">
                      {line.status === "pending_onboard"
                        ? <span className="inline-flex items-center gap-2 text-[#1E3A5F]/70"><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1E3A5F]/25" />未入职</span>
                        : employee && !isSalaryFilled(employee.monthly_salary, employee.status) && level === "green"
                          ? <span className="inline-flex items-center gap-2 text-[#D9822B]"><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#D9822B]" />缺月薪</span>
                          : <Lamp level={employee ? level : "green"} text="" />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {selected ? (
        <PersonDialog
          master={master}
          asOf={asOf}
          store={store}
          selected={selected}
          run={run}
          onClose={() => setSelected(null)}
        />
      ) : null}
      {master.legal_entities.length === 0 && master.employees.length === 0 ? (
        <Banner tone="info">当前这套库还没有用工主体。请先维护组织，或到迁移页导入。不会把演示公司写进这里。</Banner>
      ) : null}
      {offerOpen ? <OfferDialog master={master} store={store} run={run} onClose={() => setOfferOpen(false)} /> : null}
      {orgOpen ? <OrgDialog master={master} store={store} run={run} onClose={() => setOrgOpen(false)} /> : null}
      {importOpen ? (
        <ImportDialog
          store={store}
          run={run}
          onClose={() => setImportOpen(false)}
        />
      ) : null}
    </div>
  );
}

function Lamp({ level, text }: { level: "green" | "yellow" | "red"; text: string }) {
  const color = level === "red" ? "bg-[#D94343]" : level === "yellow" ? "bg-[#D9822B]" : "bg-[#1F8A5B]";
  const label = text || (level === "red" ? "红灯" : level === "yellow" ? "黄灯" : "绿灯");
  return (
    <span className="inline-flex items-center gap-2 text-[#1E3A5F]">
      <span className={`inline-block h-2.5 w-2.5 rounded-full ${color} ${level === "red" ? "lamp-red" : ""}`} />
      {label}
    </span>
  );
}

function LockedProof({ master, store, run }: { master: MasterData; store: WorkspaceStore; run: (work: () => Promise<string | void>) => Promise<void> }) {
  const locked = master.monthly_payroll.filter((row) => row.status === "locked");
  if (!locked.length) return <Banner tone="info">还没有已锁定的月度工资。锁定后的金额不会因花名册改动而变化。</Banner>;
  return (
    <section className="rounded-2xl border border-[#1E3A5F]/10 bg-white p-4 shadow-card">
      <h2 className="text-base font-semibold text-[#1E3A5F]">已锁定账期对照</h2>
      <p className="mt-1 text-sm leading-6 text-[#1E3A5F]/80">改花名册上的参保城市或调薪生效日，下面已锁定的应发保持不动。纠偏只能记到以后的账期。</p>
      <div className="mt-3 space-y-4">
        {locked.map((row) => {
          const employee = master.employees.find((item) => item.emp_id === row.emp_id);
          if (!employee) return null;
          return (
            <div key={`${row.period}-${row.emp_id}`} className="rounded-xl bg-[#F8F6F1] p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium text-[#1E3A5F]">{employee.name} · 工号 {employee.emp_id}</p>
                <p className="text-sm text-[#1F8A5B]">账期 {row.period} · 已锁定</p>
              </div>
              <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                <p>锁定应发 <span className="tabular font-semibold">{yuan(row.gross_pay)}</span></p>
                <p>锁定实发 <span className="tabular font-semibold">{yuan(row.net_pay)}</span></p>
                <p>账期当时参保城市 {cityName(master, row.social_city_code)}</p>
                <p>当前花名册城市 {cityName(master, employee.social_city_code)}，月薪 {displaySalary(employee.monthly_salary, employee.status)}</p>
              </div>
              <form
                key={`${employee.social_city_code}-${employee.monthly_salary}`}
                noValidate
                className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_auto]"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  const social = String(data.get("city") ?? "");
                  const salaryText = String(data.get("salary") ?? "").trim();
                  let effective = "";
                  try {
                    if (salaryText === "") throw new Error("请填写新月薪。留空不会按 0 元写入。");
                    effective = readDate(data, "effective", "生效日期");
                  } catch (caught) {
                    void run(() => Promise.reject(caught));
                    return;
                  }
                  const salary = Number(salaryText);
                  void run(async () => {
                    const result = await store.commitDraft({
                      event_type: "change_assignment",
                      status: "confirmed",
                      source: "roster-manual",
                      emp_id: employee.emp_id,
                      effective_date: effective,
                      payload: {
                        social_city_code: social,
                        monthly_salary: salary,
                        reason: "花名册调整参保城市和月薪",
                      },
                    });
                    return result.message;
                  });
                }}
              >
                <SelectField label="改参保城市" name="city" defaultValue={employee.social_city_code}>
                  {master.rules_global.city_configs.map((item) => <option key={item.city_code} value={item.city_code}>{item.city_name}</option>)}
                </SelectField>
                <Field label="新月薪" name="salary" type="number" min={0} step="0.01" defaultValue={employee.monthly_salary ?? ""} />
                <DateField label="生效日期" name="effective" defaultValue="2026-12-20" />
                <div className="md:col-span-3">
                  <Button type="submit">写入履历</Button>
                </div>
              </form>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function PersonDialog({
  master,
  asOf,
  store,
  selected,
  run,
  onClose,
}: {
  master: MasterData;
  asOf: string;
  store: WorkspaceStore;
  selected: string;
  run: (work: () => Promise<string | void>) => Promise<void>;
  onClose: () => void;
}) {
  const [kind, id] = selected.split(":");
  const employee = kind === "emp" ? master.employees.find((item) => item.emp_id === id) : undefined;
  const candidate = kind === "cand" ? master.candidates.find((item) => item.candidate_id === id) : undefined;
  const title = employee
    ? `${employee.name} · ${employee.emp_id}`
    : candidate ? `${candidate.name} · 待入职` : "人员";
  return (
    <Modal title={title} onClose={onClose}>
      {employee?.status === "pending_onboard" ? (
        <PendingEmployeeBody employee={employee} master={master} store={store} run={run} onClose={onClose} />
      ) : null}
      {employee && employee.status !== "pending_onboard" ? <EmployeeBody employee={employee} master={master} asOf={asOf} store={store} run={run} /> : null}
      {candidate ? <CandidateBody candidateId={candidate.candidate_id} master={master} store={store} run={run} onClose={onClose} /> : null}
    </Modal>
  );
}

function EmployeeBody({
  employee,
  master,
  asOf,
  store,
  run,
}: {
  employee: Employee;
  master: MasterData;
  asOf: string;
  store: WorkspaceStore;
  run: (work: () => Promise<string | void>) => Promise<void>;
}) {
  const lights = complianceLights(employee, asOf);
  const history = master.salary_history.filter((row) => row.emp_id === employee.emp_id);
  const protectedLabels = [
    employee.protection.pregnancy ? "孕期" : "",
    employee.protection.maternity ? "产期" : "",
    employee.protection.lactation ? "哺乳期" : "",
    employee.protection.paternity ? "陪产假" : "",
    employee.protection.parental ? "育儿假" : "",
    employee.protection.medical_period ? "医疗期" : "",
    employee.protection.work_injury ? "工伤" : "",
    employee.protection.long_service_near_retire ? "长期服务且临近退休" : "",
  ].filter(Boolean);
  return (
    <div className="space-y-4 text-sm leading-6">
      <p>{deptName(master, employee.dept_id)} · {positionName(master, employee.position_id)} · {employee.job_level} · {STATUS_LABEL[employee.status]}</p>
      <p>用工主体 {employee.legal_entity_name} · 参保 {cityName(master, employee.social_city_code)} · 月薪 {displaySalary(employee.monthly_salary, employee.status)}</p>
      {employee.monthly_salary === 0 ? (
        <Button variant="ghost" onClick={() => void run(() => saveEvent(store, {
          event_type: "clear_unfilled_salary",
          status: "confirmed",
          source: "roster-manual",
          emp_id: employee.emp_id,
          payload: { emp_id: employee.emp_id },
        }))}>这是误写成的 0 元，改为未填</Button>
      ) : null}
      <p>汇报对象 {employee.manager_emp_id ? `${master.employees.find((item) => item.emp_id === employee.manager_emp_id)?.name ?? ""} ${employee.manager_emp_id}` : "无"}</p>
      {protectedLabels.length ? <Banner tone="bad">保护标记：{protectedLabels.join("、")}。不能自动办理解除。</Banner> : null}
      {(() => {
        const service = trainingSummary(master, employee.emp_id, asOf);
        if (!service.lines.length) return null;
        return <p>专项培训服务期仍在计算范围内：剩余 {service.remainingDays} 天，违约金上限 {service.cap.toFixed(2)} 元。只作提示，不自动扣款，也不自动解除。</p>;
      })()}
      <form className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(async () => {
          const firstWork = readDate(data, "first_work_date", "首次参加工作日期", true);
          return saveEvent(store, {
            event_type: "profile_date_save",
            status: "confirmed",
            source: "roster-manual",
            emp_id: employee.emp_id,
            payload: { emp_id: employee.emp_id, first_work_date: firstWork },
          });
        });
      }}>
        <DateField label="首次参加工作" name="first_work_date" defaultValue={employee.first_work_date ?? ""} />
        <Button type="submit">保存参加工作日期</Button>
      </form>
      {!isSalaryFilled(employee.monthly_salary, employee.status) && employee.status !== "resigned" ? (
        <p className="text-[#D9822B]">缺月薪。月薪未填，不按 0 元计，也不能据此做薪酬对照。</p>
      ) : null}
      <ul className="space-y-1">
        {lights.filter((light) => !(light.code === "clear" && !isSalaryFilled(employee.monthly_salary, employee.status))).map((light) => (
          <li key={light.code}>{light.level === "red" ? "红灯" : light.level === "yellow" ? "黄灯" : "绿灯"} · {light.message}</li>
        ))}
      </ul>
      <div>
        <h3 className="font-semibold text-[#1E3A5F]">履历</h3>
        {history.length === 0 ? <p className="text-[#1E3A5F]/70">还没有履历行。</p> : (
          <ul className="mt-1 space-y-1">
            {history.map((row) => (
              <li key={row.history_id}>{row.effective_date} · {row.reason} · 月薪 {displaySalary(row.monthly_salary)} · {cityName(master, row.social_city_code)}</li>
            ))}
          </ul>
        )}
      </div>
      {employee.status === "probation" ? (
        <form noValidate className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const regularDate = readDate(data, "regular_date", "转正日期");
            return saveEvent(store, {
              event_type: "regularize",
              status: "confirmed",
              source: "roster-manual",
              emp_id: employee.emp_id,
              payload: { regular_date: regularDate },
            });
          });
        }}>
          <DateField label="转正日期" name="regular_date" defaultValue={employee.probation_end_date ?? asOf} />
          <Button type="submit">办理转正</Button>
        </form>
      ) : null}
      {employee.status === "probation" || employee.status === "active" ? (
        <form noValidate className="grid gap-3 md:grid-cols-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const effective = readDate(data, "effective_date", "生效日期");
            const salaryText = String(data.get("monthly_salary") ?? "").trim();
            return saveEvent(store, {
              event_type: "change_assignment",
              status: "confirmed",
              source: "roster-manual",
              emp_id: employee.emp_id,
              effective_date: effective,
              payload: {
                dept_id: String(data.get("dept_id") ?? ""),
                position_id: String(data.get("position_id") ?? ""),
                job_level: String(data.get("job_level") ?? ""),
                manager_emp_id: String(data.get("manager_emp_id") ?? ""),
                social_city_code: String(data.get("social_city_code") ?? ""),
                ...(salaryText === "" ? {} : { monthly_salary: Number(salaryText) }),
                effective_date: effective,
              },
            });
          });
        }}>
          <SelectField label="部门" name="dept_id" defaultValue={employee.dept_id}>
            {master.departments.map((item) => <option key={item.dept_id} value={item.dept_id}>{item.name}</option>)}
          </SelectField>
          <SelectField label="岗位" name="position_id" defaultValue={employee.position_id}>
            {master.positions.map((item) => <option key={item.position_id} value={item.position_id}>{item.name}</option>)}
          </SelectField>
          <Field label="职级" name="job_level" defaultValue={employee.job_level} />
          <SelectField label="汇报对象" name="manager_emp_id" defaultValue={employee.manager_emp_id ?? ""}>
            <option value="">无</option>
            {master.employees.filter((item) => item.emp_id !== employee.emp_id && item.status !== "resigned" && item.status !== "pending_onboard").map((item) => (
              <option key={item.emp_id} value={item.emp_id}>{item.name} {item.emp_id}</option>
            ))}
          </SelectField>
          <SelectField label="参保城市" name="social_city_code" defaultValue={employee.social_city_code}>
            {master.rules_global.city_configs.map((item) => <option key={item.city_code} value={item.city_code}>{item.city_name}</option>)}
          </SelectField>
          <Field label="月薪" name="monthly_salary" type="number" min={0} step="0.01" placeholder="未填" defaultValue={employee.monthly_salary ?? ""} />
          <DateField label="生效日期" name="effective_date" defaultValue={asOf} />
          <div className="md:col-span-2"><Button type="submit">保存调岗调薪</Button></div>
        </form>
      ) : null}
      {employee.status === "probation" || employee.status === "active" ? (
        <form noValidate className="grid gap-3 md:grid-cols-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const ack = data.get("protection_ack") === "on";
          void run(async () => {
            const leaveDate = readDate(data, "leave_date", "离职日期");
            return saveEvent(store, {
              event_type: "resign",
              status: "confirmed",
              source: "roster-manual",
              emp_id: employee.emp_id,
              payload: {
                leave_date: leaveDate,
                leave_type: String(data.get("leave_type") ?? ""),
                leave_risk_case_id: String(data.get("leave_risk_case_id") ?? ""),
                manual_hr_confirmed: true,
                protection_ack: ack,
                auto_execute: false,
              },
            });
          });
        }}>
          <DateField label="离职日期" name="leave_date" defaultValue={asOf} />
          <SelectField label="离职类型" name="leave_type" defaultValue="主动离职">
            <option>主动离职</option>
            <option>协商一致</option>
            <option>合同到期</option>
            <option>试用期解除</option>
            <option>其他</option>
          </SelectField>
          <Field label="风控结论编号（可空）" name="leave_risk_case_id" placeholder="留给以后的离职风控台" />
          {protectedLabels.length ? (
            <label className="flex items-start gap-2 md:col-span-2">
              <input name="protection_ack" type="checkbox" className="mt-1" />
              <span>我已核对保护情形，仍要由人工登记这名员工离职。系统不会自动解除。</span>
            </label>
          ) : null}
          <div className="md:col-span-2"><Button type="submit" variant="danger">办理离职</Button></div>
        </form>
      ) : null}
      <form noValidate className="grid gap-3 md:grid-cols-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(async () => {
          const contractEnd = readDate(data, "contract_end", "合同结束", true);
          const signDate = readDate(data, "sign_date", "签订日期", true);
          return saveEvent(store, {
            event_type: "update_contract",
            status: "confirmed",
            source: "roster-manual",
            emp_id: employee.emp_id,
            payload: {
              contract_written_signed: data.get("signed") === "yes",
              contract_type: String(data.get("contract_type") ?? "none"),
              contract_term_count: Number(data.get("term_count") ?? 0),
              contract_end: contractEnd || null,
              contract_sign_date: signDate || null,
            },
          });
        });
      }}>
        <SelectField label="书面合同" name="signed" defaultValue={employee.contract_written_signed ? "yes" : "no"}>
          <option value="yes">已签订</option>
          <option value="no">未签订</option>
        </SelectField>
        <SelectField label="合同类型" name="contract_type" defaultValue={employee.contract_type}>
          <option value="fixed">固定期限</option>
          <option value="open_ended">无固定期限</option>
          <option value="task">任务期限</option>
          <option value="none">未签</option>
        </SelectField>
        <Field label="固定期限已签次数" name="term_count" type="number" min={0} defaultValue={employee.contract_term_count} />
        <DateField label="合同结束" name="contract_end" defaultValue={employee.contract_end ?? ""} />
        <DateField label="签订日期" name="sign_date" defaultValue={employee.contract_sign_date ?? ""} />
        <div className="md:col-span-2"><Button type="submit" variant="ghost">保存合同</Button></div>
      </form>
    </div>
  );
}

function CandidateBody({
  candidateId,
  master,
  store,
  run,
  onClose,
}: {
  candidateId: string;
  master: MasterData;
  store: WorkspaceStore;
  run: (work: () => Promise<string | void>) => Promise<void>;
  onClose: () => void;
}) {
  const candidate = master.candidates.find((item) => item.candidate_id === candidateId);
  if (!candidate) return null;
  return (
    <div className="space-y-4 text-sm">
      <p>候选人编号 {candidate.candidate_id}。报到前不生成工号，不进入在职、发薪、考勤和组织体检，只占用编制。</p>
      <p>{candidate.legal_entity_name} · {deptName(master, candidate.dept_id)} · 计划报到 {candidate.planned_onboard_date ?? "未定"} · 月薪 {displaySalary(candidate.expected_monthly_salary, "pending_onboard")}</p>
      <form noValidate className="grid gap-3 md:grid-cols-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(async () => {
          const hireDate = readDate(data, "hire_date", "入职日期");
          const probationEnd = readDate(data, "probation_end_date", "试用期到期日", true);
          const result = await store.commitDraft({
            event_type: "onboard",
            status: "confirmed",
            source: "roster-manual",
            candidate_id: candidate.candidate_id,
            payload: {
              as_status: String(data.get("as_status") ?? "probation"),
              hire_date: hireDate,
              first_work_date: readDate(data, "first_work_date", "首次参加工作日期", true),
              monthly_salary: String(data.get("monthly_salary") ?? "").trim() === "" ? null : Number(data.get("monthly_salary")),
              probation_end_date: probationEnd || null,
              dept_id: candidate.dept_id,
              position_id: candidate.position_id,
              job_level: candidate.job_level,
              legal_entity_id: candidate.legal_entity_id,
              legal_entity_name: candidate.legal_entity_name,
              social_city_code: candidate.social_city_code,
              name: candidate.name,
              contract_written_signed: data.get("signed") === "yes",
              contract_type: data.get("signed") === "yes" ? "fixed" : "none",
            },
          });
          onClose();
          return result.message;
        });
      }}>
        <SelectField label="入职后状态" name="as_status" defaultValue="probation">
          <option value="probation">试用期</option>
          <option value="active">在职</option>
        </SelectField>
        <DateField label="入职日期" name="hire_date" defaultValue={candidate.planned_onboard_date ?? ""} />
        <DateField label="首次参加工作" name="first_work_date" />
        <Field label="月薪" name="monthly_salary" type="number" min={0} step="0.01" defaultValue={candidate.expected_monthly_salary ?? ""} />
        <DateField label="试用期到期日" name="probation_end_date" />
        <SelectField label="书面合同" name="signed" defaultValue="no">
          <option value="no">尚未签订</option>
          <option value="yes">已签订</option>
        </SelectField>
        <div className="md:col-span-2 flex gap-2">
          <Button type="submit">办理入职</Button>
          <Button type="button" variant="ghost" onClick={() => void run(async () => {
            const result = await store.commitDraft({
              event_type: "withdraw_offer",
              status: "confirmed",
              source: "roster-manual",
              candidate_id: candidate.candidate_id,
              payload: { candidate_id: candidate.candidate_id },
            });
            onClose();
            return result?.message ?? "已撤回录用。";
          })}>撤回录用</Button>
        </div>
      </form>
    </div>
  );
}

async function saveEvent(store: WorkspaceStore, event: DraftInput) {
  const result = await store.commitDraft(event);
  return result.message;
}

function PendingEmployeeBody({
  employee,
  master,
  store,
  run,
  onClose,
}: {
  employee: Employee;
  master: MasterData;
  store: WorkspaceStore;
  run: (work: () => Promise<string | void>) => Promise<void>;
  onClose: () => void;
}) {
  return (
    <div className="space-y-4 text-sm">
      <p>工号 {employee.emp_id} 已预留。报到前不进入在职、发薪、考勤和组织体检，只占用编制。办理入职沿用这个工号，不会另造新工号。</p>
      <p>{employee.legal_entity_name} · {deptName(master, employee.dept_id)} · {positionName(master, employee.position_id)} · 计划报到 {employee.planned_onboard_date ?? "未定"} · 月薪 {displaySalary(employee.monthly_salary, "pending_onboard")}</p>
      <form noValidate className="grid gap-3 md:grid-cols-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(async () => {
          const hireDate = readDate(data, "hire_date", "入职日期");
          const probationEnd = readDate(data, "probation_end_date", "试用期到期日", true);
          const salaryText = String(data.get("monthly_salary") ?? "").trim();
          const result = await store.commitDraft({
            event_type: "onboard",
            status: "confirmed",
            source: "roster-manual",
            emp_id: employee.emp_id,
            payload: {
              emp_id: employee.emp_id,
              name: employee.name,
              as_status: String(data.get("as_status") ?? "probation"),
              hire_date: hireDate,
              first_work_date: readDate(data, "first_work_date", "首次参加工作日期", true),
              monthly_salary: salaryText ? Number(salaryText) : null,
              probation_end_date: probationEnd || null,
              dept_id: employee.dept_id,
              position_id: employee.position_id,
              job_level: employee.job_level,
              legal_entity_id: employee.legal_entity_id,
              legal_entity_name: employee.legal_entity_name,
              social_city_code: employee.social_city_code,
              contract_written_signed: data.get("signed") === "yes",
              contract_type: data.get("signed") === "yes" ? "fixed" : "none",
            },
          });
          onClose();
          return result.message;
        });
      }}>
        <SelectField label="入职后状态" name="as_status" defaultValue="probation">
          <option value="probation">试用期</option>
          <option value="active">在职</option>
        </SelectField>
        <DateField label="入职日期" name="hire_date" defaultValue={employee.planned_onboard_date ?? ""} />
        <DateField label="首次参加工作" name="first_work_date" />
        <Field label="月薪" name="monthly_salary" type="number" min={0} step="0.01" placeholder="可空" defaultValue={employee.monthly_salary ? employee.monthly_salary : ""} />
        <DateField label="试用期到期日" name="probation_end_date" />
        <SelectField label="书面合同" name="signed" defaultValue="no">
          <option value="no">尚未签订</option>
          <option value="yes">已签订</option>
        </SelectField>
        <div className="md:col-span-2 flex gap-2">
          <Button type="submit">办理入职</Button>
          <Button type="button" variant="ghost" onClick={() => void run(async () => {
            const result = await store.commitDraft({
              event_type: "withdraw_offer",
              status: "confirmed",
              source: "roster-manual",
              emp_id: employee.emp_id,
              payload: { emp_id: employee.emp_id },
            });
            onClose();
            return result.message;
          })}>撤回录用</Button>
        </div>
      </form>
    </div>
  );
}

function OfferDialog({
  master,
  store,
  run,
  onClose,
}: {
  master: MasterData;
  store: WorkspaceStore;
  run: (work: () => Promise<string | void>) => Promise<void>;
  onClose: () => void;
}) {
  const ready = master.legal_entities.length > 0 && master.departments.length > 0 && master.positions.length > 0;
  const offerCities = [...new Set([
    ...master.employees.map((item) => item.social_city_code),
    ...master.candidates.filter((item) => item.status === "pending_onboard").map((item) => item.social_city_code),
  ].filter(Boolean))].map((code) => ({ code, name: cityName(master, code) }));
  return (
    <Modal title="录用为待入职" onClose={onClose}>
      {ready ? (
        <form noValidate className="grid gap-3 md:grid-cols-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const name = String(data.get("name") ?? "").trim();
            if (!name) throw new Error("请填写姓名。");
            const entityId = String(data.get("legal_entity_id") ?? "");
            if (!entityId) throw new Error("请选择用工主体。");
            const deptId = String(data.get("dept_id") ?? "");
            if (!deptId) throw new Error("请选择部门。");
            const positionId = String(data.get("position_id") ?? "");
            if (!positionId) throw new Error("请选择岗位。");
            const planned = readDate(data, "planned_onboard_date", "计划报到");
            const entity = master.legal_entities.find((item) => item.legal_entity_id === entityId);
            const position = master.positions.find((item) => item.position_id === positionId);
            const result = await store.commitDraft({
              event_type: "confirm_offer",
              status: "confirmed",
              source: "roster-manual",
              payload: {
                name,
                legal_entity_id: entityId,
                legal_entity_name: entity?.legal_entity_name ?? "",
                dept_id: deptId,
                position_id: positionId,
                job_level: String(data.get("job_level") ?? "") || position?.job_level || "",
                social_city_code: String(data.get("social_city_code") ?? ""),
                planned_onboard_date: planned,
                expected_monthly_salary: Number(data.get("expected_monthly_salary") ?? 0) || null,
              },
            });
            onClose();
            return result.message;
          });
        }}>
          <Field label="姓名" name="name" />
          <SelectField label="用工主体" name="legal_entity_id" defaultValue="">
            <option value="">请选择</option>
            {master.legal_entities.map((item) => <option key={item.legal_entity_id} value={item.legal_entity_id}>{item.legal_entity_name}</option>)}
          </SelectField>
          <SelectField label="部门" name="dept_id" defaultValue="">
            <option value="">请选择</option>
            {master.departments.map((item) => <option key={item.dept_id} value={item.dept_id}>{item.name}</option>)}
          </SelectField>
          <SelectField label="岗位" name="position_id" defaultValue="">
            <option value="">请选择</option>
            {master.positions.map((item) => <option key={item.position_id} value={item.position_id}>{item.name}</option>)}
          </SelectField>
          <Field label="职级" name="job_level" placeholder="可空，默认用岗位上的职级" />
          {offerCities.length ? (
            <SelectField label="参保城市" name="social_city_code" defaultValue="">
              <option value="">请选择</option>
              {offerCities.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </SelectField>
          ) : (
            <Field label="参保城市编码" name="social_city_code" placeholder="与规则中的城市编码一致，不预列示意城市" />
          )}
          <DateField label="计划报到" name="planned_onboard_date" />
          <Field label="期望月薪" name="expected_monthly_salary" type="number" min={0} step="0.01" />
          <div className="md:col-span-2"><Button type="submit">确认录用</Button></div>
        </form>
      ) : (
        <div className="space-y-3 text-sm leading-6">
          <p>当前主数据里还没有完整的用工主体、部门或岗位。请先维护组织，或到迁移页导入。这里不会预填演示公司。</p>
          <Button onClick={onClose}>关闭</Button>
        </div>
      )}
    </Modal>
  );
}

function OrgDialog({
  master,
  store,
  run,
  onClose,
}: {
  master: MasterData;
  store: WorkspaceStore;
  run: (work: () => Promise<string | void>) => Promise<void>;
  onClose: () => void;
}) {
  return (
    <Modal title="维护组织" onClose={onClose}>
      <p className="mb-3 text-sm leading-6 text-[#1E3A5F]/80">写入的是当前正在查看的这套库。正式库不会自动带上演示公司。</p>
      {master.legal_entities.length ? (
        <ul className="mb-3 text-sm text-[#1E3A5F]">
          {master.legal_entities.map((item) => <li key={item.legal_entity_id}>{item.legal_entity_name}（{item.legal_entity_id}）</li>)}
        </ul>
      ) : <p className="mb-3 text-sm text-[#1E3A5F]/70">还没有用工主体。</p>}
      <form noValidate className="grid gap-3 md:grid-cols-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(async () => {
          const result = await store.commitDraft({
            event_type: "maintain_org",
            status: "confirmed",
            source: "roster-manual",
            payload: {
              legal_entity_id: String(data.get("legal_entity_id") ?? "").trim(),
              legal_entity_name: String(data.get("legal_entity_name") ?? "").trim(),
              dept_id: String(data.get("dept_id") ?? "").trim(),
              dept_name: String(data.get("dept_name") ?? "").trim(),
              position_id: String(data.get("position_id") ?? "").trim(),
              position_name: String(data.get("position_name") ?? "").trim(),
              job_level: String(data.get("job_level") ?? "").trim(),
            },
          });
          onClose();
          return result.message;
        });
      }}>
        <Field label="用工主体编码" name="legal_entity_id" />
        <Field label="用工主体名称" name="legal_entity_name" />
        <Field label="部门编码" name="dept_id" />
        <Field label="部门名称" name="dept_name" />
        <Field label="岗位编码" name="position_id" />
        <Field label="岗位名称" name="position_name" />
        <Field label="岗位职级" name="job_level" />
        <div className="md:col-span-2"><Button type="submit">保存到当前库</Button></div>
      </form>
    </Modal>
  );
}

function ImportDialog({
  store,
  run,
  onClose,
}: {
  store: WorkspaceStore;
  run: (work: () => Promise<string | void>) => Promise<void>;
  onClose: () => void;
}) {
  const [records, setRecords] = useState<Record<string, unknown>[] | null>(null);
  const [mapping, setMapping] = useState<Record<keyof RosterRow, string | null> | null>(null);
  const [preview, setPreview] = useState<RosterPreview | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const headers = records?.length ? Object.keys(records[0]) : [];

  return (
    <Modal title="导入花名册" onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p>先对照列名。待入职可以没有工号。改了月薪、部门、职级、参保城市或汇报对象，必须有生效日期。确认前不会改现有数据，也不会删除表里没出现的人。</p>
        <label className="inline-flex cursor-pointer rounded-lg border border-[#1E3A5F]/20 bg-white px-3 py-2 text-sm text-[#1E3A5F]">
          选择花名册表格
          <input
          className="sr-only"
          type="file"
          accept=".xlsx,.xls"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const rows = readRosterSheet(await file.arrayBuffer());
            if (!rows.length) {
              setLocalError("表格里没有数据行。");
              return;
            }
            setRecords(rows);
            setMapping(suggestMapping(Object.keys(rows[0])));
            setPreview(null);
            setLocalError(null);
          }}
        />
        </label>
        {localError ? <Banner tone="bad">{localError}</Banner> : null}
        {mapping && records ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {ROSTER_COLUMNS.map((column) => (
              <SelectField
                key={column.field}
                label={column.headers[0]}
                value={mapping[column.field] ?? ""}
                onChange={(event) => setMapping({ ...mapping, [column.field]: event.target.value || null })}
              >
                <option value="">不导入</option>
                {headers.map((header) => <option key={header} value={header}>{header}</option>)}
              </SelectField>
            ))}
          </div>
        ) : null}
        {mapping && records ? (
          <Button variant="ghost" onClick={async () => {
            const next = await store.previewRoster(mapRecords(records, mapping));
            setPreview(next);
          }}>预览冲突</Button>
        ) : null}
        {preview ? (
          <div className="space-y-2">
            <p>新增 {preview.added.length} 行，变更 {preview.changed.length} 行，未改 {preview.unchanged} 行。</p>
            {preview.errors.map((item) => <Banner key={item} tone="bad">{item}</Banner>)}
            {preview.changed.slice(0, 6).map((item) => <p key={item.key}>{item.name}（{item.key}）：{item.detail}</p>)}
            <Button
              disabled={preview.errors.length > 0}
              onClick={() => void run(async () => {
                if (!records || !mapping) return;
                await store.applyRoster(mapRecords(records, mapping), { confirm: true });
                onClose();
                return "花名册已按确认结果写入。";
              })}
            >确认导入</Button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
