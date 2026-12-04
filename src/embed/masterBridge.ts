import type { DraftInput, MasterData } from "../domain/types";
import { daysBetween } from "../domain/dates";
import { listOnJob, listOrgHealthPopulation, severanceNBase } from "../domain/queries";
import { bonusTaxableEstimate } from "../domain/chains";
import { annualLeave } from "../domain/phase3";
import { trainingFeeByMonth, trainingSummary } from "../domain/training";
import { isSalaryFilled } from "../domain/salary";

function deptName(master: MasterData, deptId: string): string {
  return master.departments.find((item) => item.dept_id === deptId)?.name ?? deptId;
}

function positionName(master: MasterData, positionId: string): string {
  return master.positions.find((item) => item.position_id === positionId)?.name ?? positionId;
}

function priorAverage(master: MasterData, empId: string, asOf: string): number | null {
  const rows = master.monthly_payroll.filter((row) => row.emp_id === empId && row.status === "locked" && row.period < asOf.slice(0, 7));
  if (!rows.length) return null;
  return Math.round((rows.reduce((sum, row) => sum + row.gross_pay, 0) / rows.length) * 100) / 100;
}

function nextPeriod(period: string): string {
  const [year, month] = period.split("-").map(Number);
  if (month === 12) return `${year + 1}-01`;
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

export function bootPayload(tool: string, master: MasterData, asOf: string, focusEmpId?: string | null): Record<string, unknown> {
  const period = asOf.slice(0, 7);
  const people = listOnJob(master).filter((person) => isSalaryFilled(person.monthly_salary, person.status));
  if (tool === "holiday") {
    return {
      dataset: {
        source: "import",
        employees: people.map((person) => ({
          id: person.emp_id,
          name: person.name,
          department: deptName(master, person.dept_id),
          period,
          baseSalary: person.monthly_salary,
          grossSalary: person.monthly_salary,
          netSalary: person.monthly_salary,
          customBase: null,
          recognizedStatutoryHours: null,
          personalLeaveDays: 0,
          sickLeaveDays: 0,
          missingPunchCount: 0,
          daily: [],
          weekdayHours: 0,
          restHours: 0,
          statutoryHours: 0,
        })),
      },
    };
  }
  if (tool === "sibase") {
    const cities = master.rules_global.city_configs.map((city) => ({
      id: city.city_code,
      name: city.city_name,
      sourceNote: city.disclaimer,
      siOldLower: city.si_base_floor,
      siOldUpper: city.si_base_cap,
      siNewLower: city.si_base_floor,
      siNewUpper: city.si_base_cap,
      hfOldLower: city.hf_base_floor,
      hfOldUpper: city.hf_base_cap,
      hfNewLower: city.hf_base_floor,
      hfNewUpper: city.hf_base_cap,
      pensionEr: city.pension_er * 100,
      pensionEe: city.pension_ee * 100,
      medicalEr: city.medical_er * 100,
      medicalEe: city.medical_ee * 100,
      criticalEr: 0,
      criticalEe: 0,
      unempEr: city.unemployment_er * 100,
      unempEe: city.unemployment_ee * 100,
      injuryEr: city.injury_er * 100,
      hfEr: city.hf_er * 100,
      hfEe: city.hf_ee * 100,
    }));
    return {
      rules: {
        version: 1,
        activeCityId: people[0]?.social_city_code || cities[0]?.id || "",
        retroMonths: 0,
        cities,
      },
      employees: people.map((person) => {
        const hiredThisYear = person.hire_date?.startsWith(asOf.slice(0, 4)) ?? false;
        const average = hiredThisYear ? person.monthly_salary : (priorAverage(master, person.emp_id, asOf) ?? person.monthly_salary);
        return {
          id: person.emp_id,
          name: person.name,
          department: deptName(master, person.dept_id),
          oldSiBase: person.declared_si_base ?? average,
          oldHfBase: person.declared_hf_base ?? average,
          avgWage: average,
          cityId: person.social_city_code,
        };
      }),
    };
  }
  if (tool === "org") {
    return {
      people: listOrgHealthPopulation(master).map((person, index) => ({
        id: person.emp_id,
        name: person.name,
        title: positionName(master, person.position_id),
        dept: deptName(master, person.dept_id),
        rank: person.job_level || "未填",
        salary: person.monthly_salary,
        managerName: person.manager_emp_id || "无",
        rowNumber: index + 2,
      })),
    };
  }
  if (tool === "performance") {
    const gradeOf = (value: string | null) => (value === "甲" || value === "A" ? "A" : value === "丙" || value === "C" ? "C" : "B");
    return {
      employees: people.map((person) => ({
        id: person.emp_id,
        name: person.name,
        department: deptName(master, person.dept_id),
        position: positionName(master, person.position_id),
        kpiScore: 80,
        initialGradeId: gradeOf(person.performance_grade),
        calibratedGradeId: gradeOf(person.performance_grade),
        bonusBase: person.annual_bonus_planned ?? person.monthly_salary ?? 0,
      })),
    };
  }
  if (tool === "bonus") {
    const year = asOf.slice(0, 4);
    return {
      inputs: people.map((person) => {
        const taxable = bonusTaxableEstimate(master, person.emp_id, year);
        const locked = master.monthly_payroll.filter((row) => row.emp_id === person.emp_id && row.status === "locked" && row.period.startsWith(year));
        const prepaid = locked.reduce((sum, row) => sum + (row.tax_withheld ?? 0), 0);
        return {
          id: person.emp_id,
          name: person.name,
          department: deptName(master, person.dept_id),
          role: positionName(master, person.position_id),
          monthlySalary: person.monthly_salary,
          annualTaxableIncome: taxable.amount,
          bonus: person.annual_bonus_planned ?? 0,
          prepaidTax: locked.length ? prepaid : null,
          socialInsurance: null,
          specialAdditional: null,
        };
      }),
    };
  }
  if (tool === "offer") {
    const first = people[0];
    return {
      overlay: first ? {
        job: {
          title: positionName(master, first.position_id),
          candidate: first.name,
          city: first.social_city_code,
          grade: first.job_level || "未填",
          band: { p25: 0, p50: first.monthly_salary, p75: 0, p90: 0 },
          valuation: 0,
          fdShares: 0,
          cliffYears: 1,
        },
        team: people.map((person) => ({
          id: person.emp_id,
          name: person.name,
          grade: person.job_level || "未填",
          monthly: person.monthly_salary,
        })),
      } : {},
    };
  }
  if (tool === "screening") {
    return {
      resumes: master.candidates.filter((item) => item.status === "pending_onboard" || !item.emp_id).map((item) => ({
        id: item.candidate_id,
        name: item.name,
        education: "本科",
        school: "",
        major: "",
        city: item.social_city_code,
        phone: "",
        email: "",
        expectedSalary: item.expected_monthly_salary,
        skills: [],
        summary: positionName(master, item.position_id),
        stints: [],
      })),
    };
  }
  if (tool === "severance") {
    const focused = focusEmpId ? people.find((item) => item.emp_id === focusEmpId) : undefined;
    const person = focused ?? people[0];
    if (!person) return {};
    const base = severanceNBase(master, person.emp_id, asOf);
    const latest = base.periods[base.periods.length - 1];
    const latestRow = latest
      ? master.monthly_payroll.find((row) => row.emp_id === person.emp_id && row.period === latest.period && row.status === "locked")
      : undefined;
    return {
      employee: {
        name: person.name,
        hireDate: person.hire_date ?? asOf,
        leaveDate: asOf,
        avgWage: base.average ?? person.monthly_salary ?? 0,
        lastMonthPay: latestRow?.net_pay ?? latest?.gross_pay ?? person.monthly_salary ?? 0,
        monthlySalary: person.monthly_salary ?? 0,
        unusedLeaveDays: person ? (annualLeave(person, master, Number(asOf.slice(0, 4))).remaining ?? 0) : 0,
        contractSigned: person.contract_written_signed,
      },
      protectedFlags: {
        pregnancy: Boolean(person.protection.pregnancy || person.protection.maternity || person.protection.lactation || person.protection.paternity || person.protection.parental),
        medicalPeriod: person.protection.medical_period,
        workInjury: person.protection.work_injury,
        nearRetirement: person.protection.long_service_near_retire,
        occupational: false,
      },
      trainingCaps: {
        lines: listOnJob(master).map((item) => {
          const summary = trainingSummary(master, item.emp_id, asOf);
          return { empId: item.emp_id, name: item.name, cap: summary.cap, remainingDays: summary.remainingDays };
        }).filter((item) => item.cap > 0),
      },
    };
  }
  if (tool === "payrollSandbox") {
    const now = Date.now();
    const audit = { createdAt: now, updatedAt: now, deleted: false, deletedAt: null };
    const schemeId = "hr-master-scheme";
    const structureId = "hr-master-structure";
    const componentId = "hr-base";
    return {
      payroll: {
        schemes: [{ ...audit, id: schemeId, name: "主数据月薪", templateId: "custom" }],
        components: [{
          ...audit,
          id: componentId,
          schemeId,
          code: "HR_BASE",
          name: "月薪",
          description: "按花名册月薪试算，不写入正式账期。",
          nature: "earning",
          taxTreatment: "pretax",
          calcType: "fixed",
          calcConfig: { kind: "fixed", amount: 0 },
          period: "monthly",
          scope: "all",
          status: "active",
        }],
        structures: [{
          ...audit,
          id: structureId,
          schemeId,
          name: "主数据月薪结构",
          description: "",
          status: "active",
          groups: [{ id: "hr-group", name: "薪酬项", order: 0 }],
          items: [{ id: "hr-item", componentId, groupId: "hr-group", order: 0 }],
        }],
        employees: people.map((person) => ({
          ...audit,
          id: `hr-${person.emp_id}`,
          schemeId,
          empNo: person.emp_id,
          name: person.name,
          department: deptName(master, person.dept_id),
          position: positionName(master, person.position_id),
          level: person.job_level || "",
          structureId,
          hireDate: person.hire_date ?? asOf,
          status: "active",
          overrides: [{
            id: `ov-${person.emp_id}`,
            componentId,
            effectiveMonth: "2000-01",
            overrideConfig: { kind: "fixed", amount: person.monthly_salary ?? 0 },
          }],
        })),
      },
    };
  }
  if (tool === "planning") {
    return {
      planning: {
        positions: people.map((person) => ({
          id: person.emp_id,
          department: deptName(master, person.dept_id),
          name: person.name,
          level: person.job_level || "",
          currentHeadcount: 1,
          monthlyHeadcount: Array.from({ length: 12 }, () => 1),
          monthlyFixedSalary: person.monthly_salary ?? 0,
          variableRatio: 0,
          socialInsurance: 0,
          welfare: 0,
          specialCost: 0,
          expectedArrivalMonth: 1,
          calcMethod: "ratio",
        })),
      },
    };
  }
  if (tool === "efficiency") {
    const year = Number(asOf.slice(0, 4));
    const locked = master.monthly_payroll.filter((row) => row.status === "locked" && row.period.startsWith(String(year)));
    const byEmp = new Map<string, typeof locked>();
    for (const row of locked) {
      const list = byEmp.get(row.emp_id) ?? [];
      list.push(row);
      byEmp.set(row.emp_id, list);
    }
    const cycleByEmp = new Map<string, number>();
    for (const candidate of master.candidates) {
      if (candidate.status !== "onboarded" && candidate.ats_stage !== "onboarded") continue;
      const person = master.employees.find((item) => item.emp_id === candidate.emp_id || item.candidate_id === candidate.candidate_id);
      if (!person?.hire_date?.startsWith(String(year))) continue;
      const demand = master.recruiting_demands.find((item) => item.dept_id === person.dept_id && item.position_id === person.position_id);
      const start = demand?.opened_on ?? candidate.created_at.slice(0, 10);
      const days = daysBetween(start, person.hire_date);
      if (Number.isFinite(days) && days >= 0) cycleByEmp.set(person.emp_id, days);
    }
    const trainedIds = [...new Set((master.training_records ?? []).filter((row) => row.kind === "special" && (row.signed_on || row.service_start).startsWith(String(year))).map((row) => row.emp_id))];
    const extras = trainedIds.filter((empId) => !byEmp.has(empId));
    return {
      ledger: {
        year,
        source: "import",
        staffing: {},
        recruitDemand: master.recruiting_demands
          .filter((item) => item.opened_on.startsWith(String(year)))
          .map((item) => ({
            department: deptName(master, item.dept_id),
            month: Number(item.opened_on.slice(5, 7)),
            demand: item.hc_gap,
          })),
        employees: [...byEmp.entries(), ...extras.map((empId) => [empId, [] as typeof locked] as const)].map(([empId, rows]) => {
          const person = master.employees.find((item) => item.emp_id === empId);
          const cycle = cycleByEmp.get(empId) ?? null;
          const hireMonth = person?.hire_date?.startsWith(String(year)) ? Number(person.hire_date.slice(5, 7)) : 0;
          return {
            id: empId,
            name: person?.name ?? empId,
            department: person ? deptName(master, person.dept_id) : "未填",
            role: person ? positionName(master, person.position_id) : "",
            hireDate: person?.hire_date ?? `${year}-01-01`,
            leaveDate: person?.leave_date ?? null,
            leaveType: person?.status === "resigned" ? "被动" : null,
            leaveReason: null,
            core: false,
            coreRole: false,
            months: Array.from({ length: 12 }, (_, index) => {
              const found = rows.find((row) => Number(row.period.slice(5, 7)) === index + 1);
              const hired = cycle != null && hireMonth === index + 1;
              return {
                month: index + 1,
                base: found?.gross_pay ?? 0,
                social: found?.employer_cost ?? 0,
                bonus: 0,
                welfare: 0,
                recruit: 0,
                training: trainingFeeByMonth(master, empId, year)[index],
                outsource: 0,
                output: 0,
                hired,
                cycleDays: hired ? cycle : null,
              };
            }),
          };
        }),
      },
    };
  }
  return {};
}

export function eventsFromSnapshot(tool: string, master: MasterData, snapshot: Record<string, unknown>, period: string): DraftInput[] {
  const events: DraftInput[] = [];
  if (tool === "holiday" && Array.isArray(snapshot.rows)) {
    for (const row of snapshot.rows as Array<Record<string, unknown>>) {
      const empId = String(row.id ?? "");
      if (!master.employees.some((person) => person.emp_id === empId)) continue;
      events.push({
        event_type: "attendance_upsert",
        status: "confirmed",
        source: "holiday-checker",
        emp_id: empId,
        payload: {
          period,
          emp_id: empId,
          overtime_pay: Number(row.payable ?? 0),
          deduction_pay: Number(row.absenceDeduct ?? 0),
          holiday_triple_hours: Number(row.pay300 ?? 0) > 0 ? 8 : 0,
          status: "draft",
        },
      });
      if (snapshot.payMode === "comp" && Number(row.restHours ?? 0) > 0) {
        events.push({
          event_type: "comp_time_grant",
          status: "confirmed",
          source: "holiday-checker",
          emp_id: empId,
          payload: { emp_id: empId, hours: Number(row.restHours), earned_on: `${period}-01`, expire_mode: "six_months" },
        });
      }
    }
  }
  if (tool === "sibase" && Array.isArray(snapshot.employees)) {
    for (const row of snapshot.employees as Array<Record<string, unknown>>) {
      events.push({
        event_type: "si_base_adjust",
        status: "confirmed",
        source: "si-hf-calculator",
        emp_id: String(row.id ?? ""),
        payload: { si_base: Number(row.newSiBase ?? 0), hf_base: Number(row.newHfBase ?? 0) },
      });
    }
  }
  if (tool === "performance" && Array.isArray(snapshot.employees)) {
    for (const row of snapshot.employees as Array<Record<string, unknown>>) {
      events.push({
        event_type: "performance_calibration",
        status: "confirmed",
        source: "performance-calibration",
        emp_id: String(row.id ?? ""),
        payload: { grade: String(row.grade ?? "B"), coef: 1 },
      });
    }
  }
  if (tool === "bonus" && Array.isArray(snapshot.people)) {
    for (const row of snapshot.people as Array<Record<string, unknown>>) {
      const original = Number(row.originBonus ?? 0);
      const suggested = Number(row.bonus ?? 0);
      const diff = Math.round((original - suggested) * 100) / 100;
      events.push({
        event_type: "bonus_optimization",
        status: "confirmed",
        source: "bonus-sandbox",
        emp_id: String(row.id ?? ""),
        payload: {
          original_bonus: original,
          suggested_bonus: suggested,
          pending_payout: diff > 0 ? { amount: diff, target_period: nextPeriod(period), reason: "年终奖避坑差额" } : undefined,
        },
      });
    }
  }
  if (tool === "org" && Array.isArray(snapshot.people)) {
    events.push({
      event_type: "org_flatten_suggestion",
      status: "confirmed",
      source: "org-span",
      payload: { note: "组织体检结论已确认，未在此步自动改汇报关系。" },
    });
    for (const row of snapshot.people as Array<Record<string, unknown>>) {
      const empId = String(row.id ?? "");
      const manager = String(row.managerName ?? "");
      const employee = master.employees.find((person) => person.emp_id === empId);
      if (!employee || !manager || manager === "无" || manager === (employee.manager_emp_id ?? "")) continue;
      if (!master.employees.some((person) => person.emp_id === manager)) continue;
      events.push({
        event_type: "reporting_line_change",
        status: "confirmed",
        source: "org-span",
        emp_id: empId,
        effective_date: period + "-01",
        payload: { manager_emp_id: manager, human_confirmed: true, effective_date: period + "-01", reason: "组织体检里人工确认的汇报关系" },
      });
    }
  }
  if (tool === "severance") {
    events.push({
      event_type: "severance_conclusion",
      status: "confirmed",
      source: "severance-risk",
      payload: snapshot,
    });
  }
  if (tool === "screening" && Array.isArray(snapshot.lights)) {
    for (const row of snapshot.lights as Array<Record<string, unknown>>) {
      events.push({
        event_type: "screening_conclusion",
        status: "confirmed",
        source: "resume-screening",
        candidate_id: String(row.id ?? ""),
        payload: { candidate_id: String(row.id ?? ""), light: row.light, score: row.score },
      });
    }
  }
  if (tool === "scorecard") {
    const candidateId = snapshot.candidateId ? String(snapshot.candidateId) : null;
    events.push({
      event_type: "scorecard_conclusion",
      status: "confirmed",
      source: "scorecard",
      candidate_id: candidateId,
      payload: { ...snapshot, candidate_id: candidateId },
    });
  }
  if (tool === "efficiency") {
    events.push({
      event_type: "efficiency_conclusion",
      status: "confirmed",
      source: "efficiency",
      payload: snapshot,
    });
  }
  if (tool === "offer") {
    const candidateId = String(snapshot.candidateId ?? "");
    const candidate = candidateId ? master.candidates.find((item) => item.candidate_id === candidateId) : undefined;
    if (candidate && !candidate.emp_id) {
      const monthly = Number(snapshot.monthly);
      events.push({
        event_type: "confirm_offer",
        status: "confirmed",
        source: "offer-calculator",
        candidate_id: candidate.candidate_id,
        payload: {
          candidate_id: candidate.candidate_id,
          name: candidate.name,
          legal_entity_id: candidate.legal_entity_id,
          legal_entity_name: candidate.legal_entity_name,
          dept_id: candidate.dept_id,
          position_id: candidate.position_id,
          job_level: candidate.job_level,
          social_city_code: candidate.social_city_code,
          planned_onboard_date: candidate.planned_onboard_date,
          expected_monthly_salary: Number.isFinite(monthly) && monthly > 0 ? monthly : null,
        },
      });
    }
    events.push({
      event_type: "scorecard_conclusion",
      status: "confirmed",
      source: "offer-calculator",
      candidate_id: candidate?.candidate_id ?? null,
      payload: {
        ...snapshot,
        candidate_id: candidate?.candidate_id ?? null,
        note: candidate ? "录用总包已按候选人编号进入待入职。" : "录用总包结论已保存。未指定候选人编号，没有按姓名新建人员。",
      },
    });
  }
  if (tool === "payrollSandbox") {
    events.push({
      event_type: "payroll_sandbox_trial",
      status: "confirmed",
      source: "payroll-sandbox",
      payload: { ...snapshot, note: "试算不写入月度工资。" },
    });
  }
  if (tool === "planning") {
    events.push({
      event_type: "planning_conclusion",
      status: "confirmed",
      source: "hr-planning",
      payload: snapshot,
    });
  }
  if (tool === "planning" && Array.isArray(snapshot.departments)) {
    for (const row of snapshot.departments as Array<Record<string, unknown>>) {
      const dept = master.departments.find((item) => item.name === String(row.name ?? ""));
      if (!dept) continue;
      events.push({
        event_type: "planning_hc_update",
        status: "confirmed",
        source: "hr-planning",
        payload: { dept_id: dept.dept_id, hc_plan: Number(row.hc_plan ?? dept.hc_plan) },
      });
    }
  }
  return events.filter((event) => event.event_type);
}
