const COMPOUND_SURNAMES = [
  '欧阳',
  '太史',
  '端木',
  '上官',
  '司马',
  '东方',
  '独孤',
  '南宫',
  '万俟',
  '闻人',
  '夏侯',
  '诸葛',
  '尉迟',
  '公羊',
  '赫连',
  '澹台',
  '皇甫',
  '宗政',
  '濮阳',
  '公冶',
  '太叔',
  '申屠',
  '公孙',
  '慕容',
  '仲孙',
  '钟离',
  '长孙',
  '宇文',
  '司徒',
  '鲜于',
  '司空',
  '闾丘',
  '子车',
  '亓官',
  '司寇',
  '巫马',
  '公西',
  '颛孙',
  '壤驷',
  '公良',
  '漆雕',
  '乐正',
  '宰父',
  '谷梁',
  '拓跋',
  '夹谷',
  '轩辕',
  '令狐',
  '段干',
  '百里',
  '呼延',
  '东郭',
  '南门',
  '羊舌',
  '微生',
  '梁丘',
  '左丘',
  '东门',
  '西门',
  '第五',
  '公乘',
]

/** 页面展示用的脱敏姓名。导出仍保留表内原名。已是「张*」的不再改写。 */
export function maskName(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return '未命名'
  const chars = Array.from(trimmed)
  if (/^\S+\*$/.test(trimmed) && chars.length <= 4) return trimmed
  const compound = COMPOUND_SURNAMES.find((item) => trimmed.startsWith(item))
  if (compound) {
    const rest = Array.from(trimmed.slice(compound.length))
    return rest.length > 0 ? `${compound}*${rest[rest.length - 1]}` : `${compound}*`
  }
  if (chars.length <= 1) return `${chars[0]}*`
  return `${chars[0]}*${chars[chars.length - 1]}`
}

/** 脱敏后仍然相同的人，按出现顺序加上序号，避免表上分不清。 */
export function disambiguateMasked(names: readonly string[]): string[] {
  const masked = names.map((name) => maskName(name))
  const totals = new Map<string, number>()
  for (const item of masked) totals.set(item, (totals.get(item) ?? 0) + 1)
  const seen = new Map<string, number>()
  return masked.map((item) => {
    if ((totals.get(item) ?? 0) < 2) return item
    const next = (seen.get(item) ?? 0) + 1
    seen.set(item, next)
    return next === 1 ? item : `${item}${next}`
  })
}
