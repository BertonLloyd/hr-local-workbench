import type { Diagnosis, OrgNode } from "../types";
import type { Rules } from "./rules";
import { formatLimit, formatPct, potentialSentence, salarySentence } from "./sentences";

export type SummaryBlock = {
  title: string;
  lines: string[];
};

export type Summary = {
  bloat: SummaryBlock;
  officers: SummaryBlock;
  overload: SummaryBlock;
  advice: SummaryBlock;
};

function roleOf(node: OrgNode): string {
  return node.person.title || node.person.rank || "未填岗位";
}

function splitAdvice(direct: number, maxSpan: number): string {
  const target = Math.max(1, Math.min(8, maxSpan));
  const groups = Math.max(2, Math.ceil(direct / target));
  const low = Math.floor(direct / groups);
  const high = Math.ceil(direct / groups);
  const size = low === high ? `${low} 人` : `${low} 到 ${high} 人`;
  return `建议拆成 ${groups} 个小组，每组约 ${size}，并且每组不超过健康上限 ${maxSpan} 人。`;
}

export function buildSummary(diagnosis: Diagnosis, rules: Rules): Summary {
  const bloat: string[] = [];
  if (diagnosis.maxDepth > rules.maxDepth) {
    bloat.push(`从最高负责人到最基层共 ${diagnosis.maxDepth} 层，超过健康红线 ${rules.maxDepth} 层。`);
    if (diagnosis.deepPaths.length === 0) {
      bloat.push("存在超过健康层级的人员，但没能还原完整路径。");
    } else {
      bloat.push("超标路径：");
      for (const path of diagnosis.deepPaths) {
        bloat.push(`${path.join(" → ")}（第 ${path.length} 层）`);
      }
    }
  } else if (diagnosis.total === 0) {
    bloat.push("还没有可诊断的花名册。");
  } else {
    bloat.push(`最深 ${diagnosis.maxDepth} 层，未超过健康红线 ${rules.maxDepth} 层。`);
  }

  const officers: string[] = [];
  const limit = formatLimit(rules.officerRatioLimit);
  if (diagnosis.total === 0) {
    officers.push("没有人员，暂不算官兵比。");
  } else if (diagnosis.officerRatio > rules.officerRatioLimit) {
    officers.push(`全公司管理者 ${diagnosis.managerByRankCount} 人，占 ${formatPct(diagnosis.officerRatio)}，高于红线 ${limit}。`);
  } else {
    officers.push(`全公司管理者 ${diagnosis.managerByRankCount} 人，占 ${formatPct(diagnosis.officerRatio)}，未高于红线 ${limit}。`);
  }
  if (diagnosis.narrow.length) {
    officers.push(rules.minSpan === 3 ? "仅管 1–2 人、疑似虚设管理岗：" : `直接下属不足 ${rules.minSpan} 人：`);
    for (const node of diagnosis.narrow) {
      officers.push(`${node.person.name}（${roleOf(node)}，${node.person.dept || "未填部门"}）${node.warning}`);
    }
  } else {
    officers.push("没有直接下属落在过窄区间的管理者。");
  }
  const hotDepts = diagnosis.depts.filter((dept) => dept.headcount > 0 && dept.officerRatio > rules.officerRatioLimit);
  if (hotDepts.length) {
    officers.push(`部门官兵比高于红线：${hotDepts.map((dept) => `${dept.dept} ${formatPct(dept.officerRatio)}`).join("、")}。`);
  }
  if (diagnosis.salaryRatio != null) {
    officers.push(salarySentence(diagnosis.salaryRatio) + "。");
  }

  const overload: string[] = [];
  if (!diagnosis.wide.length) {
    overload.push("没有直接下属超过健康上限的主管。");
  } else {
    for (const node of diagnosis.wide) {
      overload.push(`${node.person.name}（${roleOf(node)}，${node.person.dept || "未填部门"}）${node.warning}。`);
      overload.push(splitAdvice(node.direct, rules.maxSpan));
    }
  }

  const advice: string[] = [];
  advice.push(potentialSentence(diagnosis.microCount, rules.minSpan, diagnosis.flattenedDepth, diagnosis.maxDepth) + "。");
  if (diagnosis.narrow.length) {
    advice.push(
      `建议将${diagnosis.narrow.map((node) => node.person.name).join("、")}的下属改挂到各自的上一级，这些岗位不再单独占一层。`,
    );
  }
  for (const node of diagnosis.wide) {
    advice.push(`${node.person.name}直管 ${node.direct} 人。${splitAdvice(node.direct, rules.maxSpan)}`);
  }
  advice.push(`调整目标：汇报层级不超过 ${rules.maxDepth} 层，官兵比不超过 ${limit}。`);
  if (diagnosis.notices.some((notice) => notice.level === "error")) {
    advice.push("花名册里还有孤立节点或循环汇报，先改对汇报关系，再谈扁平化。");
  }

  return {
    bloat: { title: "层级臃肿点", lines: bloat },
    officers: { title: "官多兵少清单", lines: officers },
    overload: { title: "负荷过载主管清单", lines: overload },
    advice: { title: "组织扁平化调整建议", lines: advice },
  };
}
