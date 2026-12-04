export const LABELS = {
  loadDemo: "加载15份脱敏简历",
  importResumes: "批量导入简历",
  exportList: "导出面试名单",
  rules: "⚙️ 规则与JD配置",
  handbook: "📖 使用手册",
  screen: "⚡ 一键红绿灯初筛",
  downloadTemplate: "📥 下载标准候选人汇总 Excel 模板",
  exportRules: "导出本公司规则(.json)",
  importRules: "导入规则(.json)",
  resetRules: "恢复默认规则",
  discardDraft: "放弃未生效修改",
  saveRules: "保存为已生效规则",
  newJob: "+ 新建岗位 JD",
  addPool: "加入约面池",
  privacy: "本地运行 · 候选人隐私不出本机",
  welcome: "首次使用？点右上角 📖 查看3分钟手册，或直接点 加载15份脱敏简历 体验（默认已载入演示）",
  handbookTitle: "3 分钟极速上手手册",
  copyForInterviewer: "复制给业务面试官",
} as const;

export const HANDBOOK_TABS = ["3步上手", "模板与字段说明", "自定义本公司规则", "常见问题 FAQ"] as const;

export const FAQ = [
  {
    q: "简历/候选人数据会上传服务器吗？（纯本地计算，断网可用）",
    a: "不会。简历、规则和面试题都在您这台电脑的浏览器里计算和保存，不需要注册登录，也不会上传到服务器。断开网络后，仍可以双击单文件页面继续筛选。页面上的演示简历都是虚构并已脱敏，不是真实候选人。",
  },
  {
    q: "导入提示格式不对怎么办？",
    a: "请先点「📥 下载标准候选人汇总 Excel 模板」，按模板填写。日期写成 2020-03 这种样子，金额、年限和次数只填数字，不要带「元」「万」「个月」。如果您的表头和模板不一样，上传后会弹出「智能列映射」，把每一列对应到姓名、学历、期望月薪（元）、工作经历，预览确认全部行后再导入。",
  },
  {
    q: "换电脑怎么迁移配置？",
    a: "在「⚙️ 规则与JD配置」里点「导出本公司规则(.json)」，把这个文件拷到新电脑。新电脑打开本工具后，仍到「⚙️ 规则与JD配置」点「导入规则(.json)」。规则保存在本机浏览器里，清理浏览记录前请先导出。候选人名单请用 Excel 模板另行带走，规则文件本身不含简历。",
  },
] as const;

export const FIELD_GUIDE: Array<{ name: string; required: string; example: string; note: string }> = [
  { name: "姓名", required: "必填", example: "陈予*", note: "建议脱敏，不同人不要写成同一个姓加星号" },
  { name: "学历", required: "必填", example: "本科", note: "可用：博士、硕士、本科、大专、中专、高中" },
  { name: "期望月薪（元）", required: "必填", example: "22000", note: "只写数字，不要写「元」或「万」" },
  { name: "工作经历", required: "必填", example: "星澜精密|薪酬专员|2018-07|2021-06|制造|否", note: "多段用中文分号隔开，结束在职写「至今」" },
  { name: "专业", required: "选填", example: "人力资源管理", note: "没有可以留空" },
  { name: "毕业院校", required: "选填", example: "清澜大学", note: "演示数据请用虚构院校" },
  { name: "技能关键词", required: "选填", example: "薪酬体系、绩效考核、激励方案", note: "用顿号或逗号分隔" },
  { name: "城市", required: "选填", example: "杭州", note: "现居城市" },
  { name: "手机", required: "选填", example: "138****2618", note: "可以脱敏" },
  { name: "邮箱", required: "选填", example: "cy**@mail.local", note: "可以脱敏" },
  { name: "备注", required: "选填", example: "示例可删", note: "模板里的示例行导入前请删除" },
];
