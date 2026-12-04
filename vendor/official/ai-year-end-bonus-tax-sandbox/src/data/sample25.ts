import type { EmployeeInput } from '../lib/payroll.ts'

/**
 * 虚构的 25 人样本，姓名已脱敏。
 * 其中恰好 5 人落在单独计税盲区，3 人因扣除未用完而更适合并入综合所得。
 */
export const SAMPLE_25: EmployeeInput[] = [
  { id: 'p01', name: '张*', department: '销售部', role: '销售经理', monthlySalary: 25000, annualTaxableIncome: 180000, bonus: 36500 },
  { id: 'p02', name: '李*', department: '销售部', role: '大客户经理', monthlySalary: 28000, annualTaxableIncome: 220000, bonus: 37500 },
  { id: 'p03', name: '王*', department: '研发中心', role: '技术专家', monthlySalary: 40000, annualTaxableIncome: 350000, bonus: 145000 },
  { id: 'p04', name: '赵*', department: '研发中心', role: '架构师', monthlySalary: 45000, annualTaxableIncome: 420000, bonus: 150000 },
  { id: 'p05', name: '钱*', department: '产品部', role: '产品总监', monthlySalary: 50000, annualTaxableIncome: 480000, bonus: 305000 },
  { id: 'p06', name: '孙*', department: '客户成功部', role: '客户专员', monthlySalary: 5500, annualTaxableIncome: -16000, bonus: 8000 },
  { id: 'p07', name: '周*', department: '市场部', role: '市场助理', monthlySalary: 6000, annualTaxableIncome: -10000, bonus: 18000 },
  { id: 'p08', name: '吴*', department: '财务部', role: '出纳', monthlySalary: 6500, annualTaxableIncome: -4000, bonus: 22000 },
  { id: 'p09', name: '郑*', department: '财务部', role: '会计', monthlySalary: 9000, annualTaxableIncome: 28000, bonus: 12000 },
  { id: 'p10', name: '冯*', department: '财务部', role: '财务主管', monthlySalary: 16000, annualTaxableIncome: 90000, bonus: 36000 },
  { id: 'p11', name: '陈*', department: '研发中心', role: '前端工程师', monthlySalary: 22000, annualTaxableIncome: 140000, bonus: 50000 },
  { id: 'p12', name: '褚*', department: '研发中心', role: '后端工程师', monthlySalary: 24000, annualTaxableIncome: 160000, bonus: 80000 },
  { id: 'p13', name: '卫*', department: '研发中心', role: '测试工程师', monthlySalary: 18000, annualTaxableIncome: 100000, bonus: 60000 },
  { id: 'p14', name: '蒋*', department: '产品部', role: '产品经理', monthlySalary: 25000, annualTaxableIncome: 180000, bonus: 100000 },
  { id: 'p15', name: '沈*', department: '产品部', role: '产品专员', monthlySalary: 14000, annualTaxableIncome: 70000, bonus: 24000 },
  { id: 'p16', name: '韩*', department: '销售部', role: '销售代表', monthlySalary: 12000, annualTaxableIncome: 50000, bonus: 30000 },
  { id: 'p17', name: '杨*', department: '销售部', role: '销售总监', monthlySalary: 35000, annualTaxableIncome: 280000, bonus: 144000 },
  { id: 'p18', name: '朱*', department: '市场部', role: '市场经理', monthlySalary: 20000, annualTaxableIncome: 130000, bonus: 120000 },
  { id: 'p19', name: '秦*', department: '市场部', role: '品牌专员', monthlySalary: 11000, annualTaxableIncome: 40000, bonus: 20000 },
  { id: 'p20', name: '许*', department: '人力资源部', role: '薪酬经理', monthlySalary: 22000, annualTaxableIncome: 150000, bonus: 180000 },
  { id: 'p21', name: '何*', department: '客户成功部', role: '客户经理', monthlySalary: 15000, annualTaxableIncome: 80000, bonus: 40000 },
  { id: 'p22', name: '吕*', department: '供应链部', role: '采购主管', monthlySalary: 22000, annualTaxableIncome: 200000, bonus: 220000 },
  { id: 'p23', name: '施*', department: '供应链部', role: '仓储专员', monthlySalary: 8000, annualTaxableIncome: 18000, bonus: 10000 },
  { id: 'p24', name: '孔*', department: '财务部', role: '财务总监', monthlySalary: 40000, annualTaxableIncome: 360000, bonus: 300000 },
  { id: 'p25', name: '曹*', department: '研发中心', role: '研发总监', monthlySalary: 55000, annualTaxableIncome: 520000, bonus: 500000 },
]
