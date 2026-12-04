export const PRODUCT_TITLE = "AI 离职补偿金与裁员风控测算台";

export const PRIVACY_TAG = "本地运行 · 涉密数据不出本机";

export const DISCLAIMER_SENTENCE =
  "本工具依据现行《劳动合同法》通用规则进行量化测算与证据链自查，仅供 HR 内部风险评估参考，不构成正式法律意见；各地裁审口径存在差异，复杂个案请咨询专业律师。";

export const DISCLAIMER_SUPPLEMENT =
  "本测算台仅依据《中华人民共和国劳动合同法》第四十条、第四十一条、第四十二条、第四十六条、第四十七条、第四十八条、第八十二条、第八十七条及《劳动合同法实施条例》第二十条、第二十五条、第二十七条，在浏览器本地对经济补偿（N）、代通知金（+1）、违法解除赔偿金（2N）、未休年假工资和未签书面劳动合同双倍工资差额做算术估算，供企业内部风控和协商准备参考，不构成法律意见、仲裁或诉讼策略，也不能替代执业律师对个案的判断。工资构成、社平工资口径、通知工会的后果、医疗期和三期保护，各地裁审并不完全一致。内置城市数字是标明年度和统计口径的公开参考值，不是政府部门的实时数据，请改成当地最新官方数字后再用于正式方案。特殊保护人员、经济性裁员和高额补偿务必另行法务复核。员工信息和测算结果只留在本机，本工具不会上传。";

export const DISCLAIMER = `${DISCLAIMER_SENTENCE}${DISCLAIMER_SUPPLEMENT}`;

export const PROTECTED_BAN_HEADLINE =
  "🚫 触碰法定禁止解除红线！强行辞退不仅面临 2N 违法赔偿，员工还可主张继续履行合同并补发仲裁期间工资！";

export const PROTECTED_BAN_DETAIL =
  "最高风险警告：该员工属于孕期、产期、哺乳期、法定医疗期内、工伤停工留薪期或 1–4 级伤残、在本单位连续工作满 15 年且距法定退休年龄不足 5 年，以及职业病或者疑似职业病诊断与医学观察期间等法定特殊保护人员。除劳动者严重违反规章制度、可以依据《劳动合同法》第三十九条解除的情形外，用人单位不得以试用期不符合录用条件、不能胜任、医疗期满、客观情况重大变化或经济性裁员为由单方解除劳动合同。当前方案已触及法定解除禁令，应按违法解除评估赔偿金（2N）。员工还可以不拿赔偿金，改为主张继续履行劳动合同，并要求支付仲裁期间的工资损失。请立即停止单方解除，交由法务复核。";

export const PROTECTED_BAN_TEXT = `${PROTECTED_BAN_HEADLINE}${PROTECTED_BAN_DETAIL}`;

export const MISCONDUCT_PROTECTED_NOTE =
  "已标记特殊保护人员。严重违纪属于过失性解除，法定保护一般不能单独阻止《劳动合同法》第三十九条解除；证据链不完整时，仍按违法解除 2N 评估。";

export const GUIDE_TEXT =
  "默认演示案例 A「试用期辞退未签录用条件确认书」已经载入，打开即是红色 2N。可用「⚡ 演示案例一键切换」改看案例 B、案例 C，或点「加载高风险演示案例」重新载入案例 A。多人测算点「批量导入测算表」。步骤说明在「📖 使用手册」，三倍社平、计薪天数和协商区间在「⚙️ 城市与规则配置」。";

export const MEDICAL_AID_NOTE = "需核查医疗补助费";

export function settlementAdvice(rangeLabel: string): string {
  return `建议以 ${rangeLabel} 协商一致并签署《解除协议与结算确认书》`;
}

export const CAP_LABEL = "已触发三倍社平封顶";

export const DOUBLE_WAGE_LABEL = "未签书面合同双倍工资差额风险";

export const PRE_2008_WARNING =
  "入职早于 2008-01-01。本工具不做法实施前后的分段，工龄按整段折算，正式方案请法务复核。";
